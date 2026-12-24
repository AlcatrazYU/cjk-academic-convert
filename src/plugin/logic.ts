// The plugin's decisions that need no Obsidian: which ranges to convert, what a confirmation row
// shows, what the user's choices write and how many characters change. Kept apart from the
// interface so that tests run them in Node.

import { chosenText, writtenText } from '../core/convert.ts';
import type { Piece, Target } from '../core/convert.ts';
import type { Script } from '../core/detect.ts';
import { groupPlaces } from '../core/place.ts';
import type { DoubtRow, Place } from '../core/place.ts';
import type { Doubt } from '../core/review.ts';
import { isHan } from '../core/han.ts';
import type { OwnWord } from '../core/own.ts';
import type { Range } from '../core/segment.ts';

export type { Script, Target };

// The editor's selections as ranges to convert: empty ones dropped, in order, overlaps joined.
export function selectionRanges(selections: readonly Range[]): Range[] {
	const sorted = selections.map(r => ({ from: Math.min(r.from, r.to), to: Math.max(r.from, r.to) })).filter(r => r.to > r.from).sort((a, b) => a.from - b.from);
	const out: Range[] = [];
	for (const r of sorted) {
		const last = out.at(-1);
		if (last && r.from < last.to) last.to = Math.max(last.to, r.to);
		else out.push(r);
	}
	return out;
}

// Where each place is: its piece and its index in the piece's places.
export function placeIndex(pieces: readonly Piece[]): Map<Place, { piece: Piece; index: number }> {
	const map = new Map<Place, { piece: Piece; index: number }>();
	for (const piece of pieces) piece.places.forEach((place, index) => map.set(place, { piece, index }));
	return map;
}

// One thing the confirmation window asks about: a text of the note the converter cannot settle, at
// the places where it cannot. Each place keeps its own choice (decision 68).
export interface Question {
	places: Place[];
	// The forms of all the places, the first place's written form first.
	choices: string[];
	gloss: string;
}

// The questions of a conversion (decision 59: only real doubt). Where the same text is settled by
// what stands beside it, that place is not part of the question: an answer does not change it.
export function questionsOf(rows: readonly DoubtRow[]): Question[] {
	return rows.filter(r => !r.folded).map(r => {
		const places = r.places.filter(p => !p.folded);
		return { places, choices: [...new Set(places.flatMap(p => p.choices))], gloss: r.gloss };
	});
}

// The rows of the list to look over (core/review.ts): the words most often written wrong first.
export function doubtsOf(pieces: readonly Piece[]): Question[] {
	const rate = (places: readonly Place[]): number => Math.max(...places.map(p => (p as Partial<Doubt>).rate ?? 0));
	return questionsOf(groupPlaces(pieces.flatMap(p => p.places))).sort((a, b) => rate(b.places) - rate(a.places));
}

// A conversion as it was written: the user's choices, where a position of the note went, and the ranges
// converted, as they are now.
export interface Written {
	pieces: readonly Piece[];
	choices: ReadonlyMap<Piece, ReadonlyMap<number, string>>;
	moved: (position: number) => number;
	ranges: readonly Range[];
}

// Where a piece stands now, and its characters: of a wikilink given an alias, the alias.
function now({ choices, moved }: Written, piece: Piece): { from: number; to: number; chars: string[] } {
	const text = chosenText(piece, choices.get(piece));
	const from = moved(piece.from) + writtenText(piece, choices.get(piece)).length - text.length;
	return { from, to: from + text.length, chars: [...text] };
}

const length = (chars: readonly string[], end: number): number => chars.slice(0, end).join('').length;

// The stretches written from Simplified text, whose words are looked over by how often they are written wrong
// (core/review.ts). The marks and links between two pieces belong to a stretch; what was not converted, text of
// another script and what was not selected end it.
export function fromSimplified(written: Written): Range[] {
	const out: Range[] = [];
	for (const range of written.ranges) {
		let open: Range | null = null;
		for (const piece of written.pieces) {
			const { from, to } = now(written, piece);
			if (from < range.from || to > range.to) continue;
			if (piece.script !== 's' || !piece.converts) open = null;
			else if (open) open.to = to;
			else out.push((open = { from, to }));
		}
	}
	return out;
}

// Text of another script has its author's own characters: only the places where the converter knew another form
// and did not ask are looked over.
export function untold(written: Written): Piece[] {
	return written.pieces.filter(p => p.converts && p.script !== 's').flatMap(piece => {
		const { from, to, chars } = now(written, piece);
		const places = piece.places.filter(p => p.folded && p.kind !== 'rare').map(p => {
			const form = chars.slice(p.start, p.end).join('');
			return { ...p, source: form, choices: [...new Set([form, ...p.choices])], folded: false };
		});
		const text = chars.join('');
		return places.length ? [{ ...piece, from, to, source: text, output: text, places, wikilink: text === piece.source ? piece.wikilink : null }] : [];
	});
}

// What the user was asked about is settled: the pieces without those places.
export function unsettled(pieces: readonly Piece[], written: Written): Piece[] {
	const settled = written.pieces.flatMap(piece => {
		const asked = piece.places.filter(p => !p.folded);
		if (!asked.length) return [];
		const { from, chars } = now(written, piece);
		return asked.map(p => ({ from: from + length(chars, p.start), to: from + length(chars, p.end) }));
	});
	if (!settled.length) return [...pieces];
	return pieces.map(piece => {
		const chars = [...piece.source];
		return { ...piece, places: piece.places.filter(p => !settled.some(r => piece.from + length(chars, p.start) < r.to && r.from < piece.from + length(chars, p.end))) };
	});
}

// The meanings a row's gloss gives, by character ("颱：台风；臺：平台、讲台") or by word ("髮卡：头发饰物").
export function glossMeanings(gloss: string): Map<string, string> {
	const map = new Map<string, string>();
	for (const part of gloss.split('；')) {
		const at = part.indexOf('：');
		if (at <= 0) continue;
		const form = part.slice(0, at).trim();
		const meaning = part.slice(at + 1).trim();
		if (form && meaning && !map.has(form)) map.set(form, meaning);
	}
	return map;
}

// The meaning of one choice: the word's own, else its glossed characters where it differs from the
// other choices.
export function meaningOf(choice: string, choices: readonly string[], meanings: ReadonlyMap<string, string>): string {
	const whole = meanings.get(shownForm(choice));
	if (whole) return whole;
	const cps = [...choice];
	const found: string[] = [];
	cps.forEach((c, i) => {
		if (!choices.some(o => [...o][i] !== c)) return;
		const m = meanings.get(c);
		if (m && !found.includes(m)) found.push(m);
	});
	return found.join('；');
}

// The Han characters of a choice, as the window shows it: formatting marks a place crosses stay in
// the note, untouched, and are not shown.
export const shownForm = (choice: string): string => [...choice].filter(isHan).join('');

// What stands around a place in its piece's text, given as code points: a few characters each side,
// on one line. A mark that ends the place (a comma that leaves 后 open) is not shown in it, so it
// comes first in what follows.
export function contextOf(out: readonly string[], place: Place, width = 10): { before: string; after: string; cutBefore: boolean; cutAfter: boolean } {
	const line = (s: string[]): string => s.join('').replace(/\s*\n\s*/g, ' ');
	const from = Math.max(0, place.start - width);
	const to = Math.min(out.length, place.end + width);
	let end = place.end;
	while (end > place.start + 1 && !isHan(out[end - 1]!)) end--;
	return { before: line(out.slice(from, place.start)), after: line(out.slice(end, to)), cutBefore: from > 0, cutAfter: to < out.length };
}

// The user's choices as the core takes them: by piece, by place index.
export function choicesByPiece(chosen: ReadonlyMap<Place, string>, index: ReadonlyMap<Place, { piece: Piece; index: number }>): Map<Piece, Map<number, string>> {
	const out = new Map<Piece, Map<number, string>>();
	for (const [place, choice] of chosen) {
		const at = index.get(place);
		if (!at) continue;
		let m = out.get(at.piece);
		if (!m) out.set(at.piece, (m = new Map()));
		m.set(at.index, choice);
	}
	return out;
}

// Han characters the written text changes.
export function changedCount(pieces: readonly Piece[], choices: ReadonlyMap<Piece, ReadonlyMap<number, string>> = new Map()): number {
	let n = 0;
	for (const p of pieces) {
		const out = [...chosenText(p, choices.get(p))];
		[...p.source].forEach((c, i) => {
			if (isHan(c) && c !== out[i]) n++;
		});
	}
	return n;
}

// The characters written in an extension block's form where the note had none: standard Simplified
// forms of rare characters, which some fonts cannot show (decisions 38, 59). Each once, in order.
export function extensionForms(pieces: readonly Piece[], choices: ReadonlyMap<Piece, ReadonlyMap<number, string>> = new Map()): string[] {
	const forms = new Set<string>();
	for (const p of pieces) {
		const source = [...p.source];
		[...chosenText(p, choices.get(p))].forEach((c, i) => {
			if (isHan(c) && c.length > 1 && source[i]!.length === 1) forms.add(c);
		});
	}
	return [...forms];
}

const SCRIPT_ORDER: readonly Script[] = ['s', 't', 'j'];

// The scripts converted from, in a fixed order: pieces of another script, or that rules changed.
export function sourceScripts(pieces: readonly Piece[]): Script[] {
	const seen = new Set<Script>();
	for (const p of pieces) if ([...p.source].some(isHan) && (p.converts || p.output !== p.source)) seen.add(p.script);
	return SCRIPT_ORDER.filter(s => seen.has(s));
}

const SCRIPTS = SCRIPT_ORDER;

// The user's words as saved, whatever was saved: three strings each, without the empty ones.
export function ownWordsOf(saved: unknown): OwnWord[] {
	if (!Array.isArray(saved)) return [];
	return saved.flatMap((word: unknown) => {
		const forms = SCRIPTS.map(form => (word as Partial<Record<Script, unknown>> | null)?.[form]).map(f => (typeof f === 'string' ? f.trim() : ''));
		const ask = (word as { ask?: unknown } | null)?.ask;
		return forms.some(Boolean) ? [{ s: forms[0]!, t: forms[1]!, j: forms[2]!, ...(typeof ask === 'boolean' ? { ask } : {}) }] : [];
	});
}

// A word after one of its forms was typed: another form follows it where the user has not typed that one
// and it was empty or what the plugin writes for the form as it was.
export function followed(word: OwnWord, form: Script, old: OwnWord, now: OwnWord, typed: ReadonlySet<Script>): OwnWord {
	const next = { ...word, [form]: now[form] };
	for (const other of SCRIPTS) if (other !== form && !typed.has(other) && (!word[other] || word[other] === old[other])) next[other] = now[other];
	return next;
}
