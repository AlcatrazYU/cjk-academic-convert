// The converter's data, by what is asked of it: the word tables of a source script and a target, and
// the rules that go with them. All of it is made before the plugin is built (scripts/tables) from the
// dictionaries and our corrections; nothing here reads a table of another target.

import { Cues } from './cues.ts';
import { Vocabulary } from './cut.ts';
import { parseScriptTable } from './detect.ts';
import type { Script, ScriptTable } from './detect.ts';
import { Evidence, parseBeside } from './evidence.ts';
import { DERIVED, Forms } from './forms.ts';
import { read } from './read.ts';
import type { Column } from './read.ts';
import { Review } from './review.ts';
import { Around } from './rules/around.ts';
import { ZhuRule } from './rules/zhu.ts';
import { Table } from './table.ts';
import type { TableRow } from './table.ts';

// What the user converts to: Simplified, Traditional by a standard, Japanese shinjitai; or, written from one of
// these in other forms (src/core/forms.ts), Japanese kyujitai and Korean hanja.
export type Target = 's' | 'gov' | 'tw' | 'hk' | 'mo' | 'jp' | 'old' | 'kr';
// The standards of Traditional Chinese the user can choose from, in the order of the settings.
export const STANDARDS = ['gov', 'tw', 'hk', 'mo'] as const satisfies readonly Target[];
export type Standard = (typeof STANDARDS)[number];
// The targets with a column in the tables.
export const TARGETS: readonly Target[] = ['s', 'gov', 'tw', 'hk', 'jp'];

// Reads a data file: node:fs in the tests, the data packed into main.js in the plugin.
export type ReadData = (path: string) => string;

export const WORDS: Record<Script, string> = { s: 'src/data/tables/simplified.tsv', t: 'src/data/tables/traditional.tsv', j: 'src/data/tables/japanese.tsv' };
export const ORDINARY = 'src/data/tables/words.tsv';
export const RULES = 'src/data/tables/rules.tsv';
export const SCRIPTS = 'src/data/tables/scripts.tsv';
export const CUES = 'src/data/cues.tsv';
// Characters that what stands around them tells.
export const AROUND = 'src/data/around.tsv';
// What settles the characters of Simplified text no word settles, a file per target.
export const EVIDENCE: Partial<Record<Target, string>> = { gov: 'src/data/evidence/gov.tsv', tw: 'src/data/evidence/tw.tsv', hk: 'src/data/evidence/hk.tsv', jp: 'src/data/evidence/jp.tsv' };
// How often the words of a target are written wrong, a file per target.
export const REVIEW: Partial<Record<Target, string>> = { gov: 'src/data/review/gov.tsv', tw: 'src/data/review/tw.tsv', hk: 'src/data/review/hk.tsv', jp: 'src/data/review/jp.tsv', mo: 'src/data/review/mo.tsv' };
// What tells the forms of a place apart, for the window.
export const MEANINGS = 'src/data/meanings.tsv';
// What the window need not list of Traditional and Japanese text.
export const SETTLED = 'src/data/settled.tsv';
const WHOLE_WORD = '_*';
// The Traditional table as Japanese text is read by it: a column of its own where it differs.
export const AFTER_JAPANESE = 'j.';
export const NO_ROW = '-';

// Where 著 is written if nothing beside it tells: 着 into Simplified and general-standard Traditional
// (decision 35); 著, as the text has it, for Hong Kong and Japan, which write 著 too (decision 63).
const ZHU: Partial<Record<Target, { writesZhu: boolean }>> = { s: { writesZhu: false }, gov: { writesZhu: false }, hk: { writesZhu: true }, jp: { writesZhu: true } };

export interface Surname {
	// The surname's form first, the usual form last.
	forms: readonly string[];
	gloss: string;
}

// What a target's text may hold, whatever it came from.
export interface TargetRules {
	// Characters that cannot stand in its text.
	foreign: ReadonlySet<string>;
	// Characters its table lacks, by their common reading (decision 43), and the Traditional words that
	// write such a character itself (叶韻 張三丰).
	common: ReadonlyMap<string, string>;
	words: ReadonlyMap<string, readonly string[]>;
	// Decision 44: Simplified characters that are themselves Traditional surnames (涂 钟 范).
	surnames: ReadonlyMap<string, Surname>;
	// Characters Japanese text keeps (机 叶).
	japaneseKeeps: ReadonlySet<string>;
}

type Rule = readonly [key: string, value: string, gloss: string];

export const lazy = <T>(make: () => T): (() => T) => {
	let made: { value: T } | null = null;
	return () => (made ??= { value: make() }).value;
};

const lines = (text: string): string[] => text.split('\n').filter(line => line && !line.startsWith('#'));

export class Tables {
	private readonly read: ReadData;
	readonly cues: () => Cues;
	readonly around: () => Around;
	readonly scripts: () => ScriptTable;
	readonly vocabulary: () => Vocabulary;
	private readonly rules: () => ReadonlyMap<string, readonly Rule[]>;
	private readonly made = new Map<string, unknown>();

	constructor(read: ReadData) {
		this.read = read;
		this.cues = lazy(() => new Cues(read(CUES)));
		this.around = lazy(() => new Around(read(AROUND), word => [...word].length > 1 && this.vocabulary().has(word)));
		this.scripts = lazy(() => parseScriptTable(read(SCRIPTS)));
		this.vocabulary = lazy(() => new Vocabulary(read(ORDINARY), this.cues().set('alone'), this.cues().set('not-a-word')));
		this.rules = lazy(() => {
			const rules = new Map<string, Rule[]>();
			for (const line of lines(read(RULES)).slice(1)) {
				const [whose, kind, key = '', value = '', gloss = ''] = line.split('\t');
				const id = `${whose} ${kind}`;
				rules.set(id, [...(rules.get(id) ?? []), [key, value, gloss]]);
			}
			return rules;
		});
	}

	private once<T>(key: string, make: () => T): T {
		if (!this.made.has(key)) this.made.set(key, make());
		return this.made.get(key) as T;
	}

	private of(id: string): readonly Rule[] {
		return this.rules().get(id) ?? [];
	}

	private chars(id: string): ReadonlySet<string> {
		return new Set(this.of(id).flatMap(([, value]) => [...value]));
	}

	private rows(script: Script): { names: readonly string[]; rows: readonly (readonly string[])[] } {
		return this.once(`rows ${script}`, () => {
			const [header, ...rows] = lines(this.read(WORDS[script]));
			return { names: header.split('\t'), rows: rows.map(line => line.split('\t')) };
		});
	}

	private table(script: Script, target: Target, after = false): Table {
		return this.once(`table ${script} ${target} ${after}`, () => {
			const { names, rows } = this.rows(script);
			const own = names.indexOf(target);
			const other = after ? names.indexOf(AFTER_JAPANESE + target) : -1;
			const table = new Table([]);
			for (const row of rows) {
				const cell = row[other] || row[own];
				if (cell && cell !== NO_ROW) table.set(row[0], cell);
			}
			return table;
		});
	}

	// Traditional text: which words for a stray Simplified character give way (decision 110). Those that an ordinary
	// word crosses, where the text read as Simplified has the character as it stands.
	private strays(target: Target, chars: readonly string[]): (start: number, end: number, row: TableRow) => boolean {
		const simplified = lazy(() => chars.map(c => this.table('t', 's').get(c)?.out[0] ?? c));
		const written = lazy(() => read(this.column(target, 's')!, simplified().join('')).out);
		const crossed = this.vocabulary().strays(chars, this.table('t', target), simplified);
		return (start, end, row) => crossed(start, end, row) && row.out.every((c, k) => c === chars[start + k] || written()[start + k] === chars[start + k] || this.table('t', target).get(chars[start + k])?.out[0] === c);
	}

	// How text of a script is written for a target; null where it is written so already.
	column(target: Target, script: Script): Column | null {
		if (target === 's' && script === 's') return null;
		return this.once(`column ${script} ${target}`, () => {
			const id = `${script}>${target}`;
			const cues = this.cues();
			const own = script === 's' ? EVIDENCE[target] : undefined;
			const evidence = new Evidence(own ? this.read(own) : '');
			const beside = this.of(`${id} near`).filter(([, rule]) => rule !== WHOLE_WORD).map(([source, rule]) => [source, parseBeside(source, rule)] as const);
			for (const [source, rule] of beside) evidence.settle(source, rule);
			const words = (kind: string): ReadonlySet<string> => new Set(this.of(`${id} ${kind}`).map(([, w]) => w));
			const zhu = script === 't' ? ZHU[target] : undefined;
			return {
				id,
				tables: script === 'j' && target !== 'jp' ? [this.table('j', target), this.table('t', target, true)] : [this.table(script, target)],
				target,
				vocabulary: script === 's' ? this.vocabulary() : null,
				strays: script === 't' && target !== 's' ? chars => this.strays(target, chars) : null,
				pinned: this.chars(`${id} pinned`),
				evidence,
				certain: new Set(this.of(`${id} near`).filter(([, rule]) => rule === WHOLE_WORD).map(([source]) => source)),
				zhu: zhu ? new ZhuRule(cues, beside.find(([source]) => source === cues.one('zhu'))?.[1], { kept: words('zhu'), changed: words('zhe') }, zhu.writesZhu) : null,
				cues,
				rare: target === 's' && script !== 's' ? new Map(this.of('s rare').map(([c, forms]) => [c, forms.split(' ')])) : new Map(),
				agreed: this.chars(`${target} agreed`),
			};
		});
	}

	// The forms of a target written from another; null where it has tables of its own.
	forms(target: Target): Forms | null {
		const derived = DERIVED[target];
		return derived ? this.once(`forms ${target}`, () => new Forms(this.read(derived.path))) : null;
	}

	// What to look over in text written for a target; Simplified text has no list.
	review(target: Target): Review | null {
		const path = REVIEW[target];
		return path ? this.once(`review ${target}`, () => new Review(this.read(path))) : null;
	}

	// What tells the forms of a place apart: the file, which core/meanings.ts reads.
	meanings(): string {
		return this.read(MEANINGS);
	}

	// The characters and words the window need not list, as a target writes them (泪 for 淚, 苹果 for 蘋果).
	settled(target: Target): ReadonlySet<string> {
		return this.once(`settled ${target}`, () => new Set(lines(this.read(SETTLED)).slice(1).map(line => line.split('\t')).filter(([targets]) => targets.split(',').includes(target)).map(([, source, written]) => `${source} ${written}`)));
	}

	target(target: Target): TargetRules {
		return this.once(`target ${target}`, () => {
			const common = new Map(this.of(`${target} common`).map(([c, reading]) => [c, reading]));
			const words = new Map<string, string[]>();
			for (const w of this.of(`${target} words`).flatMap(([, value]) => value.split(' '))) for (const c of new Set(w)) if (common.has(c)) words.set(c, [...(words.get(c) ?? []), w]);
			return {
				foreign: this.chars(`${target} foreign`),
				common,
				words,
				surnames: new Map(this.of(`s>${target} surname`).map(([c, forms, gloss]) => [c, { forms: forms.split(' '), gloss }])),
				japaneseKeeps: this.chars('j keeps'),
			};
		});
	}
}
