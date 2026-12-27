// The plugin's decisions that need no Obsidian: which ranges to convert, what is looked over after it, what a
// row of the window shows, what the user's choices write and how many characters change. Kept apart from the
// interface so that tests run them in Node.

import { aliasAt, aliasOf, chosenText, writtenText } from '../core/convert.ts';
import type { Piece, Target } from '../core/convert.ts';
import type { Script } from '../core/detect.ts';
import type { Meaning } from '../core/meanings.ts';
import { groupPlaces, unique } from '../core/place.ts';
import type { Place } from '../core/place.ts';
import type { Doubt } from '../core/review.ts';
import { isHan } from '../core/han.ts';
import { EXTRAS } from '../core/own.ts';
import type { Extra, OwnWord } from '../core/own.ts';
import type { Range } from '../core/segment.ts';
import { STANDARDS } from '../core/tables.ts';
import type { Standard } from '../core/tables.ts';
import type { UiStrings } from './i18n.ts';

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

// A row of the window: a text of the note that may be written otherwise, at its places. Each place keeps its
// own choice (decision 68).
export interface Question {
	places: Place[];
	// The forms of all the places, the first place's written form first.
	choices: string[];
	// What the places were written for.
	targets: Target[];
	// The converter could not settle it (decision 59); the others are only wrong now and then.
	undecided: boolean;
}

// A place to look over in text already written.
export interface Listed extends Doubt {
	undecided: boolean;
	target: Target;
}

// The rows of the window: first what the converter could not settle, in the order of the note, then the words
// most often written wrong (core/review.ts). The same text settled at one place and not at another is a row in each.
export function rowsOf(pieces: readonly Piece[]): Question[] {
	const places = pieces.flatMap(p => p.places).filter(p => !p.folded) as Array<Place & Partial<Listed>>;
	const rate = (places: ReadonlyArray<Partial<Doubt>>): number => Math.max(...places.map(p => p.rate ?? 0));
	const rows = (undecided: boolean): Question[] => groupPlaces(places.filter(p => !!p.undecided === undecided)).map(r => ({
		places: r.places,
		choices: r.choices,
		targets: unique((r.places as Array<Partial<Listed>>).flatMap(p => p.target ?? [])),
		undecided,
	}));
	return [...rows(true), ...rows(false).sort((a, b) => rate(b.places) - rate(a.places))];
}

// A conversion as it was written: where a position of the note went, and the ranges converted, as they are now.
export interface Written {
	pieces: readonly Piece[];
	moved: (position: number) => number;
	ranges: readonly Range[];
}

// What stands in the note for a piece: its characters, or the alias a wikilink was given.
export const standing = (piece: Piece): string => (piece.wikilink && piece.output !== piece.source ? aliasOf(piece.output) : piece.output);

// Where that stands now, its characters, and which of them a character of the piece is.
function now({ moved }: Written, piece: Piece): { from: number; to: number; chars: string[]; index: (n: number) => number } {
	const text = standing(piece);
	const from = moved(piece.from) + writtenText(piece).length - text.length;
	const at = offsets([...piece.output]);
	return { from, to: from + text.length, chars: [...text], index: text === piece.output ? n => n : n => [...text.slice(0, aliasAt(piece.output, at[n]))].length };
}

// Where each character begins, and where the last one ends: a piece can be a whole long note, with a word a line.
export function offsets(chars: readonly string[]): number[] {
	const out = [0];
	for (const c of chars) out.push(out.at(-1)! + c.length);
	return out;
}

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

// What a conversion leaves to look over, where it stands in the note as written: the places the converter could not
// settle; the words that `looked` holds (core/review.ts), read from the stretches written from Simplified text; and
// the places where the converter knew another form, which those words do not cover, but for what is `settled`
// (core/convert.ts). A place in both has the forms of both.
export function toLookOver(looked: readonly Piece[], written: Written, settled: (place: Place, piece: Piece) => boolean): Piece[] {
	const undecided: Range[] = [];
	const others = new Map<string, readonly string[]>();
	const spans = (piece: Piece): number[] => offsets([...piece.source]).map(n => piece.from + n);
	const words = looked.flatMap(piece => {
		const at = spans(piece);
		return piece.places.map(p => ({ from: at[p.start], to: at[p.end] }));
	}).sort((x, y) => x.from - y.from);
	const covered = (from: number, to: number): boolean => {
		let low = 0;
		let high = words.length;
		while (low < high) {
			const mid = (low + high) >> 1;
			if (words[mid].to > from) high = mid;
			else low = mid + 1;
		}
		return !!words[low] && words[low].from < to;
	};
	const known = written.pieces.flatMap(piece => {
		const { from, to, chars, index } = now(written, piece);
		const at = offsets(chars);
		// How often a single character of Simplified text is wrong is measured: those words are enough.
		const listed = (p: Place): boolean => piece.converts && p.kind !== 'rare' && (p.shown || (piece.script === 's' ? p.end - p.start > 1 : !settled(p, piece)));
		const places = piece.places.filter(p => !p.folded || listed(p)).flatMap((p): Array<Omit<Listed, 'target'>> => {
			const [first, last] = [index(p.start), index(p.end)];
			const form = chars.slice(first, last).join('');
			const start = from + at[first];
			const end = from + at[last];
			const choices = [...new Set([form, ...p.choices])];
			if (!p.folded) undecided.push({ from: start, to: end });
			else if (covered(start, end)) {
				others.set(`${start} ${end}`, choices);
				return [];
			}
			return [{ ...p, start: first, end: last, source: form, choices, folded: false, rate: 0, undecided: !p.folded }];
		});
		return places.length ? [{ ...piece, from, to, source: chars.join(''), places, wikilink: piece.output === piece.source ? piece.wikilink : null }] : [];
	});
	const rest = looked.map(piece => {
		const at = spans(piece);
		return { ...piece, places: piece.places.filter(p => !undecided.some(r => at[p.start] < r.to && r.from < at[p.end])).map(p => ({ ...p, choices: [...new Set([...p.choices, ...others.get(`${at[p.start]} ${at[p.end]}`) ?? []])] })) };
	});
	return [...known, ...rest].filter(piece => piece.places.length).sort((x, y) => x.from - y.from);
}

// What to say of each choice of a row. A row can hold places written for two targets, by two conversions: what is
// official for the one may not be for the other, and then they only mean the same.
export function meaningsOf({ places, choices, targets }: Question, of: (target: Target, forms: readonly string[], crossed: boolean) => Map<string, Meaning[]>): Map<string, Meaning[]> {
	const crossed = places.some(p => (p as Partial<Doubt>).crossed);
	const [first, ...others] = targets.map(target => of(target, choices, crossed));
	return new Map([...first ?? []].map(([choice, list]) => {
		const agree = others.every(o => o.get(choice)?.[0]?.kind === list[0]?.kind);
		return [choice, agree || !list.some(m => ['official', 'dictionary', 'common'].includes(m.kind)) ? list : [{ kind: 'same' }]];
	}));
}

// Whether what is said of a row's choices tells them apart, not only that they mean the same.
export const tellsApart = (meanings: ReadonlyMap<string, readonly Meaning[]>): boolean => [...meanings.values()].some(list => list.some(m => 'char' in m));

// That in the interface's words. A form of several characters says which of them it speaks of.
export function labelOf(ui: UiStrings['meaning'], choice: string, meanings: readonly Meaning[]): string {
	const alone = [...shownForm(choice)].length === 1;
	return meanings.map(m => {
		const text = m.kind === 'words' ? ui.words(m.words) : m.kind === 'usual' ? ui.usual(m.usual) : ui[m.kind];
		return alone || !('char' in m) ? text : ui.of(m.char, text);
	}).join(ui.and);
}

// The Han characters of a choice, as the window shows it: formatting marks a place crosses stay in
// the note, untouched, and are not shown.
export const shownForm = (choice: string): string => [...choice].filter(isHan).join('');

// How much of a line is read beside a piece.
const BESIDE = 200;

// What stands on the same line of the note before and after a piece, as it reads: a piece ends where bold text or a
// link begins, and the sentence goes on.
export function besideOf(note: string, piece: { from: number; to: number }): { before: string; after: string } {
	const read = (text: string): string => text
		.replace(/!?\[\[(?:[^\]|\n]*\|)?([^\]\n]*)\]\]/g, '$1')
		.replace(/!?\[([^[\]\n]*)\]\([^()\n]*\)/g, '$1')
		.replace(/\*+|~~|==|`+/g, '');
	const before = note.slice(Math.max(0, piece.from - BESIDE), piece.from);
	const after = note.slice(piece.to, piece.to + BESIDE);
	return {
		before: read(before.slice(before.lastIndexOf('\n') + 1).replace(/!?\[(?:\[(?:[^\]|]*\|)?)?$/, '')),
		after: read(after.split('\n', 1)[0].replace(/^(?:\]\([^()]*\)|\]\])/, '')),
	};
}

// What stands around a place in its piece's text, given as code points: a few characters each side,
// on one line. A mark that ends the place (a comma that leaves 后 open) is not shown in it, so it
// comes first in what follows.
export function contextOf(out: readonly string[], place: Place, width = 10, beside = { before: '', after: '' }): { before: string; after: string; cutBefore: boolean; cutAfter: boolean } {
	const line = (s: string[]): string => s.join('').replace(/\s*\n\s*/g, ' ');
	let end = place.end;
	while (end > place.start + 1 && !isHan(out[end - 1])) end--;
	const before = [...beside.before, ...out.slice(0, place.start)];
	const after = [...out.slice(end), ...beside.after];
	const to = place.end - end + width;
	return { before: line(before.slice(-width)), after: line(after.slice(0, to)), cutBefore: before.length > width, cutAfter: after.length > to };
}

// The user's choices as the core takes them: by piece, by place index.
export function choicesByPiece(chosen: ReadonlyMap<Place, string>, index: ReadonlyMap<Place, { piece: Piece; index: number }>): Map<Piece, Map<number, string>> {
	const out = new Map<Piece, Map<number, string>>();
	for (const [place, choice] of chosen) {
		const at = index.get(place);
		if (!at) continue;
		let m = out.get(at.piece);
		if (!m) out.set(at.piece, (m = new Map<number, string>()));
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
export function extensionForms(pieces: readonly Piece[]): string[] {
	const forms = new Set<string>();
	for (const p of pieces) {
		const source = [...p.source];
		[...p.output].forEach((c, i) => {
			if (isHan(c) && c.length > 1 && source[i].length === 1) forms.add(c);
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

// The conversions, in the order of the menus: all are commands, and the user says which the menus show, at
// first those most people need (decision 101).
export type Command = 's' | 't' | 'jp' | 'old' | 'kr';
export const CONVERSIONS: readonly Command[] = ['s', 't', 'jp', 'old', 'kr'];
const SHOWN: readonly Command[] = ['s', 't', 'jp'];

/** Which of them the menus show, from the settings as saved, whatever was saved. */
export function menuOf(data: unknown): Record<Command, boolean> {
	const saved = (data ?? {}) as Partial<Record<Command, unknown>>;
	const shown = (key: Command): boolean => (typeof saved[key] === 'boolean' ? saved[key] : SHOWN.includes(key));
	return { s: shown('s'), t: shown('t'), jp: shown('jp'), old: shown('old'), kr: shown('kr') };
}

export const isStandard = (value: unknown): value is Standard => typeof value === 'string' && (STANDARDS as readonly string[]).includes(value);

// The user's words as saved, whatever was saved: three strings each, and what else the user gave.
export function ownWordsOf(saved: unknown): OwnWord[] {
	if (!Array.isArray(saved)) return [];
	return saved.flatMap((word: unknown) => {
		const forms = SCRIPTS.map(form => (word as Partial<Record<Script, unknown>> | null)?.[form]).map(f => (typeof f === 'string' ? f.trim() : ''));
		if (!forms.some(Boolean)) return [];
		const { ask, standard, ...rest } = word as { ask?: unknown; standard?: unknown } & Partial<Record<Extra, unknown>>;
		const extras = EXTRAS.flatMap(key => (typeof rest[key] === 'string' && rest[key].trim() ? [[key, rest[key].trim()] as const] : []));
		return [{ s: forms[0], t: forms[1], j: forms[2], ...Object.fromEntries(extras), ...(isStandard(standard) ? { standard } : {}), ...(typeof ask === 'boolean' ? { ask } : {}) }];
	});
}

// A word after one of its forms was typed: another form follows it where the user has not typed that one
// and it was empty or what the plugin writes for the form as it was.
export function followed(word: OwnWord, form: Script, old: OwnWord, now: OwnWord, typed: ReadonlySet<Script>): OwnWord {
	const next = { ...word, [form]: now[form] };
	for (const other of SCRIPTS) if (other !== form && !typed.has(other) && (!word[other] || word[other] === old[other])) next[other] = now[other];
	return next;
}
