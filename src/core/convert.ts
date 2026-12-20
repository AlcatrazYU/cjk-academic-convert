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
import type { Project, SchemeId } from './schemes.ts';

// What the user converts to: Simplified, Traditional by a standard, or Japanese shinjitai.
export type Target = 's' | 'gov' | 'tw' | 'hk' | 'jp';

// The scheme for each source script; null where the text is already in the target script.
// Traditional to OpenCC general Traditional is settled in the Taiwan and Hong Kong phase
// (decision 37); until then such text is left as it is and counted as not converted.
const ROUTES: Record<Target, Record<Script, SchemeId | null>> = {
	s: { s: null, t: 't2s', j: 'jp2s' },
	gov: { s: 's2gov', t: 't2gov', j: 'jp2gov' },
	tw: { s: 's2tw', t: 't2tw', j: 'jp2tw' },
	hk: { s: 's2hk', t: 't2hk', j: 'jp2hk' },
	jp: { s: 's2jp', t: 't2jp', j: null },
};

// Where nothing in the text tells the script, assume the one the user is converting from.
const FALLBACK: Record<Target, Script> = { s: 't', gov: 's', tw: 's', hk: 's', jp: 's' };

export const routeOf = (target: Target, script: Script): SchemeId | null => ROUTES[target][script];

const SCRIPTS: readonly Script[] = ['s', 't', 'j'];

// The dictionaries whose output is written in each target, and our correction schemes for it: a
// character they write is never foreign to that target (the general standard writes 冲, Japanese 芦).
const TARGET_FORMS: Record<Target, { files: Array<[Project, string, 'keys' | 'values']>; corrections: string[] }> = {
	s: { files: [['terrytian', 'TSCharacters', 'values'], ['terrytian', 'TSPhrases', 'values']], corrections: ['t2s'] },
	gov: {
		files: [['terrytian', 'STCharacters', 'values'], ['terrytian', 'STPhrases', 'values'], ['terrytian', 'TGCharacters', 'values'], ['terrytian', 'TGPhrases', 'values']],
		corrections: ['s2gov', 't2gov'],
	},
	tw: { files: [['opencc', 'STCharacters', 'values'], ['opencc', 'STPhrases', 'values'], ['opencc', 'TWVariants', 'values']], corrections: ['s2tw', 't2tw'] },
	hk: { files: [['opencc', 'STCharacters', 'values'], ['opencc', 'STPhrases', 'values'], ['opencc', 'HKVariants', 'values']], corrections: ['s2hk', 't2hk'] },
	jp: { files: [['opencc', 'JPShinjitaiCharacters', 'keys'], ['opencc', 'JPShinjitaiPhrases', 'keys']], corrections: ['s2jp', 't2jp'] },
};

// Each Chinese target's own standard rewrites some Traditional forms: Simplified writes 它 for 牠,
// the general standard 丢 for 丟, Taiwan 裡 for 裏, and both regions 綠 for 緑. Whatever the route
// from Traditional changes there is foreign to the target too, though another dictionary may write it.
// (Japanese text may keep any old form.)
const STANDARD_STAGE: Partial<Record<Target, { scheme: SchemeId; files: Array<[Project, string]> }>> = {
	s: { scheme: 't2s', files: [['terrytian', 'TSCharacters']] },
	gov: { scheme: 't2gov', files: [['terrytian', 'TGCharacters']] },
	tw: { scheme: 't2tw', files: [['opencc', 'TWVariants']] },
	hk: { scheme: 't2hk', files: [['opencc', 'HKVariants']] },
};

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
	private readonly foreign = new Map<Target, Set<string>>();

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
			if (![...source].some(isHan)) {
				pieces.push({ ...base, output: source, places: [] });
				continue;
			}
			const run = scheme ? convertRun(this.library.get(scheme), source) : { output: source, places: [] };
			const { output, places } = this.unify(target, span.script, source, run.output, run.places);
			checkInvariant(source, output);
			pieces.push({ ...base, output, places });
		}
		return pieces;
	}

	// Characters that cannot stand in the target's text: Traditional-only and Japanese-only forms in
	// Simplified, Simplified-only and Japanese-only forms in Traditional, Simplified-only forms in
	// Japanese (Japanese text may use any Traditional character); less whatever the target's own
	// dictionaries and corrections write.
	private foreignTo(target: Target): Set<string> {
		const sets = this.scriptSets();
		const foreign = new Set(target === 's' ? [...sets.traditional, ...sets.japanese] : target === 'jp' ? sets.simplified : [...sets.simplified, ...sets.japanese]);
		const { files, corrections } = TARGET_FORMS[target];
		for (const [project, file, side] of files) {
			for (const [k, values] of this.library.entries(project, file)) for (const w of side === 'keys' ? [k] : values) for (const c of w) foreign.delete(c);
		}
		const stage = STANDARD_STAGE[target];
		if (stage) {
			const scheme = this.library.get(stage.scheme);
			const keys = new Set<string>();
			for (const [project, file] of stage.files) for (const [k] of this.library.entries(project, file)) if ([...k].length === 1) keys.add(k);
			for (const r of this.library.correctionsFor(stage.scheme)) if (r.layer === 'char') keys.add(r.source);
			for (const c of keys) {
				const run = convertRun(scheme, c);
				// Not where the standard keeps the form as one of the choices (著).
				if (run.output !== c && !run.places.some(p => p.choices.includes(c))) foreign.add(c);
			}
		}
		// What our corrections write, the target writes (Hong Kong line names keep 綫); a removed row's
		// result is what it takes away.
		for (const id of corrections) for (const r of this.library.correctionsFor(id)) if (r.action !== 'remove') for (const w of r.result) for (const c of w) foreign.delete(c);
		return foreign;
	}

	// One selection, one target (decision 41): a stretch detected as one script can still hold
	// characters of another, such as a Japanese name in a Chinese sentence. Each character the target
	// cannot have is written the way the route of another script writes it in this stretch, when
	// that route changes it into a character the target can have. Places that route lists over the
	// rewritten characters come along.
	private unify(target: Target, script: Script, source: string, output: string, places: Place[]): { output: string; places: Place[] } {
		let foreign = this.foreign.get(target);
		if (!foreign) this.foreign.set(target, (foreign = this.foreignTo(target)));
		const out = [...output];
		const bad = out.flatMap((c, i) => (foreign.has(c) ? [i] : []));
		if (!bad.length) return { output, places };
		const sets = this.scriptSets();
		const src = [...source];
		// What the stretch's own route pins stays (Japanese 咲 is not Chinese 笑).
		const own = routeOf(target, script);
		const pinned = own ? this.library.get(own).pinned : new Map<string, string>();
		const runs = new Map<Script, { output: string[]; places: Place[] }>();
		const runOf = (other: Script): { output: string[]; places: Place[] } | null => {
			const id = routeOf(target, other);
			if (!id) return null;
			let r = runs.get(other);
			if (!r) {
				const run = convertRun(this.library.get(id), source);
				runs.set(other, (r = { output: [...run.output], places: run.places }));
			}
			return r;
		};
		const fixedBy = new Map<number, Script>();
		for (const i of bad) {
			const c = out[i]!;
			if (c === src[i] && pinned.has(c)) continue;
			// The script the character belongs to first, then the others.
			const own: Script = sets.japanese.has(c) ? 'j' : sets.simplified.has(c) ? 's' : 't';
			for (const other of [own, ...SCRIPTS.filter(x => x !== own)]) {
				if (other === script) continue;
				const fix = runOf(other)?.output[i];
				if (fix && fix !== c && fix !== src[i] && !foreign.has(fix)) {
					out[i] = fix;
					fixedBy.set(i, other);
					break;
				}
			}
		}
		if (!fixedBy.size) return { output, places };
		const added: Place[] = [];
		for (const [other, run] of runs) {
			const alt = run.output;
			for (const p of run.places) {
				const span = Array.from({ length: p.end - p.start }, (_, k) => p.start + k);
				if (!span.some(k => fixedBy.get(k) === other) || span.some(k => out[k] !== alt[k])) continue;
				if ([...places, ...added].some(q => q.start < p.end && p.start < q.end)) continue;
				added.push(p);
			}
		}
		return { output: out.join(''), places: [...places, ...added].sort((a, b) => a.start - b.start) };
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
