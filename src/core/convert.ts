// Converting the selected text of a note: script detection, the scheme for each stretch, the places
// to confirm, and the report of what was and was not converted (方案第二稿 §3, steps 2 to 5).
// Nothing here writes: the result says what to replace, and the editor layer writes it in one
// transaction after the user has confirmed.

import { isHan } from './han.ts';
import { convertRun, groupPlaces, InvariantError } from './doubt.ts';
import type { DoubtRow, Place } from './doubt.ts';
import { detectScripts, overallScript, scriptSets } from './detect.ts';
import type { DetectUnit, Script, ScriptSets } from './detect.ts';
import { tally } from './segment.ts';
import type { Segmentation, Tally } from './segment.ts';
import { SchemeLibrary } from './schemes.ts';
import type { SchemeId } from './schemes.ts';

// What the user converts to: Simplified, Traditional by a standard, or Japanese shinjitai.
export type Target = 's' | 'gov' | 'tw' | 'hk' | 'oc' | 'jp';

// The scheme for each source script; null where the text is already in the target script.
// Traditional to OpenCC general Traditional is settled in the Taiwan and Hong Kong phase
// (decision 37); until then such text is left as it is and counted as not converted.
const ROUTES: Record<Target, Record<Script, SchemeId | null>> = {
	s: { s: null, t: 't2s', j: 'jp2s' },
	gov: { s: 's2gov', t: 't2gov', j: 'jp2gov' },
	tw: { s: 's2tw', t: 't2tw', j: 'jp2tw' },
	hk: { s: 's2hk', t: 't2hk', j: 'jp2hk' },
	oc: { s: 's2t', t: null, j: 'jp2t' },
	jp: { s: 's2jp', t: 't2jp', j: null },
};

// Where nothing in the text tells the script, assume the one the user is converting from.
const FALLBACK: Record<Target, Script> = { s: 't', gov: 's', tw: 's', hk: 's', oc: 's', jp: 's' };

export const routeOf = (target: Target, script: Script): SchemeId | null => ROUTES[target][script];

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
	private sets: ScriptSets | null = null;

	constructor(library: SchemeLibrary, unit: DetectUnit = 'clause') {
		this.library = library;
		this.unit = unit;
	}

	private scriptSets(): ScriptSets {
		this.sets ??= scriptSets(
			this.library.entries('opencc', 'STCharacters'),
			this.library.entries('opencc', 'TSCharacters'),
			this.library.entries('opencc', 'JPShinjitaiCharacters'),
			['STPhrases', 'TSPhrases', 'TWPhrases', 'HKPhrases', 'TWVariants', 'HKVariants'].map(name => this.library.entries('opencc', name)),
		);
		return this.sets;
	}

	// Convert one stretch of plain text: pieces by script. `fallback` is the script assumed where
	// nothing in the stretch decides it.
	convertText(target: Target, text: string, offset = 0, fallback: Script = FALLBACK[target]): Piece[] {
		const pieces: Piece[] = [];
		for (const span of detectScripts(this.scriptSets(), text, fallback, this.unit)) {
			const source = text.slice(span.from, span.to);
			const scheme = routeOf(target, span.script);
			const base = { from: offset + span.from, to: offset + span.to, source, script: span.script, scheme, wikilink: null };
			if (!scheme || ![...source].some(isHan)) {
				pieces.push({ ...base, output: source, places: [] });
				continue;
			}
			const { output, places } = convertRun(this.library.get(scheme), source);
			checkInvariant(source, output);
			pieces.push({ ...base, output, places });
		}
		return pieces;
	}

	// Convert the text segments of the selections, and the targets of wikilinks without an alias.
	convert(target: Target, text: string, segmentation: Segmentation): Conversion {
		const segments = segmentation.ranges.flatMap(r => r.segments).filter(s => s.kind !== 'keep');
		const all = segments.map(s => text.slice(s.from, s.to)).join('\n');
		const fallback = overallScript(this.scriptSets(), all) ?? FALLBACK[target];
		const pieces: Piece[] = [];
		for (const range of segmentation.ranges) {
			for (const seg of range.segments) {
				if (seg.kind === 'keep') continue;
				const converted = this.convertText(target, text.slice(seg.from, seg.to), seg.from, fallback);
				if (seg.kind === 'text') {
					pieces.push(...converted);
					continue;
				}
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
					scheme: converted.find(p => p.scheme)?.scheme ?? null,
					places,
					wikilink: { inTable: seg.inTable },
				});
			}
		}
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
		if (p.scheme) sent += han;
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

// The text to write for a piece, with the user's choice for each place (by index into
// piece.places; a missing entry keeps the first choice).
export function writtenText(piece: Piece, choices: ReadonlyMap<number, string> = new Map()): string {
	const out = [...piece.output];
	piece.places.forEach((place, i) => {
		const choice = choices.get(i);
		if (choice === undefined || !place.choices.includes(choice)) return;
		out.splice(place.start, place.end - place.start, ...[...choice]);
	});
	const written = out.join('');
	if (!piece.wikilink || written === piece.source) return written;
	return `${piece.source}${piece.wikilink.inTable ? '\\|' : '|'}${written}`;
}

// The replacements to make in the note, in order, skipping the pieces that stay the same.
export function edits(pieces: readonly Piece[], choices: ReadonlyMap<Piece, ReadonlyMap<number, string>> = new Map()): Array<{ from: number; to: number; insert: string }> {
	return pieces
		.map(p => ({ from: p.from, to: p.to, insert: writtenText(p, choices.get(p)) }))
		.filter((e, i) => e.insert !== pieces[i]!.source);
}
