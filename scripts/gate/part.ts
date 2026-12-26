// A share of the gate's work, in a thread of its own: what a copy makes of every so many-th unit is written down (the
// release, once), or compared with what the release made of it.

import { closeSync, createReadStream, openSync, readFileSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { parentPort, workerData } from 'node:worker_threads';
import { open, TARGETS } from './copy.ts';
import type { Copy, Looked, Seen, Sheet } from './copy.ts';
import { texts, words } from './units.ts';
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
	// Stop at the first fault.
	first: boolean;
}

export type Fault = 'conversion' | 'scripts' | 'asked' | 'window' | 'window as it stands' | 'forms' | 'silent';

/** Something not as the release has it. */
export interface Difference {
	fault: Fault;
	unit: string;
	target: Target;
	text: string;
	was: string;
	now: string;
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

// Where the text written is not as the official one has it; and whether the window lists the place with the right form.
function wrongs(unit: Unit, target: Target, looked: Looked): Array<{ at: number; form: string; right: string; listed: boolean }> {
	const text = unit.right?.[target];
	if (text === undefined) return [];
	const [out, right] = [[...looked.out], [...text]];
	if (out.length !== right.length) return [];
	return out.flatMap((form, at) => (form === right[at] ? [] : [{ at, form, right: right[at], listed: looked.after.some(p => offers(p, at, right[at])) }]));
}

// Places no longer listed that are wrong by the official text in Simplified Chinese: it has a character the place may have
// instead, which is neither the one written nor for certain the Simplified form of that.
function hiddenWrongs(copy: Copy, unit: Unit, target: Target, hidden: readonly Seen[]): Seen[] {
	const right = [...unit.right?.s ?? ''];
	if (target === 's' || right.length !== [...unit.text].length) return [];
	const there = (p: Seen): string => right.slice(p.start, p.end).join('');
	return hidden.filter(p => p.forms.includes(there(p)) && ![p.forms[0], copy.word('s', 't', p.forms[0])].includes(there(p)));
}

function compare(copy: Copy, unit: Unit, target: Target, was: Looked, now: Looked): { found: Difference[]; dropped: number; more: number } {
	const chars = [...unit.text];
	const found: Difference[] = [];
	if (now.out !== was.out) {
		const [a, b] = [[...was.out], [...now.out]];
		a.forEach((c, i) => {
			if (c !== b[i]) found.push({ fault: 'conversion', unit: unit.key, target, text: around(chars, i, i + 1), was: c, now: b[i] });
		});
	}
	if (now.scripts !== was.scripts) found.push({ fault: 'scripts', unit: unit.key, target, text: unit.text.slice(0, 60).replaceAll('\n', '⏎'), was: was.scripts, now: now.scripts });
	const [asked, asks] = [was, now].map(looked => new Set(looked.asked.split(' ').filter(Boolean)));
	const at = (place: string): string => around(chars, Number(place.split(':')[0]), Number(place.split(':')[0]) + [...place.split(':')[1].split('/')[0]].length);
	for (const place of asked) if (!asks.has(place) && !settledOnPurpose(target, at(place))) found.push({ fault: 'asked', unit: unit.key, target, text: at(place), was: place, now: '' });
	for (const place of asks) if (!asked.has(place)) found.push({ fault: 'asked', unit: unit.key, target, text: at(place), was: '', now: place });
	const out = [...now.out];
	const { hidden, more, ...after } = placesUnlike('window', unit, target, was.after, now.after, p => copy.dropped(target, chars, out, p));
	const alone = placesUnlike('window as it stands', unit, target, was.alone, now.alone, p => copy.dropped(target, null, out, p));
	found.push(...after.found, ...alone.found);
	if (hidden.length || found.length || more) {
		for (const p of hiddenWrongs(copy, unit, target, hidden)) found.push({ fault: 'silent', unit: unit.key, target, text: around(chars, p.start, p.end), was: `${[...unit.right!.s!].slice(p.start, p.end).join('')} is right, listed`, now: `${p.forms[0]}, not listed` });
		const before = new Set(wrongs(unit, target, was).filter(w => !w.listed).map(w => w.at));
		for (const w of wrongs(unit, target, now)) if (!w.listed && !before.has(w.at)) found.push({ fault: 'silent', unit: unit.key, target, text: around(chars, w.at, w.at + 1), was: `${w.right} is right, listed`, now: `${w.form}, not listed` });
	}
	return { found, dropped: hidden.length, more };
}

async function run(job: Job): Promise<Done> {
	const copy: Copy = await open(job.root, job.sheet);
	const done: Done = { units: 0, characters: 0, listed: 0, wrong: 0, silent: 0, dropped: 0, more: 0, windows: {}, differences: [], met: [], forms: [] };
	const forms = new Set<string>();
	const base = job.writes ? null : createInterface({ input: createReadStream(job.base) })[Symbol.asyncIterator]();
	const file = job.writes ? openSync(job.base, 'w') : null;
	const look = async (unit: Unit): Promise<void> => {
		const made = TARGETS.map(target => ({ ...copy.text(target, unit.text), word: unit.script ? copy.word(target, unit.script, unit.text) : '' }));
		done.units++;
		done.characters += [...unit.text].length;
		if (file !== null) writeSync(file, `${JSON.stringify([unit.key, made])}\n`);
		const [key, was] = base ? JSON.parse((await base.next()).value ?? '[]') as [string, typeof made] : [unit.key, made];
		if (key !== unit.key) throw new Error(`the release's share does not have ${unit.key}: ${key}`);
		for (const [k, target] of TARGETS.entries()) {
			const now = made[k];
			for (const p of [...now.after, ...now.alone]) forms.add(`${target}\t${p.forms.join('/')}${p.crossed ? '\tcrossed' : ''}`);
			done.listed += now.after.length;
			for (const { listed } of wrongs(unit, target, now)) {
				done.wrong++;
				if (!listed) done.silent++;
			}
			if (!base) continue;
			if (now.word !== was[k].word) done.differences.push({ fault: 'conversion', unit: unit.key, target, text: unit.text, was: was[k].word, now: now.word });
			const { found, dropped, more } = compare(copy, unit, target, was[k], now);
			done.dropped += dropped;
			done.more += more;
			if (!unit.script) {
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
		if (job.first && done.differences.length) break;
	}
	if (file !== null) closeSync(file);
	return { ...done, met: [...met], forms: [...forms] };
}

parentPort!.postMessage(await run(workerData as Job));
