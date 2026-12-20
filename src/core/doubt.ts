// Converting a run of plain text and finding the places to confirm (decisions 21, 22, 26, 35, 36, 38).
// Every dictionary entry keeps the number of code points, so the n-th code point of the output
// belongs to the n-th code point of the input; places are spans of code points.

import { listingKey } from './schemes.ts';
import type { BuiltScheme } from './schemes.ts';
import type { Ambiguity } from './engine.ts';
import { zhuKept } from './rules.ts';

// 'multiple': the dictionary offers more than one candidate. 'overlap': the word taken runs into
// another word that writes the shared characters differently. 'rare': where Traditional becomes
// Simplified, a character whose Simplified form is in a CJK extension block, which common fonts may
// not show: converted where the general standard's table gives that form, left as it is otherwise,
// and listed either way.
export type PlaceKind = 'multiple' | 'overlap' | 'rare';

export interface Place {
	// Code point span, the same in the input and the output.
	start: number;
	end: number;
	source: string;
	// The written choice first; every choice has as many code points as the source.
	choices: string[];
	kind: PlaceKind;
	// Shown in the folded line: the written choice is almost always right (decision 26).
	folded: boolean;
	gloss: string;
}

export interface Converted {
	output: string;
	places: Place[];
}

// The output would not line up with the input character by character: nothing may be written.
export class InvariantError extends Error {}

const astral = (s: string): boolean => /[\u{10000}-\u{10FFFF}]/u.test(s);

function unique(list: readonly string[]): string[] {
	return [...new Set(list)];
}

export function convertRun(scheme: BuiltScheme, s: string): Converted {
	const { engine } = scheme;
	const r = engine.inspect(s);
	const src = [...s];
	const out = [...r.output];
	if (out.length !== src.length) throw new InvariantError(`${scheme.id}: ${src.length} code points in, ${out.length} out`);

	// Code point index of every UTF-16 offset that starts a code point, and the end.
	const index = new Map<number, number>();
	let offset = 0;
	src.forEach((c, n) => {
		index.set(offset, n);
		offset += c.length;
	});
	index.set(offset, src.length);
	const starts = [...index.keys()];

	for (let n = 0; n < src.length; n++) {
		const pin = scheme.pinned.get(src[n]!);
		if (pin !== undefined) out[n] = pin;
		if (scheme.zhu && src[n] === '著' && out[n] === '着' && zhuKept(s, starts[n]!)) out[n] = '著';
	}

	// A candidate's final form, with the pinned characters of its span put back.
	const final = (start: number, text: string): string => {
		if (!scheme.pinned.size) return text;
		const chars = [...text];
		return chars.map((c, i) => scheme.pinned.get(src[start + i]!) ?? c).join('');
	};

	const places: Place[] = [];
	const add = (start: number, end: number, alternatives: readonly string[], kind: PlaceKind, folded: boolean, gloss: string): void => {
		const written = out.slice(start, end).join('');
		const choices = unique([written, ...alternatives]).filter(c => [...c].length === end - start);
		if (choices.length > 1) places.push({ start, end, source: src.slice(start, end).join(''), choices, kind, folded, gloss });
	};

	const seen = new Set<Ambiguity>();
	for (const token of r.tokens) {
		for (const amb of token.amb) {
			if (seen.has(amb)) continue;
			seen.add(amb);
			const rule = scheme.listing.get(listingKey(amb.dict, amb.key));
			if (rule && !rule.listed) continue;
			const candidates = rule?.fold && !amb.candidates.includes(rule.fold) ? [...amb.candidates, rule.fold] : amb.candidates;
			const start = index.get(amb.from)!;
			const end = index.get(amb.to)!;
			add(start, end, candidates.map(c => final(start, engine.convertFrom(amb.next, c))), 'multiple', !!rule?.fold, rule?.gloss ?? '');
		}
	}

	// Two words claiming the same characters (decision 36): the word taken by forward maximum matching
	// ends inside a longer-reaching word that starts within it and writes the shared characters
	// differently. The written text stays; the other reading is listed.
	if (scheme.firstPhrases.length) {
		for (const t of r.first) {
			const a = t.from;
			const b = t.to;
			if (b - a < 2 || t.out.length !== b - a) continue;
			for (let k = a + 1; k < b; k++) {
				let best: { end: number; values: readonly string[]; key: string } | null = null;
				for (const trie of scheme.firstPhrases) {
					for (const m of trie.matchAll(s, k)) if (m.end > b && m.end - k <= 8 && (!best || m.end > best.end)) best = m;
				}
				if (!best) continue;
				// A word that reaches further only by kana (Japanese 余は after 残余) claims no other word.
				if (!/\p{Script=Han}/u.test(s.slice(b, best.end))) continue;
				const theirs = best.values[0]!;
				if (theirs.length !== best.key.length) continue;
				const shared = theirs.slice(0, b - k);
				if (shared === t.out.slice(k - a)) continue;
				const start = index.get(a)!;
				const alternative = engine.convertFrom(1, engine.convertFrom(0, s.slice(a, k)) + shared);
				add(start, index.get(b)!, [final(start, alternative)], 'overlap', false, '');
				break;
			}
		}
	}

	if (scheme.rare.size) {
		for (let n = 0; n < src.length; n++) {
			const forms = scheme.rare.get(src[n]!);
			// Left as it is (decision 22), or converted to an extension-block form (decision 38).
			if (forms && out[n] === src[n]) add(n, n + 1, forms, 'rare', false, '');
			else if (astral(out[n]!) && !astral(src[n]!)) add(n, n + 1, [src[n]!], 'rare', false, '');
		}
	}

	return { output: out.join(''), places: mergePlaces(places) };
}

// One place per span: choices joined, folded only if every source of it was.
function mergePlaces(places: readonly Place[]): Place[] {
	const bySpan = new Map<string, Place>();
	for (const p of places) {
		const key = `${p.start},${p.end}`;
		const old = bySpan.get(key);
		if (!old) bySpan.set(key, { ...p, choices: [...p.choices] });
		else {
			old.choices = unique([...old.choices, ...p.choices]);
			old.folded &&= p.folded;
			old.gloss ||= p.gloss;
		}
	}
	return [...bySpan.values()].sort((x, y) => x.start - y.start || y.end - x.end);
}

// The confirmation list: one row per source text (decision 21), in order of first appearance.
export interface DoubtRow {
	source: string;
	choices: string[];
	places: Place[];
	folded: boolean;
	gloss: string;
}

export function groupPlaces(places: readonly Place[]): DoubtRow[] {
	const rows = new Map<string, DoubtRow>();
	for (const p of places) {
		const row = rows.get(p.source);
		if (!row) rows.set(p.source, { source: p.source, choices: [...p.choices], places: [p], folded: p.folded, gloss: p.gloss });
		else {
			row.choices = unique([...row.choices, ...p.choices]);
			row.places.push(p);
			row.folded &&= p.folded;
			row.gloss ||= p.gloss;
		}
	}
	return [...rows.values()];
}
