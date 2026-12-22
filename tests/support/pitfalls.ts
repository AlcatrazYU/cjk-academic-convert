// Scores the conversion against the pitfall corpus (tests/corpus/pitfalls, decision 34).
//
// Corpus lines: source<TAB>answers<TAB>basis[<TAB>note]. Trap characters in the source are wrapped
// in 〔〕. answers: groups separated by " | ", each "dirs=answer,answer,..." (one answer per 〔〕 span,
// in order); dirs joined by "+", "s2t" stands for s2gov+s2tw+s2hk and "jp2t" for jp2gov+jp2tw+jp2hk.
// A direction "to-" and a target (to-s, to-gov, to-tw, to-hk, to-jp) converts through the whole
// pipeline, the script of each stretch detected as in the plugin. An answer may list
// alternatives with "/".
//
// Four outcomes per trap (decision 50 (2)): right by default; listed (a confirmation line shown
// unfolded covers it); folded (wrong by default, covered only by folded lines); silently wrong. For
// listed and folded, `offered` says whether a choice gives the answer. Besides the traps, every
// unfolded line of a corpus sentence that covers no trap is counted as noise (listed for nothing).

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
export const corpusDir = (name: string): string => join(import.meta.dirname, '..', 'corpus', name);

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
// The glyph files test the regional glyph standards themselves, so every direction there is exact (decision 39);
// so is every other corpus folder (tests/corpus/mixed).
const exactFile = (dir: string, file: string): boolean => dir !== DIR || file.startsWith('glyph-');

export type Outcome = 'right' | 'listed' | 'folded' | 'silent';

export interface Trap {
	file: string;
	line: number;
	direction: string;
	// Which 〔〕 span of the line, from 0.
	trap: number;
	source: string;
	got: string;
	want: string;
	outcome: Outcome;
	// Whether a choice of the covering lines gives the answer (listed and folded only).
	offered: boolean;
}

// An unfolded confirmation line in a corpus sentence that covers no trap.
export interface Noise {
	file: string;
	line: number;
	direction: string;
	start: number;
	choices: string[];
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

// Whether `got` is one of the answers, or a Taiwan or Hong Kong variant of one.
const tables = new Map<string | null, Map<string, Set<string>>>();
export function sameWriting(got: string, alts: readonly string[], direction: string): boolean {
	const regional = REGIONAL[direction] ?? null;
	if (!tables.has(regional)) tables.set(regional, variantTable(regional));
	const eq = tables.get(regional)!;
	return alts.some(a => a === got || (cps(a).length === cps(got).length && cps(a).every((c, i) => c === cps(got)[i] || eq.get(c)?.has(cps(got)[i]!))));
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
	return scoreCorpus(lib).traps;
}

export function scoreCorpus(lib = new SchemeLibrary(readData), dir = DIR): { traps: Trap[]; noise: Noise[] } {
	const converter = new Converter(lib);
	const same = (got: string, alts: string[], direction: string, exact: boolean): boolean => (exact || STRICT.has(direction) ? alts.includes(got) : sameWriting(got, alts, direction));
	const traps: Trap[] = [];
	const noise: Noise[] = [];
	const seen = new Set<string>();
	for (const file of readdirSync(dir).filter(f => f.endsWith('.corpus')).sort()) {
		readFileSync(join(dir, file), 'utf8').split('\n').forEach((text, i) => {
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
						const key = `${file}:${i + 1}:${direction}`;
						if (!seen.has(key)) {
							seen.add(key);
							for (const p of places) if (!p.folded && !spans.some(([a, n]) => p.start < a + n && p.end > a)) noise.push({ file, line: i + 1, direction, start: p.start, choices: p.choices });
						}
						spans.forEach(([a, n], k) => {
							const got = out.slice(a, a + n).join('');
							const alts = wants[k]!.split('/');
							const base = { file, line: i + 1, direction, trap: k, source: raw, got, want: wants[k]! };
							if (same(got, alts, direction, exactFile(dir, file))) {
								traps.push({ ...base, outcome: 'right', offered: false });
								return;
							}
							const over = places.filter(p => p.start < a + n && p.end > a);
							const gives = (p: Place): boolean => p.start <= a && p.end >= a + n && p.choices.some(c => alts.includes(cps(c).slice(a - p.start, a + n - p.start).join('')));
							const shown = over.filter(p => !p.folded);
							if (shown.length) traps.push({ ...base, outcome: 'listed', offered: shown.some(gives) });
							else if (over.length) traps.push({ ...base, outcome: 'folded', offered: over.some(gives) });
							else traps.push({ ...base, outcome: 'silent', offered: false });
						});
					}
				}
			}
		});
	}
	return { traps, noise };
}

export interface Tally {
	right: number;
	listed: number;
	folded: number;
	silent: number;
	// Listed or folded, but no choice gives the answer.
	unoffered: number;
	// Unfolded lines covering no trap.
	noise: number;
}

export function tallyByDirection(traps: readonly Trap[], noise: readonly Noise[] = []): Record<string, Tally> {
	const out: Record<string, Tally> = {};
	const at = (d: string): Tally => (out[d] ??= { right: 0, listed: 0, folded: 0, silent: 0, unoffered: 0, noise: 0 });
	for (const t of traps) {
		const x = at(t.direction);
		x[t.outcome]++;
		if ((t.outcome === 'listed' || t.outcome === 'folded') && !t.offered) x.unoffered++;
	}
	for (const n of noise) at(n.direction).noise++;
	return out;
}

// The per-item record (tests/fixtures/pitfall-results.tsv): every trap not right by default and every
// noise line, one per row, sorted; the traps right by default are the rest.
export function resultRows(score: { traps: readonly Trap[]; noise: readonly Noise[] }): string[] {
	const rows = [
		...score.traps.filter(t => t.outcome !== 'right').map(t => [`${t.file}:${t.line}`, t.direction, `trap ${t.trap}`, t.outcome + (t.offered ? '' : ' unoffered'), `${t.got} want ${t.want}`].join('\t')),
		...score.noise.map(n => [`${n.file}:${n.line}`, n.direction, `at ${n.start}`, 'noise', n.choices.join('/')].join('\t')),
	];
	return rows.sort();
}
