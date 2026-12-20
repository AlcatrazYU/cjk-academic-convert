// Scores the conversion against the pitfall corpus (tests/corpus/pitfalls, decision 34).
//
// Corpus lines: source<TAB>answers<TAB>basis[<TAB>note]. Trap characters in the source are wrapped
// in 〔〕. answers: groups separated by " | ", each "dirs=answer,answer,..." (one answer per 〔〕 span,
// in order); dirs joined by "+", and "s2t" stands for s2gov+s2oc+s2tw+s2hk. An answer may list
// alternatives with "/". Every trap is right by default, wrong but listed for confirmation, or
// silently wrong.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseDictionary } from '../../src/core/dictionary.ts';
import { convertRun } from '../../src/core/doubt.ts';
import { SchemeLibrary } from '../../src/core/schemes.ts';
import type { SchemeId } from '../../src/core/schemes.ts';
import { readData } from './data.ts';

const DIR = join(import.meta.dirname, '..', 'corpus', 'pitfalls');

// Corpus direction names and the schemes they test.
export const DIRECTIONS: Record<string, SchemeId> = { s2gov: 's2gov', s2oc: 's2t', s2tw: 's2tw', s2hk: 's2hk', t2s: 't2s', t2gov: 't2gov' };
const FAMILY: Record<string, string[]> = { s2t: ['s2gov', 's2oc', 's2tw', 's2hk'] };
// Directions scored on the exact characters; elsewhere a Taiwan or Hong Kong variant of the answer counts.
const STRICT = new Set(['s2gov', 't2gov', 't2s']);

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

function variantTable(): Map<string, Set<string>> {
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
	return eq;
}

export function scorePitfalls(lib = new SchemeLibrary(readData)): Trap[] {
	const eq = variantTable();
	const same = (got: string, alts: string[], strict: boolean): boolean =>
		alts.some(a => a === got || (!strict && cps(a).length === cps(got).length && cps(a).every((c, i) => c === cps(got)[i] || eq.get(c)?.has(cps(got)[i]!))));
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
					for (const direction of FAMILY[d0] ?? [d0]) {
						const id = DIRECTIONS[direction];
						if (!id) throw new Error(`${file}:${i + 1}: unknown direction ${direction}`);
						const { output, places } = convertRun(lib.get(id), plain);
						const out = cps(output);
						spans.forEach(([a, n], k) => {
							const got = out.slice(a, a + n).join('');
							const alts = wants[k]!.split('/');
							const base = { file, line: i + 1, direction, source: raw, got, want: wants[k]! };
							if (same(got, alts, STRICT.has(direction))) {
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
