// A share of the gate's work, in a thread of its own: what a copy makes of every so many-th unit is written down (the
// release, once), or compared with what the release made of it.

import { closeSync, createReadStream, openSync, readFileSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { parentPort, workerData } from 'node:worker_threads';
import { open, TARGETS } from './copy.ts';
import type { Copy, Looked, Seen, Sheet } from './copy.ts';
import { AROUND, texts, words, ZHU } from './units.ts';
import type { Unit } from './units.ts';
import type { Target } from '../../src/core/convert.ts';

export interface Job {
	root: string;
	release: string;
	exams: string;
	sheet?: Sheet;
	part: number;
	parts: number;
	// Where the release's share is, and whether it is to be written.
	base: string;
	writes: boolean;
	// Stop at the first difference of this kind.
	first?: string;
	// Look only at the units that have this.
	only?: string;
}

// A character written otherwise than the release writes it is a fault of the conversion, but for two kinds, which are better or
// worse by the answer, and unanswered where nobody has read the place: 著 of Traditional text, for any target but Taiwan
// (either, where both are good), and the characters that what stands around them tells (src/data/around.tsv). Better is no fault.
export const BETTER = 'better';
export type Fault = typeof BETTER | 'conversion' | 'worse' | 'either' | 'unanswered' | 'uneven' | 'scripts' | 'asked' | 'window' | 'window as it stands' | 'forms' | 'silent';

/** Something not as the release has it. */
export interface Difference {
	fault: Fault;
	unit: string;
	target: Target;
	text: string;
	was: string;
	now: string;
	// Where in the text, of a character written otherwise.
	at?: number;
}

export interface Done {
	units: number;
	characters: number;
	listed: number;
	// Characters unlike the official text, and those of them the window does not list.
	wrong: number;
	silent: number;
	// Places of the release's window that need not be listed, and places it does not have.
	dropped: number;
	more: number;
	// Places listed in texts, not single words, by the release and now, by target.
	windows: Record<string, [was: number, now: number]>;
	differences: Difference[];
	// The patterns of intended.tsv there was a place for.
	met: string[];
	// The forms of every place listed, by target.
	forms: string[];
}

// Places no longer asked about on purpose (intended.tsv), and which of its lines there was a place for.
const intended = readFileSync(join(import.meta.dirname, 'intended.tsv'), 'utf8').split('\n').map(l => l.split('\t')).filter(([kind]) => kind === 'asked').map(([, target, pattern]) => ({ target, pattern, text: new RegExp(pattern) }));
const met = new Set<string>();
function settledOnPurpose(target: Target, text: string): boolean {
	const found = intended.filter(i => i.target === target && i.text.test(text));
	for (const { pattern } of found) met.add(pattern);
	return found.length > 0;
}

const shown = (p: Seen): string => `${p.forms.join('/')}${p.undecided ? '?' : ''}`;
const around = (text: readonly string[], start: number, end: number): string => `${text.slice(Math.max(0, start - 10), start).join('')}[${text.slice(start, end).join('')}]${text.slice(end, end + 10).join('')}`.replaceAll('\n', '⏎');

// Whether a place offers a character for one of its own.
const offers = (p: Seen, at: number, char: string): boolean => p.start <= at && at < p.end && p.forms.some(f => [...f][at - p.start] === char);

// Every place of the release's window is still listed with the forms it had, or need not be, by the data. A place more
// does no harm to the text: how many there are is counted.
function placesUnlike(fault: Fault, unit: Unit, target: Target, was: readonly Seen[], now: readonly Seen[], dropped: (p: Seen) => boolean): { found: Difference[]; hidden: Seen[]; more: number } {
	const chars = [...unit.text];
	const found: Difference[] = [];
	const hidden: Seen[] = [];
	const meets = (p: Seen, list: readonly Seen[]): Seen[] => list.filter(q => q.start < p.end && p.start < q.end);
	for (const p of was) {
		const there = meets(p, now);
		const at = (fault: Fault): void => void found.push({ fault, unit: unit.key, target, text: around(chars, p.start, p.end), was: shown(p), now: there.map(shown).join(' ') });
		if (!there.length) {
			if (dropped(p)) hidden.push(p);
			else at(fault);
		}
		// Each character a form has instead is still offered; not each two of them together (蒙濛 beside 濛濛 and 蒙蒙).
		else if (p.forms.some(f => [...f].some((c, i) => c !== [...p.forms[0]][i] && !there.some(q => offers(q, p.start + i, c)))) && !dropped(p)) at('forms');
	}
	return { found, hidden, more: now.filter(q => !meets(q, was).length).length };
}

const ZHE = '着';
// Which of the two a character written is: the old forms of Japan have a compatibility ideograph for 著.
const plain = (c: string): string => c.normalize('NFKC');
// Hong Kong and Macau write clothing both ways: it stays as it is.
const clothing = (target: Target, chars: readonly string[], i: number): boolean => (target === 'hk' || target === 'mo') && ('穿衣'.includes(chars[i - 1] || '-') || chars[i + 1] === '色');
const scriptOf = (scripts: string, i: number): string => scripts.split(' ').filter(s => parseInt(s, 10) <= i).at(-1)?.slice(-1) ?? '';

// What it means that a character is written otherwise than the release writes it.
function judged(unit: Unit, target: Target, chars: readonly string[], i: number, script: string, form: string): Fault {
	const told = unit.forms?.get(`${target} ${i}`);
	if (told) return form === told ? BETTER : 'worse';
	if (AROUND.has(`${script} ${chars[i]}`)) return 'unanswered';
	if (chars[i] !== ZHU || script !== 't' || target === 'tw') return 'conversion';
	const answer = unit.marks ? [...unit.marks][i] : '!';
	if (clothing(target, chars, i)) return 'worse';
	if (answer === '?') return 'either';
	if (answer !== ZHU && answer !== ZHE) return 'unanswered';
	return plain(form) === answer ? BETTER : 'worse';
}

// The targets that write 著 by the same rule: what one of them is given, the others are.
const ALIKE: ReadonlyArray<readonly Target[]> = [['s', 'gov', 'kr'], ['hk', 'mo', 'jp', 'old']];
function uneven(unit: Unit, was: readonly Looked[], now: readonly Looked[]): Difference[] {
	const chars = [...unit.text];
	return ALIKE.flatMap(group => {
		const [a, b] = [was, now].map(all => group.map(target => [...all[TARGETS.indexOf(target)].out]));
		if (group.every((_, k) => a[k].join('') === b[k].join(''))) return [];
		// The same characters may be read as Simplified text for one of them: the rule is not asked there.
		const forms = (all: readonly string[][], i: number): Set<string> => new Set(all.filter((_, k) => scriptOf(now[TARGETS.indexOf(group[k])].scripts, i) === 't').map(out => plain(out[i])));
		return chars.flatMap((c, i): Difference[] => (c === ZHU && forms(a, i).size === 1 && forms(b, i).size > 1 ? [{ fault: 'uneven', unit: unit.key, target: group[0], text: around(chars, i, i + 1), was: group.join(' '), now: b.map(out => out[i]).join(' ') }] : []));
	});
}

// Where the text written is not as the official one, or the answer, has it (or not as it used to be written); and whether the
// window lists the place with that form.
function wrongs(unit: Unit, target: Target, looked: Looked, older = false): Array<{ at: number; form: string; right: string; listed: boolean }> {
	const [chars, out, right, marks] = [unit.text, looked.out, unit.right?.[target] ?? (older && target === 's' ? unit.older : undefined), unit.marks].map(t => [...t ?? '']);
	return out.flatMap((form, at) => {
		const told = unit.forms?.get(`${target} ${at}`);
		if (told) return form === told ? [] : [{ at, form, right: told, listed: looked.after.some(p => offers(p, at, told)) }];
		const answer = target !== 'tw' && chars[at] === ZHU && (marks[at] === ZHU || marks[at] === ZHE) && !clothing(target, chars, at) ? marks[at] : null;
		if (answer ? plain(form) === answer : out.length !== right.length || form === right[at]) return [];
		return [{ at, form, right: answer ?? right[at], listed: looked.after.some(p => (answer ? p.start <= at && at < p.end && p.forms.some(f => plain([...f][at - p.start]) === answer) : offers(p, at, right[at]))) }];
	});
}

// Places no longer listed where the Simplified text has a character the place may have instead, which is neither the one
// written nor for certain the Simplified form of that.
function hiddenWrongs(copy: Copy, unit: Unit, target: Target, hidden: readonly Seen[]): Seen[] {
	const right = [...unit.right?.s ?? unit.older ?? ''];
	if (target === 's' || right.length !== [...unit.text].length) return [];
	const there = (p: Seen): string => right.slice(p.start, p.end).join('');
	return hidden.filter(p => p.forms.includes(there(p)) && ![p.forms[0], copy.word('s', 't', p.forms[0])].includes(there(p)));
}

function compare(copy: Copy, unit: Unit, target: Target, was: Looked, now: Looked): { found: Difference[]; dropped: number; more: number } {
	const chars = [...unit.text];
	const found: Difference[] = [];
	const anew = new Set<number>();
	const better = new Set<number>();
	if (now.out !== was.out) {
		const [a, b] = [[...was.out], [...now.out]];
		a.forEach((c, i) => {
			if (c === b[i]) return;
			const fault = judged(unit, target, chars, i, scriptOf(now.scripts, i), b[i]);
			const place = { unit: unit.key, target, text: around(chars, i, i + 1), at: i };
			found.push({ ...place, fault, was: c, now: b[i] });
			anew.add(i);
			if (fault === BETTER) better.add(i);
			// Whoever reads the text has to be able to find it.
			if (!now.after.some(p => offers(p, i, c))) found.push({ ...place, fault: 'silent', was: c, now: `${b[i]}, not listed` });
		});
	}
	if (now.scripts !== was.scripts) found.push({ fault: 'scripts', unit: unit.key, target, text: unit.text.slice(0, 60).replaceAll('\n', '⏎'), was: was.scripts, now: now.scripts });
	const [asked, asks] = [was, now].map(looked => new Set(looked.asked.split(' ').filter(Boolean)));
	const at = (place: string): string => around(chars, Number(place.split(':')[0]), Number(place.split(':')[0]) + [...place.split(':')[1].split('/')[0]].length);
	// The rule for 著 settles places that were asked about. No other change may.
	const other = (place: string): boolean => anew.has(Number(place.split(':')[0])) && chars[Number(place.split(':')[0])] === ZHU;
	// A place may be asked about with a form more than it had, and with another one written, where that is right by the answer.
	const wider = (place: string, list: ReadonlySet<string>, more: boolean): boolean => {
		const [start, forms] = place.split(':');
		return [...list].some(p => {
			const [other, others] = p.split(':');
			const [few, many] = (more ? [forms, others] : [others, forms]).map(f => f.split('/'));
			const written = few[0] === many[0] || [...few[0]].some((_, k) => better.has(Number(start) + k));
			return other === start && written && few.every(f => many.includes(f));
		});
	};
	for (const place of asked) if (!asks.has(place) && !wider(place, asks, true) && !other(place) && !settledOnPurpose(target, at(place))) found.push({ fault: 'asked', unit: unit.key, target, text: at(place), was: place, now: '' });
	for (const place of asks) if (!asked.has(place) && !wider(place, asked, false) && !other(place)) found.push({ fault: 'asked', unit: unit.key, target, text: at(place), was: '', now: place });
	const out = [...now.out];
	// What is right by the answer need not be listed: what tells an author tells whoever looks the text over, too.
	const marks = [...unit.marks ?? ''];
	const known = (p: Seen): boolean => p.end === p.start + 1 && ((target !== 'tw' && chars[p.start] === ZHU && plain(out[p.start]) === marks[p.start]) || out[p.start] === unit.forms?.get(`${target} ${p.start}`));
	const { hidden, more, ...after } = placesUnlike('window', unit, target, was.after, now.after, p => known(p) || copy.dropped(target, chars, out, p));
	const alone = placesUnlike('window as it stands', unit, target, was.alone, now.alone, p => known(p) || copy.dropped(target, null, out, p));
	found.push(...after.found, ...alone.found);
	if (hidden.length || found.length || more) {
		for (const p of hiddenWrongs(copy, unit, target, hidden)) found.push({ fault: 'silent', unit: unit.key, target, text: around(chars, p.start, p.end), was: `${[...unit.right?.s ?? unit.older!].slice(p.start, p.end).join('')} it was, listed`, now: `${p.forms[0]}, not listed` });
		const before = new Set(wrongs(unit, target, was, true).filter(w => !w.listed).map(w => w.at));
		for (const w of wrongs(unit, target, now, true)) if (!w.listed && !before.has(w.at)) found.push({ fault: 'silent', unit: unit.key, target, text: around(chars, w.at, w.at + 1), was: `${w.right} is right, listed`, now: `${w.form}, not listed` });
	}
	// In the sentences written for it, what is wrong is listed, whether the release listed it or not.
	if (unit.key.startsWith('around ')) for (const w of wrongs(unit, target, now)) if (!w.listed && !found.some(d => d.fault === 'silent' && d.text === around(chars, w.at, w.at + 1))) found.push({ fault: 'silent', unit: unit.key, target, text: around(chars, w.at, w.at + 1), was: `${w.right} is right`, now: `${w.form}, not listed` });
	return { found, dropped: hidden.length, more };
}

async function run(job: Job): Promise<Done> {
	const copy: Copy = await open(job.root, job.sheet);
	const done: Done = { units: 0, characters: 0, listed: 0, wrong: 0, silent: 0, dropped: 0, more: 0, windows: {}, differences: [], met: [], forms: [] };
	const forms = new Set<string>();
	const base = job.writes ? null : createInterface({ input: createReadStream(job.base) })[Symbol.asyncIterator]();
	const file = job.writes ? openSync(job.base, 'w') : null;
	const look = async (unit: Unit): Promise<void> => {
		const line = base ? (await base.next()).value as string | undefined : undefined;
		if (job.only && !unit.text.includes(job.only)) return;
		const made = TARGETS.map(target => ({ ...copy.text(target, unit.text), word: unit.script ? copy.word(target, unit.script, unit.text) : '' }));
		done.units++;
		done.characters += [...unit.text].length;
		if (file !== null) writeSync(file, `${JSON.stringify([unit.key, made])}\n`);
		const [key, was] = base ? JSON.parse(line ?? '[]') as [string, typeof made] : [unit.key, made];
		if (key !== unit.key) throw new Error(`the release's share does not have ${unit.key}: ${key}`);
		if (base) done.differences.push(...uneven(unit, was, made));
		for (const [k, target] of TARGETS.entries()) {
			const now = made[k];
			for (const p of [...now.after, ...now.alone]) forms.add(`${target}\t${p.forms.join('/')}${p.crossed ? '\tcrossed' : ''}`);
			done.listed += now.after.length;
			for (const { listed } of wrongs(unit, target, now)) {
				done.wrong++;
				if (!listed) done.silent++;
			}
			if (!base) continue;
			if (now.word !== was[k].word) {
				// The word alone; ? after it says that it is asked about.
				const [chars, a, b] = [unit.text, was[k].word, now.word].map(t => [...t]);
				const at = chars.flatMap((_, i) => (a[i] === b[i] ? [] : [i]));
				for (const i of at) done.differences.push({ fault: judged(unit, target, chars, i, unit.script!, b[i]), unit: unit.key, target, text: around(chars, i, i + 1), was: was[k].word, now: now.word, at: i });
				if (!at.length) done.differences.push({ fault: 'asked', unit: unit.key, target, text: unit.text, was: was[k].word, now: now.word });
			}
			const { found, dropped, more } = compare(copy, unit, target, was[k], now);
			done.dropped += dropped;
			done.more += more;
			// The sentences made to mislead say nothing about how long the window is.
			if (!unit.script && !/^(?:zhu|around) /.test(unit.key)) {
				const n = (done.windows[target] ??= [0, 0]);
				n[0] += was[k].after.length;
				n[1] += now.after.length;
			}
			done.differences.push(...found);
		}
	};
	let n = 0;
	for (const unit of [...await texts(job.exams), ...words(job.release)]) {
		if (n++ % job.parts !== job.part) continue;
		await look(unit);
		if (job.first && done.differences.some(d => d.fault === job.first)) break;
	}
	if (file !== null) closeSync(file);
	return { ...done, met: [...met], forms: [...forms] };
}

parentPort!.postMessage(await run(workerData as Job));
