// The general standard's own choices, where Annex 1 gives a character only variants (decision 45): it
// writes what Taiwan and Hong Kong both write there (決定, 關於, 合併, 并州); where they differ, the
// standard character stays if one of them writes it (峰 峯), else the form the character usually takes
// (捲煙 for 卷烟, 捲菸 and 捲煙). The regions' choices come along.

import type { Cell, CellPlace } from './words.ts';
import type { Row } from './rows.ts';
import { rowsOf } from './rows.ts';

const unique = <T>(xs: readonly T[]): T[] => [...new Set(xs)];

export interface Standard {
	// The forms it may write for a character, the regions' forms first, the standard character last.
	chars: ReadonlyMap<string, readonly string[]>;
	// Words the dictionary decides (并处 併處), longest first; two forms where the meaning decides
	// (凄凉: 淒涼 悽涼).
	words: ReadonlyArray<{ word: readonly string[]; forms: readonly (readonly string[])[] }>;
	// Decision 58 (3): the only words it writes a variant in (彿: 彷彿 髣髴).
	only: ReadonlyMap<string, readonly (readonly string[])[]>;
}

export function standardOf(all: readonly Row[]): Standard {
	const rows = rowsOf(all, 's2gov');
	return {
		chars: new Map(rows.filter(r => r.layer === 'char' && r.action === 'general').map(r => [r.source, r.result])),
		words: rows.filter(r => r.layer === 'word' && r.action === 'general').map(r => ({ word: [...r.source], forms: r.result.map(w => [...w]) })).sort((a, b) => b.word.length - a.word.length),
		only: new Map(rows.filter(r => r.action === 'only').map(r => [r.source, r.result.map(w => [...w])])),
	};
}

// The first of words that chars spell over character i, with its span.
const wordOver = (chars: readonly string[], i: number, words: readonly (readonly string[])[]): { word: readonly string[]; start: number; end: number } | null => {
	for (const word of words) for (let start = Math.max(0, i - word.length + 1); start <= i; start++) if (word.every((c, j) => chars[start + j] === c)) return { word, start, end: start + word.length };
	return null;
};

// What each region writes in a word, as text of its script has it and as Simplified text has it.
export interface Regional {
	tw: Cell;
	hk: Cell;
}

export interface Reading {
	simplified: boolean;
	regions: (word: string) => Regional;
	// The regions' reading of Simplified text: a character they never write is a Simplified form in
	// Traditional text as well (强 → 強).
	fromSimplified: (word: string) => Regional;
	// Traditional characters in their own right (于: 於 于), not only others' Simplified forms (决: 決).
	own: ReadonlySet<string>;
}

export function general({ chars: rows, words, only }: Standard, { simplified, regions, fromSimplified, own }: Reading, word: string, cell: Cell): Cell {
	const src = [...word];
	const out = [...cell.out];
	const at = (i: number): string => (simplified ? src[i]! : out[i]!);
	if (!out.some((_, i) => rows.has(at(i)))) return cell;
	const { tw, hk } = regions(word);
	const [twOut, hkOut] = [[...tw.out], [...hk.out]];
	const listedAt = (i: number): CellPlace | undefined => {
		const p = tw.places.find(q => q.start === i && q.end === i + 1);
		return p && hk.places.some(q => q.start === i && q.end === i + 1 && q.forms.join() === p.forms.join()) ? p : undefined;
	};
	// The dictionary's words first (Simplified text only: its words are Simplified).
	const decided = new Map<number, string[]>();
	if (simplified) for (const { word: w, forms } of words) for (let s = 0; s + w.length <= src.length; s++) {
		if (w.every((c, j) => src[s + j] === c)) w.forEach((c, j) => { if (rows.has(c) && !decided.has(s + j)) decided.set(s + j, unique(forms.map(f => f[j]!))); });
	}
	let places = cell.places;
	src.forEach((c, i) => {
		const x = at(i);
		const forms = rows.get(x);
		// Traditional text keeps the character where the regions write it too (于 并 游).
		if (!forms || (!simplified && out[i] === c && own.has(c))) return;
		const r = simplified || c !== x ? null : fromSimplified(word);
		const a = r ? [...r.tw.out][i]! : twOut[i]!;
		const b = r ? [...r.hk.out][i]! : hkOut[i]!;
		const dict = decided.get(i);
		// What both regions write as the source has it stays (古书的彊), decision 45 (4).
		const asSource = !simplified && c !== x && a === c && b === c;
		const form = dict ? dict[0]! : asSource ? c : a === b ? a : a !== x && b !== x && [a, b].includes(forms[0]!) ? forms[0]! : x;
		if (form === out[i] || (!dict && !asSource && a === b && !forms.includes(form))) return;
		// A variant written only in some words is written only where the text then forms one of them;
		// elsewhere the standard character stays, the word both regions write folded (仿佛: 彷彿).
		const variant = only.get(form);
		if (variant && !wordOver(out.map((y, k) => (k === i ? form : y)), i, variant)) {
			const w = wordOver(twOut, i, variant);
			if (w && wordOver(hkOut, i, [w.word]) && !places.some(q => q.start < w.end && w.start < q.end)) places = [...places, { start: w.start, end: w.end, forms: [out.slice(w.start, w.end).join(''), w.word.join('')], asked: false, gloss: '' }];
			return;
		}
		const was = out[i]!;
		out[i] = form;
		const listed = listedAt(i);
		const choices = dict ? [...dict, a] : a !== b ? [a, b, x] : listed ? listed.forms.filter(f => forms.includes(f)) : [];
		// A word's place has every choice written so (復決 複決, not 複决); where that leaves one choice,
		// what was written before stays a choice (decision 52 (3)).
		const old = cell.places.find(q => q.start === i && q.end === i + 1);
		places = places.flatMap(q => {
			if (q.end <= i || q.start > i) return [q];
			if (q.end - q.start === 1) return [];
			const mapped = unique(q.forms.map(f => [...f].map((y, j) => (j === i - q.start && y === was ? form : y)).join('')));
			const kept = mapped.length > 1 ? mapped : unique([...mapped, q.forms[0]!]);
			return kept.length > 1 ? [{ ...q, forms: kept }] : [];
		});
		// A character the regions also write in Traditional text (于 姓、古义；并州) stays a choice.
		const offered = unique([form, ...choices, ...(old ? old.forms.filter(f => f !== was || forms.includes(f)) : []), ...(form !== x && own.has(x) ? [x] : [])]);
		if (offered.length > 1 && !places.some(q => q.start <= i && i < q.end)) places = [...places, { start: i, end: i + 1, forms: offered, asked: (listed ?? old)?.asked ?? false, gloss: (listed ?? old)?.gloss ?? '' }];
	});
	return { out: out.join(''), places: [...places].sort((a, b) => a.start - b.start) };
}
