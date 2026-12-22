// Converting the selected text of a note: script detection, the scheme for each stretch, the rules
// after it, and the report of what was and was not converted (方案第二稿 §3, steps 2 to 5). Nothing
// here writes: the result says what to replace, and the editor layer writes it in one transaction
// after the user has confirmed. The rules themselves are in rules/, what they know about a target in
// target.ts.

import { detectScripts, overallScript, scriptEvidence, writesZhu } from './detect.ts';
import type { DetectUnit, Script, ScriptSets } from './detect.ts';
import { convertRun, groupPlaces, InvariantError } from './doubt.ts';
import type { DoubtRow, Place } from './doubt.ts';
import { isHan } from './han.ts';
import { convertJoined } from './joined.ts';
import { general } from './rules/general.ts';
import { japaneseCommon, oldForms } from './rules/japanese.ts';
import { surnames } from './rules/surname.ts';
import { unify } from './rules/unify.ts';
import { lazy } from './schemes.ts';
import type { SchemeId, SchemeLibrary } from './schemes.ts';
import { tally } from './segment.ts';
import type { Segmentation, Tally } from './segment.ts';
import { Stretch } from './stretch.ts';
import type { Basis, Conflict } from './stretch.ts';
import { routeOf, TargetTables } from './target.ts';
import type { Target } from './target.ts';

export { routeOf } from './target.ts';
export type { Target } from './target.ts';

// Where nothing in the text tells the script, assume the one the user is converting from.
const FALLBACK: Record<Target, Script> = { s: 't', gov: 's', tw: 's', hk: 's', jp: 's' };

// The rules after the route, in order, and the scripts of the stretches each reads (decision 46).
// unify is decision 42 (with the Japanese route's own choices, 42 (5)) and decision 43.
const RULES: ReadonlyArray<{ rule: (t: TargetTables, st: Stretch) => void; scripts: readonly Script[]; route: boolean }> = [
	{ rule: general, scripts: ['s', 't', 'j'], route: true },
	{ rule: surnames, scripts: ['s'], route: false },
	{ rule: japaneseCommon, scripts: ['s'], route: true },
	{ rule: unify, scripts: ['s', 't', 'j'], route: false },
	{ rule: oldForms, scripts: ['s', 't', 'j'], route: false },
];

export interface Piece {
	// UTF-16 span of the note.
	from: number;
	to: number;
	source: string;
	// The text written with every place at its first choice.
	output: string;
	script: Script;
	scheme: SchemeId | null;
	// Places within this piece, in code points of source and output.
	places: Place[];
	// Per code point of the output, the evidence that wrote it, and where rules met (decision 46).
	basis: Basis[];
	conflicts: Conflict[];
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
	// Han characters in text already in the target script, or with no scheme yet.
	unrouted: number;
	unknownNames: string[];
}

export interface Conversion {
	pieces: Piece[];
	rows: DoubtRow[];
	report: Report;
}

export class Converter {
	readonly library: SchemeLibrary;
	readonly unit: DetectUnit;
	private readonly evidenceSets: () => ScriptSets;
	private readonly tables = new Map<Target, TargetTables>();

	constructor(library: SchemeLibrary, unit: DetectUnit = 'clause') {
		this.library = library;
		this.unit = unit;
		this.evidenceSets = lazy(() => scriptEvidence(library.scripts(), library.cues()));
	}

	private tablesFor(target: Target): TargetTables {
		let t = this.tables.get(target);
		if (!t) this.tables.set(target, (t = new TargetTables(target, this.library)));
		return t;
	}

	// The script of text no character decides: the target's usual source; but 著 where only Traditional
	// text writes it (坐著) is Traditional.
	private fallbackFor(target: Target, text: string): Script {
		return FALLBACK[target] !== 't' && writesZhu(this.evidenceSets(), this.library.cues(), text) ? 't' : FALLBACK[target];
	}

	// Convert one stretch of plain text: pieces by script. `fallback` is the script assumed where
	// nothing in the stretch decides it.
	convertText(target: Target, text: string, offset = 0, fallback: Script = this.fallbackFor(target, text)): Piece[] {
		const pieces: Piece[] = [];
		const tables = this.tablesFor(target);
		for (const span of detectScripts(this.evidenceSets(), text, fallback, this.unit)) {
			const source = text.slice(span.from, span.to);
			const id = routeOf(target, span.script);
			const scheme = tables.scheme(span.script);
			const base = { from: offset + span.from, to: offset + span.to, source, script: span.script, scheme: id, wikilink: null };
			if (![...source].some(isHan)) {
				pieces.push({ ...base, output: source, places: [], basis: [...source].map(() => 'source'), conflicts: [] });
				continue;
			}
			const converted = scheme ? convertRun(scheme, source) : { output: source, places: [] };
			const st = new Stretch(source, span.script, converted, scheme ? 'route' : 'source');
			for (const { rule, scripts, route } of RULES) {
				if (!scripts.includes(span.script) || (route && !scheme)) continue;
				rule(tables, st);
			}
			const output = st.output;
			checkInvariant(source, output);
			pieces.push({ ...base, output, places: st.places, basis: st.basis, conflicts: st.conflicts });
		}
		return pieces;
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
				const conflicts: Conflict[] = [];
				let shift = 0;
				for (const p of converted) {
					for (const place of p.places) places.push({ ...place, start: place.start + shift, end: place.end + shift });
					for (const c of p.conflicts) conflicts.push({ ...c, i: c.i + shift });
					shift += [...p.source].length;
				}
				pieces.push({
					from: seg.from,
					to: seg.to,
					source: text.slice(seg.from, seg.to),
					output,
					script: converted[0]?.script ?? fallback,
					scheme: converted.find(p => p.scheme)?.scheme ?? null,
					places,
					basis: converted.flatMap(p => p.basis),
					conflicts,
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
		// A stretch with no scheme counts as sent when unifying changed some of it.
		if (p.scheme || p.output !== p.source) sent += han;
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
