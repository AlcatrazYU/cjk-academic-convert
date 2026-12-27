// Words cut by Markdown (decision 51): several text segments of a note converted as one text, and the
// result given back to the segments it came from.

import type { Piece } from './convert.ts';
import { KEPT } from './detect.ts';
import type { Place } from './place.ts';
import type { Segment } from './segment.ts';

// What may stand between two text segments of one word (bold, italic, highlight, strike).
const FORMATTING_MARKS = /^[*_=~]+$/;

// Marks that begin a line (a quotation, a callout, a list, a task, a heading) or a cell of a table, and spaces that are kept:
// what follows them begins a text, which it does not after a link or code.
const LINE_MARKS = /^[ \t]*(?:(?:>|[-*+]|\d+[.)]|#{1,6}|\[[^\]\n]?\]|\[![^\]\n]*\][-+]?)(?:[ \t]+|$))+$|^>+[ \t]*$/;
const CELL_MARK = /^[ \t]*\|?[ \t]*$/;

// Decision 51: the text segments of one range are converted as one text, so that a word or a clause
// cut by Markdown (これは**芸術**の話です) is read whole. Formatting marks between two segments are left
// out, so the word goes on across them; any other kept text (code, a link's address, a wikilink)
// stands as one character that ends a word (a line break where it has one). The output goes back to
// the segments it came from: one piece per segment and script, or, where a place crosses formatting
// marks, one piece over both segments with the marks in it, unchanged, in every choice too.
export function convertJoined(text: string, segments: readonly Segment[], convertText: (joined: string, begins: ReadonlySet<number>) => Piece[]): Piece[] {
	// Per code point of the joined text: its UTF-16 offset in the note, or -1 for a stand-in.
	const at: number[] = [];
	const seg: number[] = [];
	let joined = '';
	// Where in it a stand-in is a mark that begins a line or a cell.
	const begins = new Set<number>();
	let end: number | null = null;
	segments.forEach((sg, n) => {
		if (sg.kind !== 'text') return;
		const gap = end === null ? '' : text.slice(end, sg.from);
		if (gap && !FORMATTING_MARKS.test(gap)) {
			if (CELL_MARK.test(gap) || (LINE_MARKS.test(gap) && /(?:^|\n)$/.test(joined))) begins.add(joined.length);
			joined += gap.includes('\n') ? '\n' : KEPT;
			at.push(-1);
			seg.push(-1);
		}
		let off = sg.from;
		for (const ch of text.slice(sg.from, sg.to)) {
			joined += ch;
			at.push(off);
			seg.push(n);
			off += ch.length;
		}
		end = sg.to;
	});
	if (!joined) return [];
	const pieces: Piece[] = [];
	let base = 0;
	for (const p of convertText(joined, begins)) {
		const src = [...p.source];
		const out = [...p.output];
		const span = (k: number): number => seg[base + k];
		// Runs of the piece within one segment, joined where a place crosses from one to the next.
		const runs: Array<[number, number]> = [];
		for (let k = 0; k < src.length; k++) {
			if (span(k) < 0) continue;
			const last = runs[runs.length - 1];
			if (last && last[1] === k && span(k - 1) === span(k)) last[1] = k + 1;
			else runs.push([k, k + 1]);
		}
		for (const q of p.places) {
			const hit = runs.filter(r => r[0] < q.end && q.start < r[1]);
			if (hit.length < 2) continue;
			const merged: [number, number] = [hit[0][0], hit[hit.length - 1][1]];
			runs.splice(runs.indexOf(hit[0]), hit.length, merged);
		}
		for (const [a, b] of runs) {
			const from = at[base + a];
			const last = at[base + b - 1];
			const to = last + src[b - 1].length;
			const source = text.slice(from, to);
			// Code point m of the piece's source comes from code point k of the converted text, or is a mark.
			const fromK = new Map<number, number>();
			let m = 0;
			for (let u = from, k = a; u < to; m++) {
				if (k < b && at[base + k] === u) fromK.set(m, k++);
				u += String.fromCodePoint(text.codePointAt(u)!).length;
			}
			const cps = [...source];
			const write = (chars: readonly string[], k0: number) => cps.map((c, j) => (fromK.has(j) ? chars[fromK.get(j)! - k0] : c)).join('');
			const toM = new Map([...fromK].map(([j, k]) => [k, j]));
			const places: Place[] = p.places
				.filter(q => q.start >= a && q.end <= b)
				.map(q => {
					const start = toM.get(q.start)!;
					const stop = toM.get(q.end - 1)! + 1;
					const pick = (choice: string): string => cps.slice(start, stop).map((c, j) => (fromK.has(start + j) ? [...choice][fromK.get(start + j)! - q.start] : c)).join('');
					return { ...q, start, end: stop, source: pick(q.source), choices: q.choices.map(pick) };
				});
			pieces.push({
				from,
				to,
				source,
				output: write(out, 0),
				script: p.script,
				converts: p.converts,
				places,
				basis: cps.map((_, j) => (fromK.has(j) ? p.basis[fromK.get(j)!] : 'source')),
				wikilink: null,
			});
		}
		base += src.length;
	}
	return pieces;
}
