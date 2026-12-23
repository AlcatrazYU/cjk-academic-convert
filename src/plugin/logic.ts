// The plugin's decisions that need no Obsidian: which ranges to convert, what a confirmation row
// shows, what the user's choices write and how many characters change. Kept apart from the
// interface so that tests run them in Node.

import { chosenText } from '../core/convert.ts';
import type { Piece, Target } from '../core/convert.ts';
import type { Script } from '../core/detect.ts';
import type { DoubtRow, Place } from '../core/place.ts';
import { isHan } from '../core/han.ts';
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
