// Reading a stretch by the tables: what every character is written as, and the places that could be
// written otherwise. This is the one place where two readings of the same characters meet: the longest
// word from the left is written, and another word that claims its last characters is a place (decision 36).

import type { Cues } from './cues.ts';
import type { Vocabulary } from './cut.ts';
import type { Evidence } from './evidence.ts';
import { isHan } from './han.ts';
import { InvariantError, mergePlaces, unique } from './place.ts';
import type { Place, PlaceKind } from './place.ts';
import type { ZhuRule } from './rules/zhu.ts';
import type { Table, TableRow, Taken } from './table.ts';

// One column of the tables, with what a table cannot hold.
export interface Column {
	id: string;
	target: string;
	// Japanese text is read as Traditional by its own table, then by the Traditional one.
	tables: readonly [Table, Table?];
	// Ordinary words, where the text can be cut by them: Simplified.
	vocabulary: Vocabulary | null;
	// Traditional text: which words for a stray Simplified character give way to the words around it.
	strays: ((chars: readonly string[]) => (start: number, end: number, row: TableRow) => boolean) | null;
	pinned: ReadonlySet<string>;
	// What settles a character no word settles, and the words that are never asked about.
	evidence: Evidence;
	certain: ReadonlySet<string>;
	zhu: ZhuRule | null;
	cues: Cues;
	rare: ReadonlyMap<string, readonly string[]>;
	// Characters both regions decide (decision 45): two words of the standard's list do not contend for them.
	agreed: ReadonlySet<string>;
}

const astral = (s: string): boolean => /[\u{10000}-\u{10FFFF}]/u.test(s);
const COMPATIBILITY = /[\u{F900}-\u{FAFF}\u{2F800}-\u{2FA1F}]/u;
// A clash of words is looked for this far.
const REACH = 8;

// Why a character is written as it is: the text has it so and nothing changed it; the tables; what
// stands beside it, a surname among that; the table of another script, for a character the target's text
// cannot have, or for one its table lacks; the user's own words.
export type Basis = 'source' | 'table' | 'beside' | 'surname' | 'foreign' | 'common' | 'own';

// Text as it is written so far, by code point.
export interface Written {
	src: readonly string[];
	out: string[];
	basis: Basis[];
	places: Place[];
	// The words the tables took.
	words: ReadonlyArray<{ start: number; end: number }>;
	// The words that gave way to an ordinary one across their edge, as they would have been written: 王后 in 王后来了.
	yielded: ReadonlyArray<{ start: number; end: number; form: string }>;
}

export function read(column: Column, source: string): Written {
	const { tables: [first, then], vocabulary, strays, pinned, evidence, certain, zhu, cues, rare, agreed } = column;
	const src = [...source];
	// A compatibility ideograph is read as its unified character, unless the table has it.
	const text = COMPATIBILITY.test(source) ? src.map(c => (COMPATIBILITY.test(c) && !first.get(c) ? c.normalize('NFC') : c)) : src;
	const finish = then ? (form: string): string => then.write(form) : (form: string): string => form;
	const written = (taken: readonly Taken[], from: readonly string[]): string[] => taken.flatMap(t => t.row?.out ?? from.slice(t.start, t.end));

	const givesWay = vocabulary?.yielding(text, first);
	const gave: Array<{ start: number; end: number; form: string }> = [];
	const taken = first.take(text, givesWay ? (start, end, row) => {
		const gives = givesWay(start, end, row);
		if (gives) gave.push({ start, end, form: finish(row.out.join('')) });
		return gives;
	} : strays?.(text));
	const yielded = gave.filter(g => !taken.some(t => t.start <= g.start && g.end <= t.end));
	const one = written(taken, text);
	const second = then?.take(one);
	const out = second ? written(second, one) : [...one];
	if (out.length !== src.length) throw new InvariantError(`${column.id}: ${src.length} code points in, ${out.length} out`);

	const vernacular = cues.pattern('vernacular').test(source);
	const basis: Basis[] = src.map(() => 'table');
	const beside = (i: number, form: string): void => {
		if (out[i] === form) return;
		out[i] = form;
		basis[i] = 'beside';
	};
	if (pinned.size) src.forEach((c, i) => {
		if (pinned.has(c)) out[i] = c;
	});
	const unlisted: Array<{ at: number; was: string }> = [];
	if (zhu) {
		const at: number[] = [];
		let offset = 0;
		for (const c of src) {
			at.push(offset);
			offset += c.length;
		}
		at.push(offset);
		const spans = taken.map(t => ({ from: at[t.start], to: at[t.end] }));
		src.forEach((c, i) => {
			if (c !== zhu.zhu) return;
			const { form, list } = zhu.at(source, at[i], out[i], spans, vernacular);
			if (list) unlisted.push({ at: i, was: form === zhu.zhu ? zhu.zhe : zhu.zhu });
			beside(i, form);
		});
	}
	// What no word settles, what stands beside it does: a character alone, a word written two ways, a place
	// a word leaves open.
	const settled = new Set<number>();
	const rewritten: Array<{ start: number; end: number; was: string }> = [];
	const settle = (start: number, end: number): void => {
		const verdict = evidence.at(text, start, end, vernacular);
		if (!verdict) return;
		if (verdict.sure) for (let i = start; i < end; i++) settled.add(i);
		const was = out.slice(start, end).join('');
		if (verdict.form === null || verdict.form === was) return;
		[...verdict.form].forEach((c, k) => beside(start + k, c));
		rewritten.push({ start, end, was });
	};
	for (const t of taken) {
		settle(t.start, t.end);
		for (const p of t.row?.places ?? []) if (p.asked && p.end - p.start < t.end - t.start) settle(t.start + p.start, t.start + p.end);
	}

	const places: Place[] = [];
	const pin = (start: number, form: string): string => (pinned.size ? [...form].map((c, i) => (pinned.has(src[start + i]) ? src[start + i] : c)).join('') : form);
	// Whether every character the choices write differently is settled.
	const told = (start: number, choices: readonly string[]): boolean => {
		const [first, ...others] = choices.map(f => [...f]);
		return first.every((c, k) => others.every(f => f[k] === c) || settled.has(start + k));
	};
	const add = (start: number, end: number, forms: readonly string[], kind: PlaceKind, folded: boolean, gloss: string): void => {
		const choices = unique([out.slice(start, end).join(''), ...forms.map(f => pin(start, f))]).filter(f => [...f].length === end - start);
		if (choices.length < 2) return;
		const word = src.slice(start, end).join('');
		places.push({ start, end, source: word, choices, kind, folded: folded || certain.has(word) || told(start, choices), gloss });
	};
	for (const t of taken) for (const p of t.row?.places ?? []) add(t.start + p.start, t.start + p.end, p.forms, 'multiple', !p.asked, p.gloss);
	// What the tables would write is offered wherever the evidence writes something else.
	for (const { start, end, was } of rewritten) add(start, end, [was], 'multiple', true, '');
	for (const { at, was } of unlisted) if (!places.some(p => p.start <= at && at < p.end)) add(at, at + 1, [was], 'multiple', true, '');
	// A form the second table offers inside a word of the first stands for the whole word.
	let k = 0;
	for (const t of second ?? []) for (const p of t.row?.places ?? []) {
		const [from, to] = [t.start + p.start, t.start + p.end];
		while (taken[k].end <= from) k++;
		let m = k;
		while (taken[m].end < to) m++;
		const start = taken[k].start;
		const end = taken[m].end;
		add(start, end, p.forms.map(f => one.slice(start, from).join('') + f + one.slice(to, end).join('')), 'multiple', !p.asked, p.gloss);
	}

	for (const t of taken) {
		if (t.end - t.start < 2 || !t.row?.claims) continue;
		for (let i = t.start + 1; i < t.end; i++) {
			let other: { end: number; row: TableRow; out: readonly string[] } | null = null;
			for (const { end, row } of first.at(text, i)) if (end > t.end && end - i <= REACH && row.claims) other = { end, row, out: row.out };
			// A word that reaches further only by kana (Japanese 余は after 残余) claims no other word.
			if (!other || !src.slice(t.end, other.end).some(isHan)) continue;
			const shared = other.out.slice(0, t.end - i).join('');
			const own = t.row.out.slice(i - t.start);
			if (own.every((c, k) => c === other.out[k] || agreed.has(src[i + k]))) continue;
			// Asked about only where the first word may well be the wrong one (decision 59): what it leaves
			// before the character is a word of its own (不|复制, 这|只发生; stands-alone in src/data/cues.tsv),
			// or the character begins many words (只 干 发, and 云 in 老子云|彩: said, or a cloud; begins-words).
			// 标签|名 is not 标|签名: written without asking.
			const before = text.slice(t.start, i).join('');
			const claimed = text.slice(i, t.end).join('');
			const doubtful = !givesWay?.(i, other.end, other.row) && (cues.set('stands-alone').has(before) || cues.set('begins-words').has(claimed));
			add(t.start, t.end, [finish(first.write(before) + shared)], 'overlap', !doubtful, doubtful ? (first.get(claimed)?.gloss ?? '') : '');
			break;
		}
	}

	// Rare characters whose Simplified form is in an extension block: left as they are (decision 22), or
	// converted (decision 38). Each has one standard form, so neither is asked about (decision 59).
	if (rare.size) src.forEach((c, i) => {
		const forms = rare.get(c);
		if (forms && out[i] === c) add(i, i + 1, forms, 'rare', true, '');
		else if (astral(out[i]) && !astral(c)) add(i, i + 1, [c], 'rare', true, '');
	});
	const covered = (p: Place): boolean => agreed.has(p.source) && places.some(q => q.start <= p.start && p.end <= q.end && q.end - q.start > 1);
	return { src, out, basis, places: mergePlaces(agreed.size ? places.filter(p => !covered(p)) : places), words: taken.filter(t => t.end - t.start > 1), yielded };
}
