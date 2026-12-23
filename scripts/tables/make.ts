// The tables the plugin converts by (src/data/tables), from the dictionaries and our corrections: every
// word and character of a route's dictionaries, as each target writes it.
//
//   node scripts/tables/make.ts [--check]
//
// With --check nothing is written: exits non-zero where a table is not what the dictionaries and
// corrections now give (tests/structure.test.ts does the same). Run it after a change to
// corrections.tsv: every row that changes is a word some target writes otherwise, to be looked at.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Cues } from '../../src/core/cues.ts';
import { parseScriptTable } from '../../src/core/detect.ts';
import { cellText, Table } from '../../src/core/table.ts';
import type { Taken, TableRow } from '../../src/core/table.ts';
import { AFTER_JAPANESE as AFTER, CUES, NO_ROW, ORDINARY, RULES, SCRIPTS, TARGETS, WORDS } from '../../src/core/tables.ts';
import { general, standardOf } from './general.ts';
import type { Regional } from './general.ts';
import { AFTER_JAPANESE, Layers, REGIONAL, ROUTES } from './layers.ts';
import type { From, Read, Route, Source, Target } from './layers.ts';
import { asCommon, asModern, japaneseForms } from './japanese.ts';
import type { JapaneseForms } from './japanese.ts';
import { ordinaryWords } from './ordinary.ts';
import { CORRECTIONS, parseRows, rowsOf } from './rows.ts';
import type { Row } from './rows.ts';
import { regionalPhrases, scriptTable } from './scripts.ts';
import { foreignTo, rules } from './targets.ts';
import { cellOf, glossIn, lateWords, write } from './words.ts';
import type { Cell, CellPlace } from './words.ts';

export type Column = Map<string, TableRow>;

// The rows of a column. `finish` is what the target does after its dictionaries; `more` are words of
// other lists it goes by, kept where they change something; `holds` tells which words of its own list
// stand; `after` is what reads the column's result again.
export function columnOf(route: Route, { finish = (_, cell) => cell, more = [], guards = [], after, holds }: { finish?: (word: string, cell: Cell) => Cell; more?: Iterable<string>; guards?: readonly string[]; after?: Route; holds?: (word: string) => boolean } = {}): Column {
	const rows: Column = new Map();
	const make = (word: string, claims: boolean, yields = false): TableRow => {
		const { out, places } = finish(word, cellOf(route, word, after?.layers));
		return { out: [...out], places, claims, yields, gloss: glossIn(route.layers[0]!.listing.get(word)?.gloss ?? '', f => write([...route.layers.slice(1), ...(after?.layers ?? [])], f)) };
	};
	const [first, ...later] = route.layers;
	for (const word of first!.forms.keys()) if (!holds || holds(word)) rows.set(word, make(word, route.compares));
	for (const layer of later) for (const word of layer.forms.keys()) if ([...word].length === 1 && !rows.has(word)) rows.set(word, make(word, false));
	for (const word of lateWords(route)) rows.set(word, make(word, false, true));
	for (const word of guards) rows.set(word, make(word, false));
	const extra = [...new Set(more)].filter(w => !rows.has(w)).sort((a, b) => [...a].length - [...b].length || (a < b ? -1 : 1));
	const table = new Table(rows);
	for (const word of extra) {
		const row = make(word, false);
		const chars = [...word];
		const now = table.take(chars);
		if (now.flatMap(t => t.row?.out ?? chars.slice(t.start, t.end)).join('') === row.out.join('') && JSON.stringify(placesIn(now)) === JSON.stringify(row.places)) continue;
		rows.set(word, row);
		table.set(word, row);
	}
	return rows;
}

// The places of the rows a text is read by, in the text.
const placesIn = (taken: readonly Taken[]): CellPlace[] => taken.flatMap(t => (t.row?.places ?? []).map(p => ({ ...p, forms: [...p.forms], start: p.start + t.start, end: p.end + t.start })));
const same = (p: CellPlace, q: CellPlace): boolean => p.start === q.start && p.end === q.end && p.forms.join() === q.forms.join() && p.asked === q.asked;

// Two words with characters in common, run together (哀凄, 凄凉: 哀凄凉), for where the second decides.
function joins(left: Iterable<string>, right: Iterable<string>): Set<string> {
	const starts = new Map<string, string[]>();
	for (const w of right) [...w].slice(0, -1).reduce((start, c) => { const s = start + c; starts.set(s, [...(starts.get(s) ?? []), w]); return s; }, '');
	const out = new Set<string>();
	for (const w of left) [...w].forEach((_, i, cs) => { if (i > 0) for (const r of starts.get(cs.slice(i).join('')) ?? []) out.add(cs.slice(0, i).join('') + r); });
	return out;
}

const memo = <T>(make: (word: string) => T): ((word: string) => T) => {
	const made = new Map<string, T>();
	return word => {
		let v = made.get(word);
		if (!v) made.set(word, (v = make(word)));
		return v;
	};
};

export function columns(layers: Layers, corrections: readonly Row[], japanese: JapaneseForms, foreign: ReadonlySet<string>): Map<string, { rows: Column; route: Route }> {
	const out = new Map<string, { rows: Column; route: Route }>();
	const route = (from: From, target: Target): Route => layers.route(ROUTES[from][target]!);
	const standard = standardOf(corrections);
	const own = new Set([...layers.dictionary('third_party/opencc/dictionary/STCharacters.txt')].filter(([k, forms]) => forms.includes(k)).map(([k]) => k));
	const whole = (from: From, target: Target): Route => layers.route([...ROUTES[from][target]!, ...(from === 'j' ? [AFTER_JAPANESE[target]!] : [])]);
	const regions = Object.fromEntries((['s', 't', 'j'] as const).map(from => {
		const both = [whole(from, 'tw'), whole(from, 'hk')] as const;
		const read = memo((word: string): Regional => ({ tw: cellOf(both[0], word), hk: cellOf(both[1], word) }));
		return [from, { read, words: both.flatMap(r => [...[...r.layers[0]!.forms.keys()].filter(w => [...w].length > 1), ...lateWords(r)]) }];
	}));
	const toGeneral = (from: From) => (word: string, cell: Cell): Cell => general(standard, { simplified: from === 's', regions: regions[from]!.read, fromSimplified: regions['s']!.read, own }, word, cell);
	const about = (w: string): boolean => [...w].some(c => standard.chars.has(c));
	const inSimplified = regions['s']!.words.filter(about);
	const wordsOf = (from: From): string[] => [...standard.chars.keys(), ...[...standard.only.values()].flat().map(w => w.join('')), ...regions[from]!.words, ...(from === 's' ? standard.words.map(w => w.word.join('')) : inSimplified)];
	// The general standard's own list has words that only keep what the regions decide (情采). In Simplified
	// text such a word stands only where the regions have it too: 酌情|采取, not 情采|取.
	const standardRows = (from: 's' | 't', r: Route): Parameters<typeof columnOf>[1] => {
		const known = new Set(regions[from]!.words);
		const forms = r.layers[0]!.forms;
		const crossing = new Set<string>();
		for (const w of forms.keys()) [...w].forEach((_, i, cs) => { if (i > 0 && cs.slice(i).some(c => standard.chars.has(c))) crossing.add(cs.slice(0, i).join('')); });
		const plain = (w: string): boolean => [...w].every(c => standard.chars.has(c) || (forms.get(c)?.length ?? 1) === 1);
		// Words of the regions that keep a word of the standard's own list from such a character (提交|并, not
		// 提|交并) stand too; and a word the dictionary decides may begin in another (哀|凄凉).
		const guards = from === 't' ? [] : regions['s']!.words.filter(w => !forms.has(w) && [...w].some((_, i) => i > 0 && crossing.has([...w].slice(i).join(''))));
		const begun = from === 't' ? [] : joins(forms.keys(), standard.words.map(w => w.word.join('')));
		return { finish: toGeneral(from), more: [...wordsOf(from), ...begun], guards, holds: w => from === 't' || [...w].length === 1 || known.has(w) || !plain(w) || ![...w].some(c => standard.chars.has(c)) };
	};
	// A Simplified character Japanese uses in common writing (栖) is written so for Simplified text only: in
	// Traditional text it is a stray, written as its Traditional form (棲).
	const simplified = layers.route(ROUTES.s.jp!);
	// The words the common writing changes: a word our rows decide may begin in one (緊|繫在).
	const rewritten = [...simplified.layers[0]!.forms.keys()].filter(w => [...w].length > 1 && [...w].some((c, i) => japanese.common.has(c) && [...cellOf(simplified, w).out][i] !== c));
	const commonRows = (from: 's' | 't'): Parameters<typeof columnOf>[1] => ({
		finish: (word, cell) => asModern(japanese, from === 's' ? asCommon(japanese, word, cell) : foreign.has(word) ? cellOf(simplified, word) : cell),
		more: [...[...japanese.modern.keys()].filter(c => c.normalize('NFC') === c), ...(from === 's' ? [...japanese.words.keys(), ...joins(rewritten, japanese.words.keys())] : [...foreign].filter(c => japanese.common.has(c)))],
	});
	for (const [from, targets] of Object.entries(ROUTES) as [From, (typeof ROUTES)[From]][]) for (const [target, sources] of Object.entries(targets) as [Target, readonly Source[]][]) {
		const r = layers.route(sources);
		if (from === 'j' && target === 'gov') continue;
		const options = from === 'j' ? { after: layers.route([AFTER_JAPANESE[target]!]) } : target === 'gov' ? standardRows(from, r) : target === 'jp' ? commonRows(from) : {};
		out.set(from + target, { rows: columnOf(r, options), route: r });
	}
	for (const [target, source] of Object.entries(AFTER_JAPANESE) as [Target, NonNullable<(typeof AFTER_JAPANESE)[Target]>][]) {
		// What stands here is written by the first table: only the text's own characters stay as they are.
		const r = layers.route([source]);
		const plain = { ...r, pinned: new Set<string>() };
		out.set('+' + target, { rows: target === 'gov' ? columnOf(plain, standardRows('t', plain)) : columnOf(plain), route: r });
	}
	// Japanese text for the general standard: what the regions decide depends on the Japanese character
	// (岳 stays, though it is read as 嶽), so the first table writes what the second then leaves.
	const [first, both] = [route('j', 'gov'), whole('j', 'gov')];
	const second = new Table(out.get('+gov')!.rows);
	const read = columnOf(first, { after: layers.route([AFTER_JAPANESE.gov!]) });
	const table = new Table(read);
	const words = new Set([...read.keys(), ...[...standard.chars.values()].flat(), ...wordsOf('j')]);
	for (const word of [...words].sort((a, b) => [...a].length - [...b].length)) {
		const chars = [...word];
		const want = toGeneral('j')(word, cellOf(both, word));
		const taken = table.take(chars);
		const made = taken.flatMap(t => t.row?.out ?? chars.slice(t.start, t.end));
		const again = second.take(made);
		const out2 = again.flatMap(t => t.row?.out ?? made.slice(t.start, t.end));
		const [first, then] = [taken, again].map(placesIn) as [CellPlace[], CellPlace[]];
		const missing = want.places.filter(p => !then.some(q => same(p, q)));
		if (out2.join('') === want.out && JSON.stringify(first) === JSON.stringify(missing)) continue;
		const row = { out: made.map((c, i) => (out2[i] === [...want.out][i] ? c : [...want.out][i]!)), places: missing, claims: read.get(word)?.claims ?? false, yields: false, gloss: read.get(word)?.gloss ?? '' };
		read.set(word, row);
		table.set(word, row);
	}
	out.set('jgov', { rows: read, route: first });
	// Japanese text for the Japanese target: old forms and variants, the form of the text offered. A
	// compatibility ideograph is written as its unified character, or that character's common form.
	const modern: Column = new Map();
	const one = (c: string, { forms, asked, gloss }: { forms: readonly string[]; asked: boolean; gloss: string }): void => void modern.set(c, { out: [forms[0]!], places: [{ start: 0, end: 1, forms: [...forms, c], asked, gloss }], claims: true, yields: false, gloss: '' });
	for (const [c, m] of japanese.modern) one(c, m);
	for (const c of layers.dictionary('third_party/opencc/dictionary/CJK_Compatibility_Ideographs.txt').keys()) if (!modern.has(c)) one(c, japanese.modern.get(c.normalize('NFC')) ?? { forms: [c.normalize('NFC')], asked: false, gloss: '' });
	// And the words Japan respelled (decision 72: 計劃 計画), with the words that only look like one (地区|劃分).
	for (const r of rowsOf(corrections, 'jp2jp')) if (r.layer === 'word') modern.set(r.source, { out: [...r.result[0]!], places: r.result[0] === r.source ? [] : [{ start: 0, end: [...r.source].length, forms: [r.result[0]!, r.source], asked: r.doubt, gloss: r.gloss }], claims: true, yields: false, gloss: '' });
	out.set('jjp', { rows: modern, route: first });
	return out;
}

const code = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const MADE = 'Made by scripts/tables/make.ts from the OpenCC and TerryTian dictionaries (third_party, Apache License 2.0) and src/data/*; do not edit.';

// One table per script of the text, a column per target.
function wordTable(from: From, made: ReadonlyMap<string, { rows: Column }>): string {
	const targets = TARGETS.filter(t => made.has(from + t));
	const after = from === 't' ? targets.filter(t => made.has('+' + t)) : [];
	const names = [...targets, ...after.map(t => AFTER + t)];
	const columns = targets.map(t => made.get(from + t)!.rows);
	const words = [...new Set([...columns, ...after.map(t => made.get('+' + t)!.rows)].flatMap(c => [...c.keys()]))].sort(code);
	const cell = (rows: Column, w: string): string => { const row = rows.get(w); return row ? cellText(w, row) : ''; };
	const line = (w: string): string => {
		const own = columns.map(c => cell(c, w));
		return [w, ...own, ...after.map(t => { const x = cell(made.get('+' + t)!.rows, w); const base = own[targets.indexOf(t)]!; return x === base ? '' : x || NO_ROW; })].join('\t').trimEnd();
	};
	const what = { s: 'Simplified', t: 'Traditional', j: 'Japanese' }[from];
	return `# What each target writes for the words and characters of ${what} text; empty where a target has no such row (src/core/table.ts explains a cell).
${from === 't' ? `# A column ${AFTER}x is what x writes where the text was Japanese, where that differs (${NO_ROW}: no such row).\n` : from === 'j' ? '# Written as Traditional, to be read again by the Traditional table; the column jp is final.\n' : ''}# ${MADE}
word\t${names.join('\t')}
${words.map(line).join('\n')}
`;
}

// The tables and what is in them, by path.
export function make(read: Read): Map<string, string> {
	const corrections = parseRows(read(CORRECTIONS));
	const cues = new Cues(read(CUES));
	const regional = regionalPhrases(read);
	const layers = new Layers(path => (path === REGIONAL ? regional : read(path)), corrections);
	const japanese = japaneseForms(read, corrections);
	const scripts = scriptTable(layers, columnOf(layers.route(ROUTES.t.s!)), corrections, japanese, cues);
	const made = columns(layers, corrections, japanese, foreignTo('jp', layers, corrections, parseScriptTable(scripts)));
	const list = rules(layers, corrections, made, parseScriptTable(scripts), japanese, cues.one('zhu'));
	const simplify = new Table(made.get('ts')!.rows);
	const chinese = parseScriptTable(scripts);
	// The words our corrections decide for a target; the general standard goes by both regions too.
	const decided = (scheme: string): string[] => corrections.filter(r => r.layer === 'word' && r.scheme === scheme).map(r => r.source);
	const regionsOwn = new Set(decided('s2hk'));
	const own = new Map((['gov', 'tw', 'hk', 'jp'] as const).map(t => [t, [...decided(`s2${t}`), ...(t === 'gov' ? decided('s2tw').filter(w => regionsOwn.has(w)) : [])].filter(w => made.get(`s${t}`)!.rows.has(w))]));
	return new Map([
		...(['s', 't', 'j'] as const).map(from => [WORDS[from], wordTable(from, made)] as const),
		[ORDINARY, `# Ordinary words, to cut Simplified text by: a cost, the lower the commoner, and its words (src/core/cut.ts).\n# Made by scripts/tables/make.ts from ICU's word list (third_party/icu), src/data/cues.tsv and src/data/corrections.tsv; do not edit.\n${ordinaryWords(read, cues, w => (w.includes(cues.one('zhu')) || simplify.write(w) === w) && ![...w].some(c => chinese.japanese.has(c)), own)}`],
		[RULES, `# What the converter goes by beside the word tables (src/core/tables.ts). whose: a target, or a script and a target.\n# ${MADE}\nwhose\tkind\tkey\tvalue\tgloss\n${list.map(r => r.join('\t').trimEnd()).join('\n')}\n`],
		[SCRIPTS, `# What each character says about the script of a text (src/core/detect.ts, where the sets are explained).\n# ${MADE}\n${scripts}`],
	]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const root = join(import.meta.dirname, '..', '..');
	const check = process.argv.includes('--check');
	for (const [path, text] of make(path => readFileSync(join(root, path), 'utf8'))) {
		const file = join(root, path);
		const same = existsSync(file) && readFileSync(file, 'utf8') === text;
		if (!same && check) process.exitCode = 1;
		else if (!same) writeFileSync(file, text);
		console.log(`${path}: ${text.split('\n').length - 1} lines, ${same ? 'unchanged' : check ? 'out of date' : 'written'}`);
	}
}
