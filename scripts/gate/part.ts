// A share of the gate's work, in a thread of its own: what a copy makes of every so many-th unit is written down (the
// release, once), or compared with what the release made of it.

import { closeSync, createReadStream, openSync, writeSync } from 'node:fs';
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

export type Fault = 'conversion' | 'scripts' | 'asked' | 'window' | 'window as it stands' | 'silent';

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
	// Places of the release's window that need not be listed.
	dropped: number;
	differences: Difference[];
	// The forms of every place listed, by target.
	forms: string[];
}

const shown = (p: Seen): string => `${p.forms.join('/')}${p.undecided ? '?' : ''}`;
const around = (text: readonly string[], start: number, end: number): string => `${text.slice(Math.max(0, start - 10), start).join('')}[${text.slice(start, end).join('')}]${text.slice(end, end + 10).join('')}`.replaceAll('\n', '⏎');

function placesUnlike(fault: Fault, unit: Unit, target: Target, was: readonly Seen[], now: readonly Seen[]): Difference[] {
	const [old, new_] = [was, now].map(list => new Map(list.map(p => [JSON.stringify(p), p])));
	const chars = [...unit.text];
	const at = (p: Seen, before: string, after: string): Difference => ({ fault, unit: unit.key, target, text: around(chars, p.start, p.end), was: before, now: after });
	return [
		...[...old].filter(([key]) => !new_.has(key)).map(([, p]) => at(p, shown(p), '')),
		...[...new_].filter(([key]) => !old.has(key)).map(([, p]) => at(p, '', shown(p))),
	];
}

// Where the text written is not as the official one has it; and whether the window lists the place.
function wrongs(unit: Unit, target: Target, looked: Looked): Array<{ at: number; form: string; right: string; listed: boolean }> {
	const text = unit.right?.[target];
	if (text === undefined) return [];
	const [out, right] = [[...looked.out], [...text]];
	if (out.length !== right.length) return [];
	return out.flatMap((form, at) => (form === right[at] ? [] : [{ at, form, right: right[at], listed: looked.after.some(p => p.start <= at && at < p.end) }]));
}

// Places no longer listed that are wrong by the official text in Simplified Chinese: it has a character the place may have
// instead, which is neither the one written nor for certain the Simplified form of that.
function hiddenWrongs(copy: Copy, unit: Unit, target: Target, hidden: readonly Seen[]): Seen[] {
	const right = [...unit.right?.s ?? ''];
	if (target === 's' || right.length !== [...unit.text].length) return [];
	return hidden.filter(p => p.end - p.start === 1 && p.forms.includes(right[p.start]) && ![p.forms[0], copy.word('s', 't', p.forms[0])].includes(right[p.start]));
}

function compare(copy: Copy, unit: Unit, target: Target, was: Looked, now: Looked): { found: Difference[]; dropped: number } {
	const chars = [...unit.text];
	const found: Difference[] = [];
	if (now.out !== was.out) {
		const [a, b] = [[...was.out], [...now.out]];
		a.forEach((c, i) => {
			if (c !== b[i]) found.push({ fault: 'conversion', unit: unit.key, target, text: around(chars, i, i + 1), was: c, now: b[i] });
		});
	}
	for (const fault of ['scripts', 'asked'] as const) if (now[fault] !== was[fault]) found.push({ fault, unit: unit.key, target, text: unit.text.slice(0, 60).replaceAll('\n', '⏎'), was: was[fault], now: now[fault] });
	const [hidden, left] = [true, false].map(drop => was.after.filter(p => copy.dropped(target, unit.text, p) === drop));
	found.push(...placesUnlike('window', unit, target, left, now.after), ...placesUnlike('window as it stands', unit, target, was.alone, now.alone));
	if (hidden.length || found.length) {
		for (const p of hiddenWrongs(copy, unit, target, hidden)) found.push({ fault: 'silent', unit: unit.key, target, text: around(chars, p.start, p.end), was: `${[...unit.right!.s!][p.start]} is right, listed`, now: `${p.forms[0]}, not listed` });
		const before = new Set(wrongs(unit, target, was).filter(w => !w.listed).map(w => w.at));
		for (const w of wrongs(unit, target, now)) if (!w.listed && !before.has(w.at)) found.push({ fault: 'silent', unit: unit.key, target, text: around(chars, w.at, w.at + 1), was: `${w.right} is right, listed`, now: `${w.form}, not listed` });
	}
	return { found, dropped: hidden.length };
}

async function run(job: Job): Promise<Done> {
	const copy: Copy = await open(job.root, job.sheet);
	const done: Done = { units: 0, characters: 0, listed: 0, wrong: 0, silent: 0, dropped: 0, differences: [], forms: [] };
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
			for (const p of [...now.after, ...now.alone]) forms.add(`${target}\t${p.forms.join('/')}`);
			done.listed += now.after.length;
			for (const { listed } of wrongs(unit, target, now)) {
				done.wrong++;
				if (!listed) done.silent++;
			}
			if (!base) continue;
			if (now.word !== was[k].word) done.differences.push({ fault: 'conversion', unit: unit.key, target, text: unit.text, was: was[k].word, now: now.word });
			const { found, dropped } = compare(copy, unit, target, was[k], now);
			done.dropped += dropped;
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
	return { ...done, forms: [...forms] };
}

parentPort!.postMessage(await run(workerData as Job));
