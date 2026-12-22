// Our corrections, layered on the OpenCC and TerryTian dictionaries (src/data/corrections.tsv; its
// header explains the columns). A correction changes the dictionary entries before the lookup
// tables are built, so it costs nothing per character at conversion time.

import type { Entry } from './dictionary.ts';

export type CorrectionAction = 'default' | 'add' | 'remove' | 'fold' | 'map' | 'keep' | 'common' | 'surname' | 'general' | 'oldform' | 'only' | 'near';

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

const ACTIONS = new Set<string>(['default', 'add', 'remove', 'fold', 'map', 'keep', 'common', 'surname', 'general', 'oldform', 'only', 'near']);

export function parseCorrections(text: string): Correction[] {
	const rows = text.split('\n').filter(line => line.trim() && !line.startsWith('#'));
	const header = rows.shift()?.split('\t') ?? [];
	if (header.slice(0, 6).join(',') !== 'scheme,layer,action,source,result,doubt') throw new Error('corrections.tsv: unexpected header');
	return rows.map((line, i) => {
		const [scheme = '', layer = '', action = '', source = '', result = '', doubt = '', basis = '', level = '', gloss = '', decision = ''] = line.split('\t');
		if ((layer !== 'char' && layer !== 'word') || !ACTIONS.has(action) || !source || !result || (doubt !== 'yes' && doubt !== 'no')) {
			throw new Error(`corrections.tsv row ${i + 2}: ${line}`);
		}
		return { scheme, layer, action: action as CorrectionAction, source, result: result.split(' '), doubt: doubt === 'yes', basis, level, gloss, decision };
	});
}

// Apply one scheme's corrections to the phrase and character dictionaries of the conversion stage
// they belong to (both given as maps, changed in place).
export function applyCorrections(rows: readonly Correction[], phrases: Map<string, readonly string[]> | null, chars: Map<string, readonly string[]> | null): void {
	for (const r of rows) {
		// Common readings (decision 43), surname forms (decision 44), the regions' general forms
		// (decision 45), old forms in Japanese text (decision 48) and the words a variant is written in
		// (decision 58) depend on the sentence, so the converter applies them, not the dictionaries.
		if (r.action === 'keep' || r.action === 'fold' || r.action === 'common' || r.action === 'surname' || r.action === 'general' || r.action === 'oldform' || r.action === 'only' || r.action === 'near') continue;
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
		if (r.action === 'keep' || r.action === 'remove' || r.action === 'common' || r.action === 'surname' || r.action === 'general' || r.action === 'only' || r.action === 'near') continue;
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
// before, an underscore, the characters after; * stands for anything. A third part, 白话, makes it
// certain in any stretch of vernacular Chinese (著 there is 着; in a classical text it may be 著); 白话
// and a form writes that form there (藉 is 借 today, 藉 in older texts).
export interface Neighbours {
	before: ReadonlySet<string>;
	after: ReadonlySet<string>;
	vernacular: boolean;
	// What vernacular text writes for it, where that is not the default.
	today: string | null;
}

export function neighbourRules(rows: readonly Correction[], into: Map<string, Neighbours>): void {
	for (const r of rows) {
		if (r.action !== 'near') continue;
		const [before, after, extra, ...rest] = r.result[0]!.split('_');
		if (before === undefined || after === undefined || (extra !== undefined && !/^白话.?$/u.test(extra)) || rest.length || r.result.length > 1 || r.doubt) throw new Error(`near row ${r.scheme} ${r.source}: before_after, not asked`);
		const own = into.get(r.source);
		into.set(r.source, { before: new Set([...(own?.before ?? []), ...before]), after: new Set([...(own?.after ?? []), ...after]), vernacular: extra !== undefined || !!own?.vernacular, today: extra?.slice(2) || own?.today || null });
	}
}

export const toMap = (entries: Iterable<Entry>): Map<string, readonly string[]> => {
	const map = new Map<string, readonly string[]>();
	for (const [k, v] of entries) if (!map.has(k)) map.set(k, v);
	return map;
};
