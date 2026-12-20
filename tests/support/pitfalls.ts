// Scores the conversion against the pitfall corpus (tests/corpus/pitfalls, decision 34).
//
// Corpus lines: source<TAB>answers<TAB>basis[<TAB>note]. Trap characters in the source are wrapped
// in 〔〕. answers: groups separated by " | ", each "dirs=answer,answer,..." (one answer per 〔〕 span,
// in order); dirs joined by "+", "s2t" stands for s2gov+s2tw+s2hk and "jp2t" for jp2gov+jp2tw+jp2hk.
// A direction "to-" and a target (to-s, to-gov, to-tw, to-hk, to-jp) converts through the whole
// pipeline, the script of each stretch detected as in the plugin. An answer may list
// alternatives with "/". Every trap is right by default, wrong but listed for confirmation, or
// silently wrong.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseCorrections } from '../../src/core/corrections.ts';
import { parseDictionary } from '../../src/core/dictionary.ts';
import { convertRun } from '../../src/core/doubt.ts';
import type { Place } from '../../src/core/doubt.ts';
import { Converter } from '../../src/core/convert.ts';
import type { Target } from '../../src/core/convert.ts';
import { CORRECTIONS_PATH, SchemeLibrary } from '../../src/core/schemes.ts';
import type { SchemeId } from '../../src/core/schemes.ts';
import { readData } from './data.ts';

const DIR = join(import.meta.dirname, '..', 'corpus', 'pitfalls');

// Corpus direction names and the schemes they test.
export const DIRECTIONS: Record<string, SchemeId> = {
	s2gov: 's2gov',
	s2tw: 's2tw',
	s2hk: 's2hk',
	s2jp: 's2jp',
	t2s: 't2s',
	t2gov: 't2gov',
	t2tw: 't2tw',
	t2hk: 't2hk',
	t2jp: 't2jp',
	jp2s: 'jp2s',
	jp2gov: 'jp2gov',
	jp2tw: 'jp2tw',
	jp2hk: 'jp2hk',
};
// Directions through the whole pipeline, script detection included (decision 41).
export const TARGETS: Record<string, Target> = { 'to-s': 's', 'to-gov': 'gov', 'to-tw': 'tw', 'to-hk': 'hk', 'to-jp': 'jp' };
const FAMILY: Record<string, string[]> = { s2t: ['s2gov', 's2tw', 's2hk'], jp2t: ['jp2gov', 'jp2tw', 'jp2hk'], 'to-t': ['to-gov', 'to-tw', 'to-hk'] };
// The directions a corpus name stands for.
export const expandDirection = (name: string): string[] => FAMILY[name] ?? [name];
// Directions scored on the exact characters; elsewhere a Taiwan or Hong Kong variant of the answer counts.
const STRICT = new Set(['s2gov', 't2gov', 't2s', 'jp2s', 'jp2gov', 'to-s', 'to-gov']);
// The glyph files test the regional glyph standards themselves, so every direction there is exact (decision 39).
const exactFile = (file: string): boolean => file.startsWith('glyph-');

export type Outcome = 'right' | 'doubt' | 'silent';

export interface Trap {
	file: string;
	line: number;
	direction: string;
	source: string;
	got: string;
	want: string;
	outcome: Outcome;
	// Whether a listed choice gives the answer (only for doubt).
	offered: boolean;
}

const cps = (s: string): string[] => [...s];

// The regional schemes' own character rows count only for that region (decision 39).
const REGIONAL: Record<string, string> = { s2tw: 't2tw', s2hk: 't2hk', jp2tw: 't2tw', jp2hk: 't2hk', 'to-tw': 't2tw', 'to-hk': 't2hk' };

function variantTable(regional: string | null): Map<string, Set<string>> {
	const eq = new Map<string, Set<string>>();
	const link = (a: string, b: string): void => {
		if (!eq.has(a)) eq.set(a, new Set());
		eq.get(a)!.add(b);
	};
	for (const name of ['TWVariants', 'HKVariants']) {
		for (const [k, values] of parseDictionary(readData(`third_party/opencc/dictionary/${name}.txt`), name).entries) {
			for (const v of values) {
				link(k, v);
				link(v, k);
			}
		}
	}
	for (const r of regional ? parseCorrections(readData(CORRECTIONS_PATH)) : []) {
		if (r.layer !== 'char' || r.scheme !== regional) continue;
		for (const v of r.result) {
			link(r.source, v);
			link(v, r.source);
		}
	}
	return eq;
}

// Output and places (in code points of the text) for one direction.
export function runDirection(lib: SchemeLibrary, converter: Converter, direction: string, text: string): { output: string; places: Place[] } {
	const target = TARGETS[direction];
	if (!target) return convertRun(lib.get(DIRECTIONS[direction]!), text);
	let output = '';
	let shift = 0;
	const places: Place[] = [];
	for (const piece of converter.convertText(target, text)) {
		output += piece.output;
		for (const p of piece.places) places.push({ ...p, start: p.start + shift, end: p.end + shift });
		shift += cps(piece.source).length;
	}
	return { output, places };
}

export function scorePitfalls(lib = new SchemeLibrary(readData)): Trap[] {
	const converter = new Converter(lib);
	const tables = new Map<string | null, Map<string, Set<string>>>();
	const same = (got: string, alts: string[], direction: string, exact: boolean): boolean => {
		if (exact || STRICT.has(direction)) return alts.includes(got);
		const regional = REGIONAL[direction] ?? null;
		if (!tables.has(regional)) tables.set(regional, variantTable(regional));
		const eq = tables.get(regional)!;
		return alts.some(a => a === got || (cps(a).length === cps(got).length && cps(a).every((c, i) => c === cps(got)[i] || eq.get(c)?.has(cps(got)[i]!))));
	};
	const traps: Trap[] = [];
	for (const file of readdirSync(DIR).filter(f => f.endsWith('.corpus')).sort()) {
		readFileSync(join(DIR, file), 'utf8').split('\n').forEach((text, i) => {
			if (!text.trim() || text.startsWith('#')) return;
			const [raw = '', answers] = text.split('\t');
			if (!answers) throw new Error(`${file}:${i + 1}: no answers`);
			const spans: Array<[number, number]> = [];
			let plain = '';
			for (const m of raw.matchAll(/〔([^〕]+)〕|([^〔]+)/gu)) {
				if (m[1]) {
					spans.push([cps(plain).length, cps(m[1]).length]);
					plain += m[1];
				} else plain += m[2];
			}
			for (const group of answers.split(' | ')) {
				const [dirs = '', list = ''] = group.split('=');
				const wants = list.split(',');
				if (wants.length !== spans.length) throw new Error(`${file}:${i + 1}: ${spans.length} traps, ${wants.length} answers`);
				for (const d0 of dirs.split('+')) {
					for (const direction of expandDirection(d0)) {
						if (!DIRECTIONS[direction] && !TARGETS[direction]) throw new Error(`${file}:${i + 1}: unknown direction ${direction}`);
						const { output, places } = runDirection(lib, converter, direction, plain);
						const out = cps(output);
						spans.forEach(([a, n], k) => {
							const got = out.slice(a, a + n).join('');
							const alts = wants[k]!.split('/');
							const base = { file, line: i + 1, direction, source: raw, got, want: wants[k]! };
							if (same(got, alts, direction, exactFile(file))) {
								traps.push({ ...base, outcome: 'right', offered: false });
								return;
							}
							const over = places.filter(p => p.start < a + n && p.end > a);
							const offered = over.some(p => p.start <= a && p.end >= a + n && p.choices.some(c => alts.includes(cps(c).slice(a - p.start, a + n - p.start).join(''))));
							traps.push({ ...base, outcome: over.length ? 'doubt' : 'silent', offered });
						});
					}
				}
			}
		});
	}
	return traps;
}

export interface Tally {
	right: number;
	doubt: number;
	silent: number;
}

export function tallyByDirection(traps: readonly Trap[]): Record<string, Tally> {
	const out: Record<string, Tally> = {};
	for (const t of traps) {
		const x = (out[t.direction] ??= { right: 0, doubt: 0, silent: 0 });
		x[t.outcome]++;
	}
	return out;
}
