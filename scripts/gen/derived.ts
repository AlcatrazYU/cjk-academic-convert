// The tables worked out from the dictionaries and our corrections before the plugin is built, so that
// converting to one target never reads another target's rows (Internal-8, step 2):
//
//   src/data/regional-phrases.tsv  OpenCC's Simplified forms of its Hong Kong and Taiwan phrases
//   src/data/scripts.tsv           what each character says about the script of a text
//   src/data/regions.tsv           what Taiwan and Hong Kong write where the general standard follows them
//
//   node scripts/gen/derived.ts [--check]
//
// With --check nothing is written: exits non-zero where a file is not what the dictionaries and
// corrections now give (tests/structure.test.ts does the same). Run it after a change to
// corrections.tsv; a row that changes in regions.tsv is a change to a region that reaches the general
// standard, to be looked at as one.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REGIONAL_PHRASES_PATH, REGIONS_PATH, SchemeLibrary, SCRIPTS_PATH } from '../../src/core/schemes.ts';
import type { BuiltScheme, ReadData } from '../../src/core/schemes.ts';
import { triesOf } from '../../src/core/dictionary.ts';
import type { Entry, Matcher } from '../../src/core/dictionary.ts';
import type { Script } from '../../src/core/detect.ts';
import { convertRun } from '../../src/core/doubt.ts';
import type { Converted, Place } from '../../src/core/doubt.ts';
import { routeOf } from '../../src/core/target.ts';
import { readData } from '../../tests/support/data.ts';

const chars = (words: Iterable<string>): Set<string> => new Set([...words].flatMap(w => [...w]));
const keysIn = (m: Matcher): Map<string, readonly string[]> => {
	const out = new Map<string, readonly string[]>();
	for (const t of triesOf(m)) for (const [k, v] of t.entries()) if (!out.has(k)) out.set(k, v);
	return out;
};

// OpenCC's generate_st_phrases_from_regional_phrases.py: the keys of HKPhrases and TWPhrases converted
// with t2s (tofu-risk dictionary included); keys of three or more characters map back to the first
// regional key that gives them.
function regionalPhrases(lib: SchemeLibrary): string {
	const t2s = lib.plain('opencc', 't2s');
	const out = new Map<string, string>();
	for (const name of ['HKPhrases', 'TWPhrases']) {
		for (const [key] of lib.entries('opencc', name)) {
			const simplified = t2s.convert(key);
			if ([...simplified].length >= 3 && !out.has(simplified)) out.set(simplified, key);
		}
	}
	return `# OpenCC's STPhrases_GeneratedFromRegionalPhrases: the Simplified forms of its Hong Kong and Taiwan phrases (third_party/opencc,
# Apache License 2.0), as its generate_st_phrases_from_regional_phrases.py gives them. Made by scripts/gen/derived.ts; do not edit.
${[...out].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, v]) => `${k}\t${v}`).join('\n')}
`;
}

// Decisions 42 and 55. A character that is only ever a key of the Simplified-to-Traditional table is
// Simplified, one that is only ever a key of the other is Traditional. A Japanese form counts as
// Japanese only when no Chinese dictionary uses the character anywhere.
function scriptTable(lib: SchemeLibrary): string {
	const st = lib.entries('opencc', 'STCharacters');
	const ts = lib.entries('opencc', 'TSCharacters');
	const jp = lib.entries('opencc', 'JPShinjitaiCharacters');
	const onlyKeys = (entries: readonly Entry[]): string[] => {
		const values = new Set(entries.flatMap(([, v]) => v));
		return entries.filter(([k, v]) => !values.has(k) && !(v.length === 1 && v[0] === k)).map(([k]) => k);
	};
	const simplified = onlyKeys(st);
	const used = new Set<string>();
	for (const name of ['STCharacters', 'TSCharacters', 'STPhrases', 'TSPhrases', 'TWPhrases', 'HKPhrases', 'TWVariants', 'HKVariants']) {
		for (const [k, v] of lib.entries('opencc', name)) for (const c of k + v.join('')) used.add(c);
	}
	const japaneseForms = new Set(jp.map(([k]) => k));
	// The general standard's own forms that Simplified writes otherwise (麽: 么, 藴: 蕴) are no evidence
	// of Simplified, nor are the forms the Taiwan or Hong Kong standard writes as Simplified does (群 for
	// 羣, 床, 峰): 山峰下的羊群跑著 was read as Simplified. 么 and 秘 stay evidence: 么 is Simplified for
	// 麼, and Taiwan's own standard writes 祕.
	const general = chars(lib.entries('terrytian', 'TGCharacters').flatMap(([, v]) => v));
	const t2s = lib.get('t2s');
	const regional = new Set(['TWVariants', 'HKVariants'].flatMap(name => lib.entries('opencc', name).flatMap(([, v]) => v)).filter(c => c !== '么' && c !== '秘'));
	const zhu = t2s.cues.one('zhu');
	const rows: Record<string, string> = {
		simplified: simplified.join(''),
		traditional: onlyKeys(ts).join(''),
		japanese: [...japaneseForms].filter(k => !used.has(k)).join(''),
		shared: simplified.filter(c => regional.has(c) || (general.has(c) && convertRun(t2s, c).output !== c)).join(''),
		'japanese-forms': [...japaneseForms].join(''),
		'old-forms': [...new Set(jp.flatMap(([, v]) => v).filter(c => !japaneseForms.has(c)))].join(''),
		'japanese-common': [...lib.jpCommon().all].join(''),
		'zhe-verbs': [...(t2s.near.get(zhu)?.before ?? [])].join(''),
		'zhe-words': [...lib.corrections().wordsHolding('t2s', zhu).changed].join(' '),
	};
	return `# What each character says about the script of a text (src/core/detect.ts, where the sets are explained). Made by scripts/gen/derived.ts from
# the OpenCC and TerryTian character dictionaries (third_party, Apache License 2.0) and src/data/corrections.tsv; do not edit.
${Object.entries(rows).map(([name, value]) => `${name}\t${value}`).join('\n')}
`;
}

// Decision 45: per script, what Taiwan and Hong Kong write for the characters the general standard may
// write an Annex 1 character for: alone; in every word that writes them otherwise; and the words that
// only hold their place in forward maximum matching.
function regions(lib: SchemeLibrary): string {
	const { chars: general, only } = lib.corrections().general('s2gov');
	// The characters of the words the general standard writes a variant in (decision 58 (3)).
	const beside = chars([...only.values()].flat().map(w => w.join('')));
	const phrases = new Set(lib.entries('opencc', 'STPhrases').map(([k]) => k));
	const lines: string[] = [];
	for (const script of ['s', 't', 'j'] as const) {
		const asked = askedFrom(lib.get(routeOf('gov', script)!), script, general);
		const both = [routeOf('tw', script)!, routeOf('hk', script)!].map(id => {
			const scheme = lib.get(id);
			const run = (w: string): Converted => convertRun(scheme, w);
			const chain = scheme.engine.chain.map(keysIn);
			const known = chars([...chain.flatMap(m => [...m].flatMap(([k, v]) => [k, ...v])), ...asked]);
			const alone = new Map([...known].map(c => [c, run(c).output]));
			const words = new Set([...(scheme.engine.segmentation ? keysIn(scheme.engine.segmentation) : chain[0]!).keys()].filter(w => [...w].length > 1));
			const late = lateWords(chain).filter(w => !words.has(w) && run(w).output !== [...w].map(c => alone.get(c) ?? c).join(''));
			return { run, alone, words, late: new Set(late) };
		});
		const known = chars(both.flatMap(r => [...r.alone.keys()]));
		const single = [...known].filter(c => asked.has(c) || both.some(r => (r.alone.get(c) ?? c) !== c && (beside.has(r.alone.get(c)!) || beside.has(c))));
		const isSingle = new Set(single);
		const line = (w: string, written: readonly string[]): void => {
			// A place both list over one character with the same choices (read where Taiwan has the word).
			const [tw, hk] = both.map(r => placesIn(r.run(w), w, asked));
			const [place, ...more] = (written[0] === '-' ? [] : tw!).filter(p => hk!.some(q => q.start === p.start && q.choices.join() === p.choices.join()));
			if (more.length) throw new Error(`regions: two places in ${w}`);
			const offered = place ? place.choices.map(c => [...written[0]!].map((x, i) => (i === place.start ? c : x)).join('')).join(' ') : '';
			lines.push([script, w, ...written, offered, place ? (place.folded ? 'no' : 'yes') : '', place?.gloss ?? ''].join('\t').trimEnd());
		};
		for (const c of single.sort()) line(c, both.map(r => r.alone.get(c) ?? c));
		// Whether a region writes one of the characters in the word otherwise than alone, or lists it there.
		const matters = (r: (typeof both)[number], w: string): boolean => {
			const plain = [...w].map(c => (isSingle.has(c) ? r.alone.get(c)! : c));
			return (r.words.has(w) && placesIn(r.run(w), w, asked).length > 0) || [...r.run(w).output].some((o, i) => o !== plain[i] && (asked.has([...w][i]!) || beside.has(o) || beside.has(plain[i]!)));
		};
		for (const w of [...new Set(both.flatMap(r => [...r.words, ...r.late]))].sort()) {
			const has = both.map(r => r.words.has(w) || r.late.has(w));
			const word = both.some(r => r.words.has(w));
			if (script === 's' && phrases.has(w) && has.includes(false)) throw new Error(`regions: only one region has ${w}, a word of OpenCC's STPhrases`);
			if ((script === 's' && word && !phrases.has(w)) || both.some((r, i) => has[i] && matters(r, w))) line(w, both.map((r, i) => (has[i] ? r.run(w).output : '-')));
		}
	}
	return `# What Taiwan and Hong Kong write for the characters Annex 1 gives only variants for, where the general standard follows them (decision 45;
# src/core/regions.ts). from: the script of the text (s, t, j). tw, hk: the region's form, - where it has no such word. offered: the choices both
# regions list there; asked: whether they ask; gloss. Made by scripts/gen/derived.ts from the OpenCC dictionaries (third_party, Apache License
# 2.0) and src/data/corrections.tsv; do not edit.
from\tword\ttw\thk\toffered\tasked\tgloss
${lines.join('\n')}
`;
}

// The characters of the text a route of the general standard may write one of the Annex 1 characters for.
function askedFrom(gov: BuiltScheme, script: Script, general: ReadonlyMap<string, unknown>): Set<string> {
	const asked = new Set(general.keys());
	if (script !== 's') for (const m of gov.engine.chain) for (const [k, values] of keysIn(m)) for (const v of values) [...k].forEach((c, i) => { if (general.has([...v][i]!)) asked.add(c); });
	return asked;
}

// Words the second stage takes over characters the first converts one by one, as the text has them.
function lateWords(chain: ReadonlyArray<ReadonlyMap<string, readonly string[]>>): string[] {
	const [one, two] = chain;
	if (!one || !two) return [];
	const from = new Map<string, string[]>();
	for (const [k, v] of one) if ([...k].length === 1) from.set(v[0]!, [...(from.get(v[0]!) ?? []), k]);
	const sources = (c: string): string[] => [...(from.get(c) ?? []), ...(one.has(c) ? [] : [c])];
	return [...two.keys()].filter(k => [...k].length > 1).flatMap(k => [...k].reduce((made, c) => made.flatMap(w => sources(c).map(x => w + x)), ['']));
}

const placesIn = (run: Converted, w: string, asked: ReadonlySet<string>): Place[] => run.places.filter(p => p.end - p.start === 1 && asked.has([...w][p.start]!));

/** The derived files and what is in them now, by path. */
export function derived(read: ReadData): Map<string, string> {
	const made = new Map<string, string>();
	const lib = new SchemeLibrary(path => made.get(path) ?? read(path));
	made.set(REGIONAL_PHRASES_PATH, regionalPhrases(lib));
	made.set(SCRIPTS_PATH, scriptTable(lib));
	made.set(REGIONS_PATH, regions(lib));
	return made;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const root = join(import.meta.dirname, '..', '..');
	const check = process.argv.includes('--check');
	for (const [path, text] of derived(readData)) {
		const file = join(root, path);
		const same = existsSync(file) && readFileSync(file, 'utf8') === text;
		if (!same && check) process.exitCode = 1;
		else if (!same) writeFileSync(file, text);
		console.log(`${path}: ${text.split('\n').length - 1} lines, ${same ? 'unchanged' : check ? 'out of date' : 'written'}`);
	}
}
