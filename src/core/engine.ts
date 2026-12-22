// The conversion engine: OpenCC 1.4.2's matching rules over plain-text dictionaries, keeping every
// candidate so the places with more than one reading can be listed for the user (PROJECT.md
// decision 18). Stages run in order; within a stage, forward maximum matching; text the
// segmentation dictionary splits off is converted piece by piece, so phrases never cross pieces.
// Positions are UTF-16 offsets into the engine's input.

import type { Matcher } from './dictionary.ts';

export interface Ambiguity {
	// The dictionary key that offered the candidates.
	key: string;
	// All candidates, the one taken first, as that stage wrote them.
	candidates: readonly string[];
	dict: string;
	// Span of the original input the key came from.
	from: number;
	to: number;
	// The conversion stage to run a candidate from to get its final form.
	next: number;
}

export interface Token {
	// Span of the original input this token covers.
	from: number;
	to: number;
	out: string;
	// Every stage that offered more than one candidate over this span.
	amb: Ambiguity[];
}

export interface Inspection {
	output: string;
	tokens: Token[];
	// Tokens after the first conversion stage, for the overlap check.
	first: Token[];
}

export interface EngineStages {
	normalization: readonly Matcher[];
	segmentation: Matcher | null;
	chain: readonly Matcher[];
}

const charLength = (s: string, i: number): number => (s.codePointAt(i)! > 0xffff ? 2 : 1);

// Ideographic description sequences (U+2FF0 to U+2FFF and their operands) stay together when no
// dictionary matches, as in OpenCC.
function idsArity(code: number): number {
	if (code >= 0x2ff0 && code <= 0x2ff1) return 2;
	if (code >= 0x2ff2 && code <= 0x2ff3) return 3;
	if (code >= 0x2ff4 && code <= 0x2fff) return 2;
	return 0;
}

function idsEnd(s: string, i: number): number {
	const arity = idsArity(s.codePointAt(i)!);
	if (!arity) return 0;
	let end = i + charLength(s, i);
	for (let n = 0; n < arity; n++) {
		if (end >= s.length) return 0;
		const inner = idsEnd(s, end);
		end = inner || end + charLength(s, end);
	}
	return end;
}

function unmatchedLength(s: string, i: number): number {
	const end = idsEnd(s, i);
	return end > i ? end - i : charLength(s, i);
}

interface StageToken {
	from: number;
	to: number;
	out: string;
	amb: { key: string; candidates: readonly string[]; dict: string } | null;
}

function walk(dict: Matcher, s: string): StageToken[] {
	const tokens: StageToken[] = [];
	for (let i = 0; i < s.length; ) {
		const m = dict.match(s, i);
		if (m) {
			const amb = m.values.length > 1 ? { key: m.key, candidates: m.values, dict: m.dict } : null;
			tokens.push({ from: i, to: m.end, out: m.values[0]!, amb });
			i = m.end;
		} else {
			const n = unmatchedLength(s, i);
			tokens.push({ from: i, to: i + n, out: s.slice(i, i + n), amb: null });
			i += n;
		}
	}
	return tokens;
}

// Pieces of s: the spans the segmentation dictionary matches, and the runs between them.
function piecesOf(seg: Matcher | null, s: string): Array<[number, number]> {
	if (!seg) return [[0, s.length]];
	const pieces: Array<[number, number]> = [];
	let run: number | null = null;
	for (let i = 0; i < s.length; ) {
		const m = seg.match(s, i);
		if (m) {
			if (run !== null) pieces.push([run, i]);
			run = null;
			pieces.push([i, m.end]);
			i = m.end;
		} else {
			run ??= i;
			i += unmatchedLength(s, i);
		}
	}
	if (run !== null) pieces.push([run, s.length]);
	return pieces;
}

// Map the tokens of one stage (offsets into that stage's input, the outputs of prev joined) back to
// spans of the original input. `next` is the stage after this one.
function compose(prev: readonly Token[], tokens: readonly StageToken[], next: number): Token[] {
	const starts: number[] = [];
	let offset = 0;
	for (const t of prev) {
		starts.push(offset);
		offset += t.out.length;
	}
	const out: Token[] = [];
	let p = 0;
	for (const t of tokens) {
		while (p < prev.length - 1 && starts[p + 1]! <= t.from) p++;
		let q = p;
		const amb = [...prev[p]!.amb];
		let to = prev[p]!.to;
		while (q + 1 < prev.length && starts[q + 1]! < t.to) {
			q++;
			to = prev[q]!.to;
			amb.push(...prev[q]!.amb);
		}
		const from = prev[p]!.from;
		if (t.amb) {
			// A candidate inside a longer token of an earlier stage stands for that whole token, so the
			// place keeps the span of the original input (decision 39: Hong Kong 叹气, 嘆氣 or 歎氣).
			const span = prev
				.slice(p, q + 1)
				.map(x => x.out)
				.join('');
			const a = t.from - starts[p]!;
			const b = t.to - starts[p]!;
			const candidates = a === 0 && b === span.length ? t.amb.candidates : t.amb.candidates.map(c => span.slice(0, a) + c + span.slice(b));
			amb.push({ ...t.amb, candidates, from, to, next });
		}
		out.push({ from, to, out: t.out, amb });
	}
	return out;
}

const joined = (tokens: readonly Token[]): string => tokens.map(t => t.out).join('');

export class Engine {
	private readonly stages: EngineStages;

	constructor(stages: EngineStages) {
		this.stages = stages;
	}

	get chain(): readonly Matcher[] {
		return this.stages.chain;
	}

	get segmentation(): Matcher | null {
		return this.stages.segmentation;
	}

	convert(s: string): string {
		return this.inspect(s).output;
	}

	// Run the conversion stages from `stage` on, without normalization or segmentation: the final
	// form of a candidate an earlier stage offered.
	convertFrom(stage: number, s: string): string {
		let out = s;
		for (const d of this.stages.chain.slice(stage)) out = walk(d, out).map(t => t.out).join('');
		return out;
	}

	inspect(s: string): Inspection {
		let tokens: Token[] = [];
		for (let i = 0; i < s.length; ) {
			const n = charLength(s, i);
			tokens.push({ from: i, to: i + n, out: s.slice(i, i + n), amb: [] });
			i += n;
		}
		for (const d of this.stages.normalization) tokens = compose(tokens, walk(d, joined(tokens)), 0);

		const text = joined(tokens);
		const starts: number[] = [];
		let offset = 0;
		for (const t of tokens) {
			starts.push(offset);
			offset += t.out.length;
		}
		let k = 0;
		let pieces = piecesOf(this.stages.segmentation, text).map(([a, b]) => {
			const local: Token[] = [];
			while (k < tokens.length && starts[k]! < a) k++;
			while (k < tokens.length && starts[k]! < b) local.push(tokens[k++]!);
			return local;
		});
		let first: Token[] = [];
		this.stages.chain.forEach((d, j) => {
			pieces = pieces.map(local => (local.length ? compose(local, walk(d, joined(local)), j + 1) : []));
			if (j === 0) first = pieces.flat();
		});
		const final = pieces.flat();
		return { output: joined(final), tokens: final, first };
	}
}
