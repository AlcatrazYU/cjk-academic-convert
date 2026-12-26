// What the gate converts: every word of the release's tables; official texts, which are not in the repository; and
// sentences invented to catch faults (sentences.txt), some with what is right (answers.tsv). Always the same, in the same order.

import { createReadStream, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import type { Target } from '../../src/core/convert.ts';
import type { Script } from '../../src/core/detect.ts';
import { WORDS } from './copy.ts';

export interface Unit {
	key: string;
	text: string;
	// A word read as this script.
	script?: Script;
	// The text as the official one has it, by target: its own target has it as it is. Not for text of Hong Kong's laws: they
	// write 著 for 着 now and then, and their Simplified version has forms the mainland does not write (藉).
	right?: Partial<Record<Target, string>>;
}

// The official texts, one line in so many of each, and the target each is written for.
const EXAMS: ReadonlyArray<[file: string, every: number, target: Target]> = [['tw-modern', 8, 'tw'], ['tw-classic', 8, 'tw'], ['hk-law', 160, 'hk'], ['jp-law', 8, 'jp']];
export const examFile = (exams: string, name: string): string => join(exams, `${name}.jsonl`);
export const examFiles = (exams: string): string[] => EXAMS.map(([name]) => examFile(exams, name));

export function* words(release: string): Generator<Unit> {
	for (const [script, path] of Object.entries(WORDS) as Array<[Script, string]>) {
		const lines = readFileSync(join(release, path), 'utf8').split('\n').filter(l => l && !l.startsWith('#')).slice(1);
		for (const line of lines) {
			const [text] = line.split('\t');
			yield { key: `${script} ${text}`, text, script };
		}
	}
}

/** The sentences with what is right for some targets. */
export function answers(): Array<{ targets: Target[]; text: string; right: string }> {
	const lines = readFileSync(join(import.meta.dirname, 'answers.tsv'), 'utf8').split('\n').filter(l => l && !l.startsWith('#')).slice(1);
	return lines.map(line => line.split('\t')).map(([targets, text, right]) => ({ targets: targets.split(',') as Target[], text, right }));
}

export async function texts(exams: string): Promise<Unit[]> {
	const out: Unit[] = [];
	// One line of some of the texts, by script, to be put together with others.
	const lines: Record<Script, string[]> = { s: [], t: [], j: [] };
	for (const [name, every, target] of EXAMS) {
		let n = -1;
		for await (const line of createInterface({ input: createReadStream(examFile(exams, name)) })) {
			if (++n % every) continue;
			const { t, s } = JSON.parse(line) as { t: string; s?: string };
			const mixed = n / every % 25 === 3 && t.length < 400;
			out.push({ key: `${name} ${n} t`, text: t, right: { ...(target === 'hk' ? {} : { [target]: t, ...(s ? { s } : {}) }) } });
			if (mixed) lines[target === 'jp' ? 'j' : 't'].push(t.split('\n')[0]);
			if (!s) continue;
			out.push({ key: `${name} ${n} s`, text: s, right: { [target]: t } });
			if (mixed) lines.s.push(s.split('\n')[0]);
		}
	}
	const own = readFileSync(join(import.meta.dirname, 'sentences.txt'), 'utf8').split('\n').filter(l => l && !l.startsWith('#'));
	own.forEach((text, n) => out.push({ key: `own ${n}`, text: text.replaceAll('\\n', '\n') }));
	for (const [n, { targets, text, right }] of answers().entries()) out.push({ key: `answer ${n}`, text, right: Object.fromEntries(targets.map(target => [target, right])) });
	// The three scripts in one text: a line each, in one line, and one quoting the others.
	const size = Math.min(lines.s.length, lines.t.length, lines.j.length);
	for (let i = 0; i < size; i++) {
		const [s, t, j] = [lines.s[i], lines.t[(i * 7 + 3) % size], lines.j[(i * 11 + 5) % size]];
		out.push({ key: `mixed ${i} lines`, text: `${s}\n${t}\n${j}` });
		out.push({ key: `mixed ${i} joined`, text: s + t + j });
		out.push({ key: `mixed ${i} quoted`, text: `${s.slice(0, 40)}「${t.slice(0, 40)}」${s.slice(40, 80)}（${j.slice(0, 30)}）` });
	}
	return out;
}
