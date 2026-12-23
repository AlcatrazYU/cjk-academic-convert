// The Japanese target's own forms: the characters common writing uses (decisions 53, 54), shinjitai for
// old forms and the common form for variants (decisions 48, 49).

import type { Cell, CellPlace } from './words.ts';
import { rowsOf } from './rows.ts';
import type { Row } from './rows.ts';
import type { Read } from './layers.ts';

const unique = <T>(xs: readonly T[]): T[] => [...new Set(xs)];
const isHan = (c: string): boolean => /\p{Script=Han}/u.test(c);

export interface Common {
	forms: readonly string[];
	asked: boolean;
	gloss: string;
}

export interface JapaneseForms {
	// Characters of common writing, and the Joyo ones among them: what general writing uses (the
	// Jinmeiyo characters are for names).
	common: ReadonlySet<string>;
	joyo: ReadonlySet<string>;
	// How an old form, a variant or a vulgar form is written, the first form written.
	modern: ReadonlyMap<string, Common>;
	// Forms Japanese writes beside the common one for a meaning (鬆 for 松: 骨粗鬆症).
	kept: ReadonlySet<string>;
	// The words our rows decide and how they write them, less those that write every character as common
	// writing does (私人).
	words: ReadonlyMap<string, string>;
	// Names that keep an old form (豫章, though 豫 is written 予), as Japanese writes them.
	names: readonly string[];
}

export function japaneseForms(read: Read, rows: readonly Row[]): JapaneseForms {
	const common = new Set<string>();
	const joyo = new Set<string>();
	let inJoyo = false;
	for (const line of read('src/data/jp-common.txt').split('\n')) {
		if (line.startsWith('#')) inJoyo = line.startsWith('# The Joyo table');
		else for (const c of line) {
			common.add(c);
			if (inJoyo) joyo.add(c);
		}
	}
	// An old form's row comes before a variant's.
	const modern = new Map<string, Common>(rowsOf(rows, 'jp2jp').filter(r => r.action === 'oldform' && r.layer === 'char').map(r => [r.source, { forms: [r.result[0]!], asked: r.doubt, gloss: r.gloss }]));
	for (const line of read('src/data/jp-variants.tsv').split('\n')) {
		if (!line || line.startsWith('#') || line.startsWith('variant\t')) continue;
		const [variant, forms] = line.split('\t') as [string, string];
		if (!modern.has(variant)) modern.set(variant, { forms: forms.split(' '), asked: forms.includes(' '), gloss: '' });
	}
	for (const [c, m] of modern) if ([...c, ...m.forms.join('')].length !== 1 + m.forms.length) throw new Error(`jp-variants.tsv: ${c}`);
	const own = rowsOf(rows, 's2jp');
	return {
		common,
		joyo,
		modern,
		kept: new Set(own.filter(r => r.layer === 'char' && r.action === 'keep').flatMap(r => r.result.map(x => r.source + x))),
		names: rowsOf(rows, 'jp2jp').filter(r => r.layer === 'word' && [...r.result[0]!].some(c => modern.has(c))).map(r => r.result[0]!),
		words: new Map(own.filter(r => r.layer === 'word' && (r.action === 'map' || r.action === 'keep') && r.result[0] !== r.source).map(r => [r.source, r.result[0]!])),
	};
}

// Writes `form` for character i, in every form offered over it (`swap` tells how), the forms before kept
// after them; where nothing is offered, `offer` is.
function rewrite(places: readonly CellPlace[], i: number, swap: (c: string) => string, offer: CellPlace, ask: boolean): CellPlace[] {
	if (!places.some(q => q.start <= i && i < q.end)) return [...places, offer].sort((a, b) => a.start - b.start);
	return places.map(q => (q.start <= i && i < q.end ? { ...q, forms: unique([...q.forms.map(f => [...f].map((c, k) => (k === i - q.start ? swap(c) : c)).join('')), ...q.forms]), asked: q.asked || ask } : q));
}

// Text from Simplified: where the source character is one Japanese uses in common writing and the route
// writes one general writing does not use (覈 for 核, 佈 for 布, 迴 for 回, and 註 for 注, only in the
// table for names), the source character is written, the route's folded. A word our rows decide stays
// (沉淀 沈殿, 奏折 奏摺).
export function asCommon({ common, joyo, kept, words }: JapaneseForms, word: string, cell: Cell): Cell {
	const src = [...word];
	const out = [...cell.out];
	const decided = new Set<number>();
	// Only what the word itself writes: 核计划 writes 核, so 覈 in 审核计划 is not from it.
	for (let i = 0; i < src.length; i++) for (let j = i + 2; j <= src.length; j++) [...(words.get(src.slice(i, j).join('')) ?? '')].forEach((c, k) => {
		if (out[i + k] === c) decided.add(i + k);
	});
	let places = cell.places;
	src.forEach((c, i) => {
		const o = out[i]!;
		if (o === c || !common.has(c) || joyo.has(o) || !isHan(o) || kept.has(c + o) || decided.has(i)) return;
		out[i] = c;
		places = rewrite(places, i, y => (y === o ? c : y), { start: i, end: i + 1, forms: [c, o], asked: false, gloss: '' }, false);
	});
	return { out: out.join(''), places };
}

// Whatever the source, the common form (曬 晒, 綫 線), so that converting the text again changes nothing. A name
// stays as it is written.
export function asModern({ modern, names }: JapaneseForms, cell: Cell): Cell {
	const out = [...cell.out];
	const named = new Set(names.flatMap(name => out.flatMap((_, i) => (cell.out.startsWith(name, i) ? [...name].map((_, k) => i + k) : []))));
	let places = cell.places;
	[...cell.out].forEach((c, i) => {
		const m = modern.get(c);
		if (!m || named.has(i)) return;
		out[i] = m.forms[0]!;
		places = rewrite(places, i, y => modern.get(y)?.forms[0] ?? y, { start: i, end: i + 1, forms: [...m.forms, c], asked: m.asked, gloss: m.gloss }, m.asked);
	});
	return { out: out.join(''), places };
}
