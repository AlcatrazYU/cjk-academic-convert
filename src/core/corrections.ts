// Our corrections, layered on the OpenCC and TerryTian dictionaries (src/data/corrections.tsv; its
// header explains the columns). This file is the only one that knows what the kinds of row mean: the
// rest of the core asks for one kind at a time and gets a table of it, so that a row of one kind is
// never read by a rule it is not for.

import type { Entry } from './dictionary.ts';

// The kinds of row. The list is closed (Internal-8, step 2): new knowledge is a row, not a new kind.
export const ACTIONS = ['default', 'add', 'remove', 'fold', 'map', 'keep', 'common', 'surname', 'general', 'oldform', 'only', 'near'] as const;
export type CorrectionAction = (typeof ACTIONS)[number];

export interface Correction {
	scheme: string;
	layer: 'char' | 'word';
	action: CorrectionAction;
	source: string;
	// Candidates, the default first.
	result: string[];
	// Whether the place is still listed for the user to confirm.
	doubt: boolean;
	basis: string;
	level: string;
	gloss: string;
	decision: string;
}

export function parseCorrections(text: string): Correction[] {
	const rows = text.split('\n').filter(line => line.trim() && !line.startsWith('#'));
	const header = rows.shift()?.split('\t') ?? [];
	if (header.slice(0, 6).join(',') !== 'scheme,layer,action,source,result,doubt') throw new Error('corrections.tsv: unexpected header');
	const actions = new Set<string>(ACTIONS);
	return rows.map((line, i) => {
		const [scheme = '', layer = '', action = '', source = '', result = '', doubt = '', basis = '', level = '', gloss = '', decision = ''] = line.split('\t');
		if ((layer !== 'char' && layer !== 'word') || !actions.has(action) || !source || !result || (doubt !== 'yes' && doubt !== 'no')) {
			throw new Error(`corrections.tsv row ${i + 2}: ${line}`);
		}
		return { scheme, layer, action: action as CorrectionAction, source, result: result.split(' '), doubt: doubt === 'yes', basis, level, gloss, decision };
	});
}

// The rows of a scheme, in file order; 'a+b' gives scheme b's rows after scheme a's.
export const rowsOf = (rows: readonly Correction[], ids: string): Correction[] => ids.split('+').flatMap(id => rows.filter(r => r.scheme === id));

// The kinds that change a dictionary. The others depend on the sentence, so the rules apply them.
const IN_DICTIONARY: ReadonlySet<CorrectionAction> = new Set<CorrectionAction>(['default', 'add', 'remove', 'map']);

// Apply one scheme's corrections to the phrase and character dictionaries of the conversion stage
// they belong to (both given as maps, changed in place). The entries change before the lookup tables
// are built, so a correction costs nothing per character at conversion time.
export function applyCorrections(rows: readonly Correction[], phrases: Map<string, readonly string[]> | null, chars: Map<string, readonly string[]> | null): void {
	for (const r of rows) {
		if (!IN_DICTIONARY.has(r.action)) continue;
		if (r.layer === 'word') {
			if (r.action !== 'map' && r.action !== 'remove') throw new Error(`word correction ${r.scheme} ${r.source}: only map and remove are allowed`);
			if (!phrases) throw new Error(`word correction ${r.scheme} ${r.source}: the stage has no phrase dictionary`);
			// A removed word is converted character by character; its result column records the
			// dictionary value being dropped.
			if (r.action === 'remove') {
				if (!phrases.has(r.source)) throw new Error(`word correction ${r.scheme} ${r.source}: not in the phrase dictionary`);
				phrases.delete(r.source);
			} else phrases.set(r.source, r.result);
			continue;
		}
		if (!chars) throw new Error(`character correction ${r.scheme} ${r.source}: the stage has no character dictionary`);
		const current = chars.get(r.source) ?? [r.source];
		const [first] = r.result as [string];
		switch (r.action) {
			case 'default':
				chars.set(r.source, [first, ...current.filter(c => c !== first)]);
				break;
			case 'remove': {
				const left = current.filter(c => c !== first);
				chars.set(r.source, left.length ? left : [r.source]);
				break;
			}
			case 'add':
				if (!current.includes(first)) chars.set(r.source, [...current, first]);
				break;
			case 'map':
				chars.set(r.source, r.result);
				break;
		}
	}
}

// How a place whose dictionary key is `key` is shown, when its dictionary offers several candidates.
export interface ListingRule {
	// Listed for confirmation at all.
	listed: boolean;
	// Listed in the folded line (decision 26), with this extra candidate offered.
	fold: string | null;
	gloss: string;
}

// Per key, from one scheme's rows. A key with a fold row is folded. Otherwise the last default, add
// or map row for the key decides whether it is listed; a remove row's doubt column is about the
// removed candidate, so it decides nothing. Places of keys without rows are folded (decision 59).
export function listingRules(rows: readonly Correction[]): Map<string, ListingRule> {
	const rules = new Map<string, ListingRule>();
	for (const r of rows) {
		if (r.action !== 'default' && r.action !== 'add' && r.action !== 'map' && r.action !== 'fold' && r.action !== 'oldform') continue;
		const old = rules.get(r.source);
		const gloss = r.gloss || old?.gloss || '';
		if (r.action === 'fold') rules.set(r.source, { listed: true, fold: r.result[0]!, gloss });
		else if (old?.fold) rules.set(r.source, { ...old, gloss });
		else rules.set(r.source, { listed: r.doubt, fold: null, gloss });
	}
	return rules;
}

// What stands beside a character or a word often settles its meaning (很乾, 乾了): beside one of
// these the written form is certain and is not asked about. A near row's result is the characters
// before, an underscore, the characters after; * stands for anything. A third part, 'vernacular',
// makes it certain in any stretch of vernacular Chinese (著 there is 着; in a classical text it may be
// 著); 'vernacular=' and a form writes that form there (藉 is 借 today, 藉 in older texts).
export interface Neighbours {
	before: ReadonlySet<string>;
	after: ReadonlySet<string>;
	vernacular: boolean;
	// What vernacular text writes for it, where that is not the default.
	today: string | null;
}

// Decision 45: what the general standard writes where Annex 1 gives a character only variants.
export interface GeneralRows {
	// The forms it may write, the regions' forms first, the standard character last.
	chars: ReadonlyMap<string, readonly string[]>;
	// Words the dictionary decides (并处 併處), longest first; two forms where the meaning decides
	// (凄凉: 淒涼 悽涼).
	words: ReadonlyArray<{ word: readonly string[]; forms: readonly (readonly string[])[] }>;
	// Decision 58 (3): the only words it writes a variant in (彿: 彷彿 髣髴).
	only: ReadonlyMap<string, readonly (readonly string[])[]>;
}

// The table of corrections by kind. Every method is one kind of row, asked for in one place
// (tests/structure.test.ts).
export class Corrections {
	private readonly rows: readonly Correction[];

	constructor(text: string) {
		this.rows = parseCorrections(text);
	}

	private chars(ids: string, action: CorrectionAction): Correction[] {
		return rowsOf(this.rows, ids).filter(r => r.layer === 'char' && r.action === action);
	}

	// Our rows for one conversion stage: its dictionaries changed in place; which keys are listed; and
	// the characters mapped to themselves, written that way in the target, phrases included.
	stage(ids: string, phrases: Map<string, readonly string[]> | null, chars: Map<string, readonly string[]> | null): { listing: Map<string, ListingRule>; pinned: string[] } {
		const rows = rowsOf(this.rows, ids);
		applyCorrections(rows, phrases, chars);
		return { listing: listingRules(rows), pinned: rows.filter(r => r.layer === 'char' && r.action === 'map' && r.result.length === 1 && r.result[0] === r.source).map(r => r.source) };
	}

	// Per character or word, the neighbours that settle it, over the stages of a route.
	near(stages: readonly string[]): Map<string, Neighbours> {
		const into = new Map<string, Neighbours>();
		for (const r of stages.flatMap(ids => rowsOf(this.rows, ids))) {
			if (r.action !== 'near') continue;
			const [before, after, extra, ...rest] = r.result[0]!.split('_');
			if (before === undefined || after === undefined || (extra !== undefined && !/^vernacular(=.)?$/u.test(extra)) || rest.length || r.result.length > 1 || r.doubt) throw new Error(`near row ${r.scheme} ${r.source}: before_after, not asked`);
			const own = into.get(r.source);
			into.set(r.source, { before: new Set([...(own?.before ?? []), ...before]), after: new Set([...(own?.after ?? []), ...after]), vernacular: extra !== undefined || !!own?.vernacular, today: extra?.split('=')[1] ?? own?.today ?? null });
		}
		return into;
	}

	// Our words holding a character that write it, or anything else, there: for the rule of 著, whose
	// words settle it (著書), whatever stands beside.
	wordsHolding(ids: string, c: string): { kept: Set<string>; changed: Set<string> } {
		const words = rowsOf(this.rows, ids).filter(r => r.layer === 'word' && r.action === 'map' && !r.doubt && r.source.includes(c));
		const keeps = (r: Correction): boolean => r.result[0]!.includes(c);
		return { kept: new Set(words.filter(keeps).map(r => r.source)), changed: new Set(words.filter(r => !keeps(r)).map(r => r.source)) };
	}

	general(ids: string): GeneralRows {
		return {
			chars: new Map(this.chars(ids, 'general').map(r => [r.source, r.result])),
			words: rowsOf(this.rows, ids)
				.filter(r => r.layer === 'word' && r.action === 'general')
				.map(r => ({ word: [...r.source], forms: r.result.map(w => [...w]) }))
				.sort((a, b) => b.word.length - a.word.length),
			only: new Map(this.chars(ids, 'only').map(r => [r.source, r.result.map(w => [...w])])),
		};
	}

	// Decision 44: per Simplified character that is itself a Traditional surname, the forms to write
	// where it is one (surname forms first, the usual form last).
	surnames(ids: string): Map<string, { forms: string[]; gloss: string }> {
		return new Map(this.chars(ids, 'surname').map(r => [r.source, { forms: r.result, gloss: r.gloss }]));
	}

	// Decision 48: per old form in Japanese text, the form the target writes.
	oldForms(ids: string): Map<string, { form: string; doubt: boolean; gloss: string }> {
		return new Map(this.chars(ids, 'oldform').map(r => [r.source, { form: r.result[0]!, doubt: r.doubt, gloss: r.gloss }]));
	}

	// Decision 43: common readings (a character the target's table lacks, the reading it has).
	common(ids: string): Map<string, string> {
		return new Map(this.chars(ids, 'common').map(r => [r.source, r.result[0]!]));
	}

	// Decision 53: the source and route characters the keep rows name (松鬆).
	keptPairs(ids: string): Set<string> {
		return new Set(this.chars(ids, 'keep').flatMap(r => r.result.map(x => r.source + x)));
	}

	// Characters Japanese writes, kept in Japanese text (decisions 42 (5), 43): 机 叶.
	kept(ids: string): Set<string> {
		return new Set(this.chars(ids, 'keep').map(r => r.source));
	}

	// The words our rows decide, by first character.
	decidedWords(ids: string): Map<string, string[][]> {
		const words = new Map<string, string[][]>();
		for (const r of rowsOf(this.rows, ids)) {
			if (r.layer !== 'word' || (r.action !== 'map' && r.action !== 'keep')) continue;
			const w = [...r.source];
			words.set(w[0]!, [...(words.get(w[0]!) ?? []), w]);
		}
		return words;
	}

	// The words our rows write.
	writtenWords(ids: string): string[] {
		return rowsOf(this.rows, ids).filter(r => r.layer === 'word' && r.action === 'map').flatMap(r => r.result);
	}

	// The characters our rows are about.
	ruledChars(ids: string): string[] {
		return rowsOf(this.rows, ids).filter(r => r.layer === 'char' && r.action !== 'near').map(r => r.source);
	}

	// Every character our rows write: a remove row's result is what it takes away, a near row's is the
	// characters beside.
	writtenChars(ids: string): Set<string> {
		return new Set(rowsOf(this.rows, ids).filter(r => r.action !== 'remove' && r.action !== 'near').flatMap(r => r.result.flatMap(w => [...w])));
	}
}

export const toMap = (entries: Iterable<Entry>): Map<string, readonly string[]> => {
	const map = new Map<string, readonly string[]>();
	for (const [k, v] of entries) if (!map.has(k)) map.set(k, v);
	return map;
};
