// Converting the selected text of a note: script detection, the tables for each stretch, the rules a
// table cannot hold, and the report of what was and was not converted (方案第二稿 §3, steps 2 to 5).
// Nothing here writes: the result says what to replace, and the editor layer writes it in one
// transaction after the user has confirmed.

import { detectScripts, overallScript, scriptEvidence, writesZhu } from './detect.ts';
import type { DetectUnit, Script, ScriptSets } from './detect.ts';
import { isHan } from './han.ts';
import { convertJoined } from './joined.ts';
import { ownFormOf, OwnWords, ownWordFrom } from './own.ts';
import type { OwnWord } from './own.ts';
import { groupPlaces, InvariantError } from './place.ts';
import type { DoubtRow, Place } from './place.ts';
import { read } from './read.ts';
import type { Basis, Written } from './read.ts';
import { mixed } from './rules/mixed.ts';
import { surnames } from './rules/surname.ts';
import { tally } from './segment.ts';
import type { Segmentation, Tally } from './segment.ts';
import { lazy } from './tables.ts';
import type { Tables, Target } from './tables.ts';

export type { Target } from './tables.ts';

// Where nothing in the text tells the script, assume the one the user is converting from.
const FALLBACK: Record<Target, Script> = { s: 't', gov: 's', tw: 's', hk: 's', jp: 's' };

export interface Piece {
	// UTF-16 span of the note.
	from: number;
	to: number;
	source: string;
	// The text written with every place at its first choice.
	output: string;
	script: Script;
	// Whether the text is in another script than the target's.
	converts: boolean;
	// Places within this piece, in code points of source and output.
	places: Place[];
	// Per code point of the output, what decided it.
	basis: Basis[];
	// A wikilink target without an alias: written as `target|output` (decision 23).
	wikilink: { inTable: boolean } | null;
}

export interface Report {
	// Han characters sent to the converter.
	sent: number;
	// Han characters the written text changes.
	changed: number;
	places: number;
	rows: number;
	foldedRows: number;
	// Han characters left as they are, by reason (structure, properties, unknown, wikilink part).
	kept: Tally['kept'];
	// Han characters in text already in the target script.
	unrouted: number;
	unknownNames: string[];
}

export interface Conversion {
	pieces: Piece[];
	rows: DoubtRow[];
	report: Report;
}

export class Converter {
	readonly tables: Tables;
	readonly unit: DetectUnit;
	private readonly evidenceSets: () => ScriptSets;
	private own: OwnWords | null = null;

	constructor(tables: Tables, unit: DetectUnit = 'clause') {
		this.tables = tables;
		this.unit = unit;
		this.evidenceSets = lazy(() => scriptEvidence(tables.scripts(), tables.cues()));
	}

	// The script of text no character decides: the target's usual source; but 著 where only Traditional
	// text writes it (坐著) is Traditional.
	private fallbackFor(target: Target, text: string): Script {
		return FALLBACK[target] !== 't' && writesZhu(this.evidenceSets(), this.tables.cues(), text) ? 't' : FALLBACK[target];
	}

	// The user's own words (decision 85), instead of those given before.
	useOwnWords(words: readonly OwnWord[]): void {
		this.own = words.length ? new OwnWords(this.tables, this.written, words) : null;
	}

	// Whether a word of the user's own had better be asked about at each place, for one of the targets.
	betterAsked(word: OwnWord, targets: readonly Target[]): boolean {
		const own = new OwnWords(this.tables, this.written, []);
		return targets.some(target => own.betterAsked(word, target));
	}

	// A word of the user's own from the one form given, and that form in its script's characters.
	ownWord(script: Script, text: string, standard: Target): OwnWord {
		const form = ownFormOf(this.written, script, text, standard);
		return ownWordFrom(this.written, script, form, standard);
	}

	// Text of one script as a target writes it.
	private readonly written = (target: Target, script: Script, source: string): Written => {
		const { tables } = this;
		const src = [...source];
		const column = src.some(isHan) ? tables.column(target, script) : null;
		const w: Written = column ? read(column, source) : { src, out: [...src], basis: src.map(() => 'source'), places: [], words: [] };
		if (column && script === 's') surnames(tables.target(target).surnames, column, w);
		mixed(tables, target, script, source, w);
		return w;
	};

	// Convert one stretch of plain text: pieces by script. `fallback` is the script assumed where
	// nothing in the stretch decides it.
	convertText(target: Target, text: string, offset = 0, fallback: Script = this.fallbackFor(target, text)): Piece[] {
		return detectScripts(this.evidenceSets(), text, fallback, this.unit).map(({ from, to, script }) => {
			const source = text.slice(from, to);
			const w = this.written(target, script, source);
			if (target !== 's' || script !== 's') this.own?.write(target, script, source, w);
			const output = w.out.join('');
			checkInvariant(source, output);
			return { from: offset + from, to: offset + to, source, output, script, converts: !(script === 's' && target === 's') && !(script === 'j' && target === 'jp'), places: w.places, basis: w.basis, wikilink: null };
		});
	}

	// What to look over in text written for a target, as it stands: nothing is converted, the pieces hold the
	// places and the forms they may have instead.
	review(target: Target, text: string, segmentation: Segmentation): Piece[] {
		const script: Script = target === 'jp' ? 'j' : 't';
		const list = this.tables.review(target);
		const column = this.tables.column(target, 's');
		if (!list || !column) return [];
		const gloss = (c: string): string => column.tables[0].get(c)?.places.map(p => p.gloss).find(Boolean) ?? '';
		const look = (source: string): Piece => {
			const chars = [...source];
			const simplified = this.written('s', script, source).out;
			const { words } = read(column, simplified.join(''));
			const form = this.own?.standard(target, chars) ?? chars;
			const own = this.own?.at(script, source, words) ?? new Set<number>();
			const places = list.places(form, simplified, words, gloss).filter(p => !own.has(p.start)).map(p => {
				const asWritten = (choice: string): string => [...choice].map((c, k) => (c === form[p.start + k] ? chars[p.start + k]! : c)).join('');
				return { ...p, source: asWritten(p.source), choices: p.choices.map(asWritten) };
			});
			return { from: 0, to: source.length, source, output: source, script, converts: false, places, basis: chars.map(() => 'source' as const), wikilink: null };
		};
		const links = segmentation.ranges.flatMap(range => range.segments).flatMap(s => (s.kind === 'wikilink' ? [{ ...look(text.slice(s.from, s.to)), from: s.from, to: s.to, wikilink: { inTable: s.inTable } }] : []));
		return [...segmentation.ranges.flatMap(range => convertJoined(text, range.segments, joined => [look(joined)])), ...links].sort((x, y) => x.from - y.from);
	}

	// The script most of a text is in, if its characters tell.
	scriptOf(text: string): Script | null {
		return overallScript(this.evidenceSets(), text);
	}

	// Convert the text segments of the selections, and the targets of wikilinks without an alias.
	convert(target: Target, text: string, segmentation: Segmentation): Conversion {
		const segments = segmentation.ranges.flatMap(r => r.segments).filter(s => s.kind !== 'keep');
		const all = segments.map(s => text.slice(s.from, s.to)).join('\n');
		const fallback = overallScript(this.evidenceSets(), all) ?? this.fallbackFor(target, segments.map(s => text.slice(s.from, s.to)).join(''));
		const pieces: Piece[] = [];
		for (const range of segmentation.ranges) {
			pieces.push(...convertJoined(text, range.segments, joined => this.convertText(target, joined, 0, fallback)));
			for (const seg of range.segments) {
				if (seg.kind !== 'wikilink') continue;
				const converted = this.convertText(target, text.slice(seg.from, seg.to), seg.from, fallback);
				// One piece for the whole target: the alias is the converted target.
				const output = converted.map(p => p.output).join('');
				const places: Place[] = [];
				let shift = 0;
				for (const p of converted) {
					for (const place of p.places) places.push({ ...place, start: place.start + shift, end: place.end + shift });
					shift += [...p.source].length;
				}
				pieces.push({
					from: seg.from,
					to: seg.to,
					source: text.slice(seg.from, seg.to),
					output,
					script: converted[0]?.script ?? fallback,
					converts: converted.some(p => p.converts),
					places,
					basis: converted.flatMap(p => p.basis),
					wikilink: { inTable: seg.inTable },
				});
			}
		}
		pieces.sort((x, y) => x.from - y.from);
		const rows = groupPlaces(pieces.flatMap(p => p.places));
		return { pieces, rows, report: report(text, segmentation, pieces, rows) };
	}
}

// Before anything is written: the output has as many code points as the source, and every code
// point that is not Han is unchanged (方案第二稿 §3, step 5).
export function checkInvariant(source: string, output: string): void {
	const a = [...source];
	const b = [...output];
	if (a.length !== b.length) throw new InvariantError(`${a.length} code points in, ${b.length} out`);
	a.forEach((c, i) => {
		if (c !== b[i] && !(isHan(c) && isHan(b[i]!))) throw new InvariantError(`non-Han character changed at ${i}`);
	});
}

function hanChanged(source: string, output: string): number {
	const b = [...output];
	return [...source].filter((c, i) => isHan(c) && c !== b[i]).length;
}

function report(text: string, segmentation: Segmentation, pieces: readonly Piece[], rows: readonly DoubtRow[]): Report {
	const t = tally(text, segmentation);
	let sent = 0;
	let unrouted = 0;
	let changed = 0;
	for (const p of pieces) {
		const han = [...p.source].filter(isHan).length;
		// Text of the target's own script counts as sent where some of it was changed.
		if (p.converts || p.output !== p.source) sent += han;
		else unrouted += han;
		changed += hanChanged(p.source, p.output);
	}
	return {
		sent,
		changed,
		places: pieces.reduce((n, p) => n + p.places.length, 0),
		rows: rows.length,
		foldedRows: rows.filter(r => r.folded).length,
		kept: t.kept,
		unrouted,
		unknownNames: segmentation.unknownNames,
	};
}

// A choice fits a place when it has a Han character wherever the place has one and the place's other
// characters (formatting marks) unchanged: what is written still lines up with the note.
function fits(place: Place, choice: string): boolean {
	const a = [...place.source];
	const b = [...choice];
	return a.length === b.length && a.every((c, i) => (isHan(c) ? isHan(b[i]!) : c === b[i]));
}

// What the user typed for a place in the confirmation window, instead of a choice: as many Han
// characters as the place has, put where the place has them; null when it does not fit.
export function typedChoice(place: Place, typed: string): string | null {
	const han = [...typed.trim()];
	const src = [...place.source];
	if (han.length !== src.filter(isHan).length || !han.every(isHan)) return null;
	let k = 0;
	return src.map(c => (isHan(c) ? han[k++]! : c)).join('');
}

// The piece's text with the user's choice for each place (by index into piece.places; a missing
// entry, or one that does not fit, keeps the first choice). A choice is one of the place's or one
// the user typed (typedChoice).
export function chosenText(piece: Piece, choices: ReadonlyMap<number, string> = new Map()): string {
	const out = [...piece.output];
	piece.places.forEach((place, i) => {
		const choice = choices.get(i);
		if (choice === undefined || !(place.choices.includes(choice) || fits(place, choice))) return;
		out.splice(place.start, place.end - place.start, ...[...choice]);
	});
	return out.join('');
}

// The text to write for a piece: chosenText, and a wikilink target given its alias (decision 23).
export function writtenText(piece: Piece, choices: ReadonlyMap<number, string> = new Map()): string {
	const written = chosenText(piece, choices);
	if (!piece.wikilink || written === piece.source) return written;
	return `${piece.source}${piece.wikilink.inTable ? '\\|' : '|'}${written}`;
}

// The replacements to make in the note, in order, skipping the pieces that stay the same.
export function edits(pieces: readonly Piece[], choices: ReadonlyMap<Piece, ReadonlyMap<number, string>> = new Map()): Array<{ from: number; to: number; insert: string }> {
	return pieces
		.map(p => ({ from: p.from, to: p.to, insert: writtenText(p, choices.get(p)) }))
		.filter((e, i) => e.insert !== pieces[i]!.source);
}
