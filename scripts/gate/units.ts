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
	// The text with the answer in the place of each 著 of Traditional text: 著, 着, or ? where both are good (zhu.tsv); ! where there is none.
	marks?: string;
	// What a character is written as, by target and place (`tw 3`), for the characters that what stands around them tells (around.tsv).
	forms?: ReadonlyMap<string, string>;
	// Its Simplified text as an earlier version of this converter made it, with what 著 is put right. It is no answer: it only
	// tells of a place that used to be written otherwise.
	older?: string;
}

/** The character of Traditional text the answers are about. */
export const ZHU = '著';
/** The other characters that what stands around them tells, by the script of the text: those of src/data/around.tsv. */
export const AROUND: ReadonlySet<string> = new Set(readFileSync(join(import.meta.dirname, '../../src/data/around.tsv'), 'utf8').split('\n').map(l => l.split('\t')).filter(([script, , char]) => /^[stj]$/.test(script) && char !== ZHU).map(([script, , char]) => `${script} ${char}`));

const ANSWERS = join(import.meta.dirname, 'zhu.tsv');
const answered = (text: string, answers: string | undefined): string | undefined => {
	if (answers === undefined) return undefined;
	const all = [...answers];
	const marks = [...text].map(c => (c === ZHU ? all.shift() : c));
	if (all.length || marks.includes(undefined)) throw new Error(`${answers} are not the answers of: ${text.slice(0, 40)}`);
	return marks.join('');
};

// The answers by text, and the sentences that are nowhere else.
function answersOf(): { by: Map<string, string>; own: Unit[] } {
	const rows = readFileSync(ANSWERS, 'utf8').split('\n').filter(l => l && !l.startsWith('#')).slice(1).map(l => l.split('\t'));
	const by = new Map(rows.filter(([kind]) => kind === 'place').map(([, text, answers]) => [text.replaceAll('\\n', '\n'), answers]));
	const lists = new Map(rows.filter(([kind]) => kind.startsWith('list ')).map(([kind, items]) => [kind.slice(5), items.split(' ')]));
	const own = rows.flatMap(([kind, text, answers]): Array<[string, string]> => {
		if (kind === 'own') return [[text.replaceAll('\\n', '\n'), answers]];
		return kind.startsWith('frame ') ? lists.get(kind.slice(6))!.map(item => [text.replace('X', item), answers]) : [];
	});
	return { by, own: own.map(([text, answers]) => ({ key: `zhu ${text.replaceAll('\n', '\\n')}`, text, marks: answered(text, answers) })) };
}

// The answers for the characters that what stands around them tells: of a place in a text the gate has already, by the
// text's key and where in it, or in a sentence that is only here, by the character (帳2: its second 帳).
const formsOf = (): { by: Map<string, Map<string, string>>; own: Unit[] } => {
	const by = new Map<string, Map<string, string>>();
	const own = new Map<string, Unit & { forms: Map<string, string> }>();
	for (const line of readFileSync(join(import.meta.dirname, 'around.tsv'), 'utf8').split('\n').filter(l => l && !l.startsWith('#')).slice(1)) {
		const [kind, text, where, targets, form] = line.split('\t');
		let at = Number(where);
		let forms: Map<string, string>;
		if (kind === 'own') {
			const key = `around ${text}`;
			const unit = own.get(text) ?? { key, text, forms: new Map<string, string>() };
			own.set(text, unit);
			({ forms } = unit);
			const [char, n = '1'] = where;
			at = [...text].flatMap((c, i) => (c === char ? [i] : []))[Number(n) - 1] ?? -1;
			if (at < 0) throw new Error(`around.tsv: no ${where} in ${text}`);
		}
		else by.set(text, (forms = by.get(text) ?? new Map<string, string>()));
		for (const target of targets.split(',')) forms.set(`${target} ${at}`, form);
	}
	return { by, own: [...own.values()] };
};

// The official texts, one line in so many of each, and the target each is written for.
const EXAMS: ReadonlyArray<[file: string, every: number, target: Target]> = [['tw-modern', 8, 'tw'], ['tw-classic', 8, 'tw'], ['hk-law', 160, 'hk'], ['jp-law', 8, 'jp']];
export const examFile = (exams: string, name: string): string => join(exams, `${name}.jsonl`);
export const examFiles = (exams: string): string[] => [...EXAMS.map(([name]) => examFile(exams, name)), marksFile(exams)];
// What each 著 of the official texts is, by text and line.
const marksFile = (exams: string): string => join(exams, 'zhu.tsv');

export function* words(release: string): Generator<Unit> {
	const { by } = answersOf();
	const forms = formsOf().by;
	for (const [script, path] of Object.entries(WORDS) as Array<[Script, string]>) {
		const lines = readFileSync(join(release, path), 'utf8').split('\n').filter(l => l && !l.startsWith('#')).slice(1);
		for (const line of lines) {
			const [text] = line.split('\t');
			yield { key: `${script} ${text}`, text, script, marks: answered(text, by.get(text)), forms: forms.get(`${script} ${text}`) };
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
	const { by, own: made } = answersOf();
	const marksAt = new Map(readFileSync(marksFile(exams), 'utf8').split('\n').filter(Boolean).map(l => l.split('\t') as [string, string]));
	// One line of some of the texts, by script, to be put together with others.
	const lines: Record<Script, Array<Pick<Unit, 'text' | 'marks'>>> = { s: [], t: [], j: [] };
	const line = ({ text, marks }: Unit): Pick<Unit, 'text' | 'marks'> => ({ text: text.split('\n')[0], marks: marks?.split('\n')[0] });
	for (const [name, every, target] of EXAMS) {
		let n = -1;
		for await (const l of createInterface({ input: createReadStream(examFile(exams, name)) })) {
			const answers = marksAt.get(`${name} ${++n}`);
			// Every line of the texts for Taiwan that has 著, not one in so many.
			if (n % every && !answers) continue;
			const { t, s: written } = JSON.parse(l) as { t: string; s?: string };
			const marks = answered(t, answers);
			const older = marks && written && [...written].length === [...t].length ? [...written].map((c, i) => ([...t][i] === ZHU && [...marks][i] !== '?' ? [...marks][i] : c)).join('') : written;
			out.push({ key: `${name} ${n} t`, text: t, right: target === 'hk' ? {} : { [target]: t }, marks, ...(target === 'hk' ? {} : { older }) });
			if (n % every) continue;
			const mixed = n / every % 25 === 3 && t.length < 400;
			if (mixed) lines[target === 'jp' ? 'j' : 't'].push(line(out.at(-1)!));
			if (!written) continue;
			out.push({ key: `${name} ${n} s`, text: written, right: { [target]: t } });
			if (mixed) lines.s.push(line(out.at(-1)!));
		}
	}
	const own = readFileSync(join(import.meta.dirname, 'sentences.txt'), 'utf8').split('\n').filter(l => l && !l.startsWith('#'));
	const placed = (text: string): string | undefined => answered(text, by.get(text));
	for (const l of own) {
		const text = l.replaceAll('\\n', '\n');
		out.push({ key: `own ${l}`, text, marks: placed(text) });
	}
	for (const { targets, text, right } of answers()) out.push({ key: `answer ${targets.join(',')} ${text}`, text, right: Object.fromEntries(targets.map(target => [target, right])), marks: placed(text) });
	out.push(...made);
	const around = formsOf();
	out.push(...around.own);
	// The three scripts in one text: a line each, in one line, and one quoting the others.
	const size = Math.min(lines.s.length, lines.t.length, lines.j.length);
	const put = (key: string, parts: ReadonlyArray<string | Pick<Unit, 'text' | 'marks'>>): void => {
		// 著 of Simplified or Japanese text has no answer here.
		const all = parts.map(p => (typeof p === 'string' ? { text: p } : p) as Pick<Unit, 'text' | 'marks'>);
		out.push({ key, text: all.map(p => p.text).join(''), marks: all.map(p => p.marks ?? p.text.replaceAll(ZHU, '!')).join('') });
	};
	const cut = ({ text, marks }: Pick<Unit, 'text' | 'marks'>, from: number, to: number): Pick<Unit, 'text' | 'marks'> => ({ text: text.slice(from, to), marks: marks?.slice(from, to) });
	for (let i = 0; i < size; i++) {
		const [s, t, j] = [lines.s[i], lines.t[(i * 7 + 3) % size], lines.j[(i * 11 + 5) % size]];
		put(`mixed ${i} lines`, [s, '\n', t, '\n', j]);
		put(`mixed ${i} joined`, [s, t, j]);
		put(`mixed ${i} quoted`, [cut(s, 0, 40), '「', cut(t, 0, 40), '」', cut(s, 40, 80), '（', cut(j, 0, 30), '）']);
	}
	return out.map(unit => (unit.forms ? unit : { ...unit, forms: around.by.get(unit.key) }));
}
