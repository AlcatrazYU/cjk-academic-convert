// Sources shared by the Japanese generators (decisions 48 and 49), read from the local cache
// (CJK_CACHE, by default ~/Library/Caches/cjk-academic-convert), and the rule both apply: which
// characters Japanese writes as they are. A generator whose sources are missing says so and stops.
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';

export const CACHE = process.env.CJK_CACHE ?? join(homedir(), 'Library', 'Caches', 'cjk-academic-convert');
export const PATHS = {
	// The Joyo table (2010) with its bracketed old forms; the Jinmeiyo table (Family Register Act
	// Enforcement Regulations, Appended Table 2) with its bracketed variants.
	tables: join(CACHE, 'out', 's3-tables.json'),
	// The Hyogai glyph table (2000): print forms and simple forms.
	hyogai: join(CACHE, 'out', 'twhkjp', 'hyogai-list.json'),
	// The 1956 list of same-sound rewritings (同音の漢字による書きかえ).
	kakikae: join(CACHE, 'out', 'doon.json'),
	unihan: join(CACHE, 'downloads', 'unihan', 'extracted'),
	// Chu, Nakazawa and Kurohashi, Chinese Characters Mapping Table of Japanese, Traditional Chinese
	// and Simplified Chinese (LREC 2012).
	kyoto: join(CACHE, 'downloads', 'kyoto-mapping', 'kanji_mapping_table.txt'),
	// KANJIDIC2 (EDRDG, CC BY-SA 4.0).
	kanjidic: join(CACHE, 'downloads', 'kanjidic2', 'kanjidic2.xml.gz'),
	// MJ縮退マップ Ver.1.2.0 (IPA, CC BY-SA 2.1 JP).
	mj: join(CACHE, 'downloads', 'mj-shrink', 'extracted', 'MJShrinkMap.1.2.0.json'),
};

export function need(...files: string[]): void {
	for (const f of files) {
		if (!existsSync(f)) {
			console.error(`skipped: source not found: ${f}`);
			process.exit(0);
		}
	}
}

const cp = (u: string): string => String.fromCodePoint(parseInt(u.slice(2), 16));
const add = <K, V>(m: Map<K, Set<V>>, k: K, v: V): void => {
	let s = m.get(k);
	if (!s) m.set(k, (s = new Set()));
	s.add(v);
};

export interface Standards {
	joyoRows: Array<[string, string | null, string | null]>;
	jinmeiyo: Record<string, string | null>;
	joyo: Set<string>;
	jinmei: Set<string>;
	print: Set<string>;
	simple: Set<string>;
	// In the Joyo or Jinmeiyo table, a Hyogai print form or a Hyogai simple form.
	written(c: string): boolean;
}

export function standards(): Standards {
	const t = JSON.parse(readFileSync(PATHS.tables, 'utf8')) as { joyo: Array<[string, string | null, string | null]>; jinmeiyo: Record<string, string | null> };
	const h = JSON.parse(readFileSync(PATHS.hyogai, 'utf8')) as { std: string[]; simple: Record<string, string> };
	const joyo = new Set(t.joyo.map(r => r[0]));
	const jinmei = new Set(Object.keys(t.jinmeiyo));
	const print = new Set(h.std);
	const simple = new Set(Object.values(h.simple));
	return { joyoRows: t.joyo, jinmeiyo: t.jinmeiyo, joyo, jinmei, print, simple, written: c => joyo.has(c) || jinmei.has(c) || print.has(c) || simple.has(c) };
}

export interface Unihan {
	// z-variants and semantic variants: recorded as one character.
	variants: Map<string, Set<string>>;
	same(a: string, b: string): boolean;
	jis0208: Set<string>;
	// Forms the Joyo table allows beside its own (填 beside 塡).
	allowed: Set<string>;
	// A Simplified Chinese character: its Traditional variant is another character.
	simplified(c: string): boolean;
	// A radical or radical form standing alone (亻, 氵, 髙): every radical-stroke count has no residual strokes.
	radical(c: string): boolean;
	// A character of a Chinese standard: the Table of General Standard Chinese Characters (2013), CNS
	// 11643 planes 1 and 2 (Taiwan's standard and less common characters) or Hong Kong's sets.
	chinese(c: string): boolean;
}

export function unihan(): Unihan {
	const variants = new Map<string, Set<string>>();
	const jis0208 = new Set<string>();
	const allowed = new Set<string>();
	const traditional = new Map<string, Set<string>>();
	const radical = new Set<string>();
	const chinese = new Set<string>();
	for (const file of ['Unihan_Variants.txt', 'Unihan_IRGSources.txt', 'Unihan_OtherMappings.txt', 'Unihan_Readings.txt']) {
		for (const line of readFileSync(join(PATHS.unihan, file), 'utf8').split('\n')) {
			const m = /^(U\+[0-9A-F]+)\t(kZVariant|kSemanticVariant|kTraditionalVariant|kIRG_JSource|kIRG_TSource|kIRG_HSource|kTGHZ2013|kJoyoKanji|kRSUnicode)\t(.*)$/.exec(line);
			if (!m) continue;
			const a = cp(m[1]!);
			const v = m[3]!;
			if (m[2] === 'kTGHZ2013' || m[2] === 'kIRG_HSource' || m[2] === 'kIRG_TSource') {
				if (m[2] !== 'kIRG_TSource' || /^T[12]-/.test(v)) chinese.add(a);
			} else if (m[2] === 'kIRG_JSource') {
				if (v.startsWith('J0')) jis0208.add(a);
			} else if (m[2] === 'kJoyoKanji') {
				if (v.startsWith('U+')) allowed.add(a);
			} else if (m[2] === 'kRSUnicode') {
				if (v.split(' ').every(x => x.split('.')[1] === '0')) radical.add(a);
			} else {
				for (const x of v.split(' ')) {
					const b = cp(x.split('<')[0]!);
					if (m[2] === 'kTraditionalVariant') add(traditional, a, b);
					else {
						add(variants, a, b);
						add(variants, b, a);
					}
				}
			}
		}
	}
	return {
		variants,
		same: (a, b) => variants.get(a)?.has(b) ?? false,
		jis0208,
		allowed,
		simplified: c => [...(traditional.get(c) ?? [])].some(t => t !== c),
		radical: c => radical.has(c),
		chinese: c => chinese.has(c),
	};
}

// The Kyoto table: pairs (Traditional character, Japanese character) where the Japanese character maps
// to that one Traditional character alone, other than itself.
export function kyotoOneToOne(): Set<string> {
	const out = new Set<string>();
	for (const line of readFileSync(PATHS.kyoto, 'utf8').split('\n')) {
		const [kanji, tc] = line.trimEnd().split('\t');
		if (!kanji || !tc || [...kanji].length !== 1) continue;
		const others = tc.split(',').filter(x => x && x !== kanji && x !== 'N/A');
		if (others.length === 1 && [...others[0]!].length === 1) out.add(others[0]! + kanji);
	}
	return out;
}

// The 1956 rewritings, as character pairs: the words aligned character by character.
export function rewritings(): Set<string> {
	const out = new Set<string>();
	for (const [from, to] of (JSON.parse(readFileSync(PATHS.kakikae, 'utf8')) as { pairs: Array<[string, string]> }).pairs) {
		const a = [...from], b = [...to];
		if (a.length !== b.length) continue;
		for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) out.add(a[i]! + b[i]!);
	}
	return out;
}

export interface Kanjidic {
	// Cross-references to another kanji "usually regarded as a variant" (JIS and UCS codes).
	variants: Map<string, Set<string>>;
	// Japanese readings, on and kun, in hiragana without okurigana.
	readings: Map<string, Set<string>>;
}

export function kanjidic(): Kanjidic {
	const xml = gunzipSync(readFileSync(PATHS.kanjidic)).toString('utf8');
	const code = new Map<string, string>();
	const refs: Array<[string, string, string]> = [];
	const readings = new Map<string, Set<string>>();
	const hira = (s: string) => s.replace(/[\u30a1-\u30f6]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
	for (const block of xml.split('<character>').slice(1)) {
		const lit = /<literal>([^<]+)<\/literal>/.exec(block)?.[1];
		if (!lit) continue;
		for (const m of block.matchAll(/<cp_value cp_type="(\w+)">([^<]+)<\/cp_value>/g)) code.set(`${m[1]}:${m[2]}`, lit);
		for (const m of block.matchAll(/<variant var_type="(jis208|jis212|jis213|ucs)">([^<]+)<\/variant>/g)) refs.push([lit, m[1]!, m[2]!]);
		const rs = new Set<string>();
		for (const m of block.matchAll(/<reading r_type="ja_(?:on|kun)"[^>]*>([^<]+)<\/reading>/g)) rs.add(hira(m[1]!.split('.')[0]!.replace(/-/g, '')));
		if (rs.size) readings.set(lit, rs);
	}
	const variants = new Map<string, Set<string>>();
	for (const [lit, type, v] of refs) {
		const y = type === 'ucs' ? String.fromCodePoint(parseInt(v, 16)) : code.get(`${type}:${v}`);
		if (!y || y === lit) continue;
		add(variants, lit, y);
		add(variants, y, lit);
	}
	return { variants, readings };
}

// MJ縮退マップ: for a character (an MJ glyph unified with one JIS X 0213 character, or encoded from the
// MJ set, Unihan kIRG_JSource JMJ), the characters it is related to, by kind:
//   S  民二5202号通知別表 正字・俗字等対照表 (Ministry of Justice: correct and vulgar forms)
//   E  民一2842号通達別表 誤字俗字・正字一覧表 (miswritten and vulgar forms: it holds miswritings too)
//   P  戸籍統一文字情報 親字・正字 (the family register characters' parent character)
//   D  辞書類等による関連字 (大漢和辞典, 日本語漢字辞典, 新大字典, 大字源, 大漢語林)
//   G  法務省告示582号別表第四 (residence cards: foreign names, Chinese characters among them)
//   R  読み・字形による類推 (inferred from reading and shape)
export function mjRelations(): Map<string, Map<string, Set<string>>> {
	const jmj = new Map<string, string>();
	for (const line of readFileSync(join(PATHS.unihan, 'Unihan_IRGSources.txt'), 'utf8').split('\n')) {
		const m = /^U\+([0-9A-F]+)\tkIRG_JSource\tJMJ-(\d+)/.exec(line);
		if (m) jmj.set('MJ' + m[2], String.fromCodePoint(parseInt(m[1]!, 16)));
	}
	type Ref = { UCS: string; 種別?: string };
	const content = (JSON.parse(readFileSync(PATHS.mj, 'utf8')) as { content: Array<Record<string, unknown>> }).content;
	const out = new Map<string, Map<string, Set<string>>>();
	for (const e of content) {
		const unified = (e['JIS包摂規準・UCS統合規則'] as Ref[] | undefined) ?? [];
		const xs = new Set<string>();
		if (unified.length === 1) xs.add(cp(unified[0]!.UCS));
		const j = jmj.get(e['MJ文字図形名'] as string);
		if (j) xs.add(j);
		if (xs.size !== 1) continue;
		const x = [...xs][0]!;
		const relate = (refs: unknown, kind: (r: Ref) => string) => {
			for (const r of (refs as Ref[] | undefined) ?? []) {
				const y = cp(r.UCS);
				if (y === x) continue;
				let m = out.get(x);
				if (!m) out.set(x, (m = new Map()));
				add(m, y, kind(r));
			}
		};
		relate(e['法務省戸籍法関連通達・通知'], r => (r.種別?.startsWith('民二5202') ? 'S' : r.種別?.startsWith('民一2842') ? 'E' : 'P'));
		relate(e['法務省告示582号別表第四'], () => 'G');
		relate(e['辞書類等による関連字'], () => 'D');
		relate(e['読み・字形による類推'], () => 'R');
	}
	return out;
}

// Why Japanese writes x as it is, beside the forms a table would write for it; '' when it does not.
export function keptAsWritten(s: Standards, u: Unihan, rewritten: Set<string>, x: string, forms: readonly string[]): string {
	if (s.written(x)) return 'a Japanese table lists it';
	if (u.allowed.has(x)) return 'the Joyo table allows it';
	if (forms.some(f => rewritten.has(x + f))) return 'a 1956 rewriting';
	if (u.jis0208.has(x) && forms.every(f => !s.joyo.has(f) && !s.jinmei.has(f))) return 'the JIS X 0208 form';
	return '';
}
