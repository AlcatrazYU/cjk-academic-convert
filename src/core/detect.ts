// Which script a stretch of text is written in: Japanese, Simplified or Traditional Chinese
// (方案第二稿 §3, step 2). Kana means Japanese; a character used in only one script decides; in a
// paragraph mixing Simplified and Traditional, each clause is judged on its own, so a Traditional
// quotation in Simplified text never goes through Simplified to Traditional (方案 R6).

import type { Cues } from './cues.ts';
import { HANGUL } from './forms.ts';

export type Script = 's' | 't' | 'j';

// What each character says about the script it stands in (src/data/tables/scripts.tsv, made by
// scripts/tables from the dictionaries), worked out before the plugin is built: telling the
// script of a text reads no target's dictionaries.
export interface ScriptTable {
	// Characters only Simplified Chinese uses, only Traditional Chinese uses, only Japanese uses.
	simplified: ReadonlySet<string>;
	traditional: ReadonlySet<string>;
	japanese: ReadonlySet<string>;
	// Simplified characters that a Traditional standard writes too (麽 藴 群 床): no evidence of
	// Simplified text (decision 55).
	shared: ReadonlySet<string>;
	// Modern Japanese forms (shinjitai, also those Simplified shares: 学 会 内), and the old forms
	// modern Japanese replaced (國 學 說).
	japaneseForms: ReadonlySet<string>;
	oldForms: ReadonlySet<string>;
	// The characters Japanese uses in common writing (Joyo and Jinmeiyo): 机 芸 灯 are Simplified forms
	// of other characters, and ordinary Japanese ones.
	japaneseCommon: ReadonlySet<string>;
	// Before 著 these verbs show it is the particle (坐著), and so do these words (睡不著).
	zheVerbs: ReadonlySet<string>;
	zheWords: readonly string[];
}

const TABLE_SETS = ['simplified', 'traditional', 'japanese', 'shared', 'japanese-forms', 'old-forms', 'japanese-common', 'zhe-verbs', 'zhe-words'] as const;

export function parseScriptTable(text: string): ScriptTable {
	const rows = new Map(text.split('\n').filter(line => line && !line.startsWith('#')).map(line => line.split('\t') as [string, string]));
	if (rows.size !== TABLE_SETS.length || TABLE_SETS.some(name => !rows.get(name))) throw new Error('scripts.tsv: unexpected sets');
	const chars = (name: (typeof TABLE_SETS)[number]): Set<string> => new Set(rows.get(name)!);
	return {
		simplified: chars('simplified'),
		traditional: chars('traditional'),
		japanese: chars('japanese'),
		shared: chars('shared'),
		japaneseForms: chars('japanese-forms'),
		oldForms: chars('old-forms'),
		japaneseCommon: chars('japanese-common'),
		zheVerbs: chars('zhe-verbs'),
		zheWords: rows.get('zhe-words')!.split(' '),
	};
}

// What decides the script of a text: the table, less the Simplified characters that decide nothing,
// and the words Chinese sentences are made of and Japanese never has.
export interface ScriptSets extends ScriptTable {
	chinese: RegExp;
	// Words only Japanese writes with characters Chinese has too (予約 弁当); beside hangul they are Korean (欠席이면).
	japaneseWords: RegExp;
}

export function scriptEvidence(table: ScriptTable, cues: Cues): ScriptSets {
	return { ...table, simplified: new Set([...table.simplified].filter(c => !table.shared.has(c))), chinese: cues.pattern('chinese'), japaneseWords: cues.pattern('japanese-word') };
}

// Whether text no character decides is Traditional after all: 著 after a verb (坐著, 睡不著), as
// Simplified writes 着 there.
export function writesZhu(sets: ScriptSets, cues: Cues, text: string): boolean {
	const zhu = cues.one('zhu');
	if (!text.includes(zhu)) return false;
	if (sets.zheWords.some(w => text.includes(w))) return true;
	const before = cues.set('zhe-before');
	const chars = [...text];
	return chars.some((c, i) => c === zhu && i > 0 && (sets.zheVerbs.has(chars[i - 1]!) || before.has(chars[i - 1]!)));
}

// Hiragana and katakana, without the middle dot and the long vowel mark Chinese text also uses.
const KANA = /[\u3041-\u3096\u309d\u309e\u30a1-\u30fa\u30fd\u30fe\u31f0-\u31ff\uff66-\uff9d]/u;
const KANA_RUNS = new RegExp(`${KANA.source}+`, 'gu');
const HAN = /\p{Script=Han}/u;
// Where the converter joined text around kept Markdown (a link's address, code, an HTML tag): one
// character no dictionary word holds (decision 51). The text between two of them was a piece of
// its own in the note, so it ends a clause, and it is Japanese if it is Japanese on its own.
export const KEPT = '\uFFFC';
// Clause boundaries: sentence and clause punctuation, quotation marks and brackets, kept Markdown.
const CLAUSE_END = /[。！？；，、：!?;,:「」『』“”‘’《》〈〉（）()[\]【】\uFFFC]/u;
const OPEN_QUOTE = '「『“‘';
const CLOSE_QUOTE = '」』”’';

interface Counts {
	s: number;
	t: number;
	j: number;
	kana: number;
	han: number;
	// Of s and t: forms modern Japanese also writes (学 会; 東 書), and the rest (这 书; 國 說).
	sj: number;
	tj: number;
	sx: number;
	tx: number;
	// Whether it has a word only Japanese writes, and no word only Chinese sentences have.
	word: boolean;
}

function count(sets: ScriptSets, text: string): Counts {
	const c: Counts = { s: 0, t: 0, j: 0, kana: 0, han: 0, sj: 0, tj: 0, sx: 0, tx: 0, word: sets.japaneseWords.test(text) && !sets.chinese.test(text) && !HANGUL.test(text) };
	for (const char of text) {
		if (KANA.test(char)) c.kana++;
		else if (HAN.test(char)) {
			c.han++;
			if (sets.simplified.has(char)) {
				c.s++;
				if (sets.japaneseForms.has(char)) c.sj++;
				else c.sx++;
			} else if (sets.traditional.has(char)) {
				c.t++;
				if (sets.oldForms.has(char)) c.tx++;
				else c.tj++;
			} else if (sets.japanese.has(char)) c.j++;
		}
	}
	return c;
}

// Kana decides. Without kana (titles, names, institutions; decision 42): Japanese-only forms
// outnumber the forms only Chinese writes, counting neither the Simplified forms Japanese shares
// (干渉内政: 内) nor the Traditional ones (東 書); or forms only Japanese writes together (東京大学:
// 東 is not Simplified, 学 is not Traditional), or a word only Japanese writes (予約; decision 112), with nothing
// only Chinese writes.
const isJapanese = (c: Counts): boolean =>
	(c.kana > 0 && c.kana >= 0.05 * (c.kana + c.han)) ||
	(c.j > 0 && c.j > c.sx + c.tx) ||
	((c.word || (c.sj > 0 && c.tj > 0)) && c.sx + c.tx === 0);

const lean = (c: Counts): Script | null => (c.s > c.t ? 's' : c.t > c.s ? 't' : null);

// Whether nothing in a text without kana shows it is Chinese and not Japanese: it is to be judged by what stands around it.
export function maybeJapanese(sets: ScriptSets, text: string): boolean {
	const c = count(sets, text);
	return c.han > 0 && c.kana === 0 && c.sx + c.tx === 0 && !isJapanese(c) && !sets.chinese.test(text);
}

// The script of a whole selection, or null when nothing decides it.
export function overallScript(sets: ScriptSets, text: string): Script | null {
	const c = count(sets, text);
	return isJapanese(c) ? 'j' : lean(c);
}

export interface ScriptSpan {
	// UTF-16 offsets into the text.
	from: number;
	to: number;
	script: Script;
}

export type DetectUnit = 'clause' | 'paragraph';

// For each place, the nearest value before it, else after it, among the places with the same key: one walk
// each way, as a line may have thousands of clauses.
function nearest<T>(values: ReadonlyArray<T | null>, key: (i: number) => string = () => ''): Array<T | null> {
	const found: Array<T | null> = values.map(() => null);
	const walk = (i: number, last: Map<string, T>): void => {
		found[i] ??= last.get(key(i)) ?? null;
		const value = values[i]!;
		if (value !== null) last.set(key(i), value);
	};
	const [before, after] = [new Map<string, T>(), new Map<string, T>()];
	for (let i = 0; i < values.length; i++) walk(i, before);
	for (let i = values.length - 1; i >= 0; i--) walk(i, after);
	return found;
}

// Split text into spans of one script each. `fallback` is the script assumed where nothing in the
// text decides it; `chinese` the one assumed for the Chinese part of a line that quotes Japanese, where nothing in
// the text tells (「ありがとう」以后，他才回家: the whole selection counts as Japanese, this part of it does not).
// Adjacent spans of the same script are joined.
export function detectScripts(sets: ScriptSets, text: string, fallback: Script, unit: DetectUnit = 'clause', chinese: Script = fallback): ScriptSpan[] {
	const whole = lean(count(sets, text)) ?? fallback;
	// What each line decides on its own. A line nothing decides goes with the nearest line that is
	// decided, before it, else after it (a heading of two characters goes with the text under it,
	// Japanese included), else with the whole text.
	const lines = text.split('\n');
	const counts = lines.map(line => count(sets, line));
	const quotes = counts.some(isJapanese);
	const own = lines.map((line, i): Script | null => {
		const c = counts[i]!;
		// Beside Japanese, a line of characters Japanese has too shows nothing (a heading of two characters; decision 112).
		return isJapanese(c) ? 'j' : quotes && c.sx + c.tx === 0 && !sets.chinese.test(line) ? null : lean(c);
	});
	const nearLine = nearest(own);
	const nearChinese = nearest(own.map(script => (script === 'j' ? null : script)));
	const spans: ScriptSpan[] = [];
	const push = (from: number, to: number, script: Script): void => {
		if (to <= from) return;
		const last = spans[spans.length - 1];
		if (last && last.script === script && last.to === from) last.to = to;
		else spans.push({ from, to, script });
	};
	let at = 0;
	for (const [index, line] of lines.entries()) {
		const from = at;
		const to = at + line.length;
		at = to + 1;
		const c = counts[index]!;
		if (quotes && own[index] === null && nearLine[index] === 'j' && c.sx + c.tx === 0) {
			push(from, Math.min(at, text.length), 'j');
			continue;
		}
		// A line joined around kept Markdown is judged piece by piece (decision 51), as the pieces were
		// before they were joined: a Japanese piece is Japanese; a piece with characters only Chinese
		// writes is Chinese, whatever the line; the rest go with the nearest piece that is decided.
		const lineJapanese = isJapanese(c);
		const japanese = japanesePieces(sets, text, from, to, lineJapanese);
		if (japanese === 'all') {
			push(from, Math.min(at, text.length), 'j');
			continue;
		}
		// What is left of a Japanese line here is Chinese.
		const paragraph = lean(c) ?? (lineJapanese ? nearChinese[index] ?? lean(count(sets, text)) ?? chinese : nearLine[index] ?? whole);
		if (unit === 'paragraph') {
			push(from, Math.min(at, text.length), lineJapanese ? 'j' : paragraph);
			continue;
		}
		const clauses = splitClauses(text, from, to).map(cl => ({ ...cl, script: null as Script | null }));
		// A clause in a Japanese piece is Japanese, and decides no other clause.
		let next = 0;
		const forced = clauses.map(cl => {
			while (next < japanese.length && japanese[next]![1] < cl.to) next++;
			return next < japanese.length && cl.from >= japanese[next]![0];
		});
		clauses.forEach((cl, i) => {
			cl.script = forced[i] ? 'j' : lean(count(sets, text.slice(cl.from, cl.to)));
		});
		// An undecided clause goes with the nearest decided clause before it, else after it, on the
		// same side of the quotation marks: first within its own piece of a joined line, then across
		// pieces (decision 51); else with the paragraph.
		const decided = clauses.map((cl, i) => (forced[i] ? null : cl.script));
		let pieces = 0;
		const piece = clauses.map(cl => {
			const at = pieces;
			for (let i = cl.from; i < cl.to; i++) if (text[i] === KEPT) pieces++;
			return at;
		});
		const within = nearest(decided, i => `${piece[i]} ${clauses[i]!.quoted}`);
		const across = nearest(decided, i => `${clauses[i]!.quoted}`);
		clauses.forEach((cl, i) => {
			cl.script ??= within[i] ?? across[i] ?? paragraph;
		});
		for (const cl of clauses) push(cl.from, cl.to, cl.script!);
		push(to, Math.min(at, text.length), clauses[clauses.length - 1]?.script ?? paragraph);
	}
	return spans;
}

// The parts of text[from, to) that are Japanese; 'all' when the whole line is. The line is judged by
// its pieces between kept Markdown (decision 51), and a piece with kana by its clauses (decision 62):
// 老师说「ありがとう」以后，心里很高兴 is a Chinese sentence quoting Japanese, not a Japanese one.
// A piece is Japanese on its own, or Chinese if it holds a character only Chinese writes (这 國); a
// piece that is neither (貸出, 目次) goes with the nearest piece that is, before it, else after it, else
// with the line.
function japanesePieces(sets: ScriptSets, text: string, from: number, to: number, lineJapanese: boolean): Array<[number, number]> | 'all' {
	const line = text.slice(from, to);
	if (!lineJapanese && !line.includes(KEPT)) return [];
	const pieces: Array<{ from: number; to: number; japanese: boolean | null }> = [];
	let start = from;
	for (const piece of line.split(KEPT)) {
		const end = Math.min(start + piece.length + 1, to);
		const c = count(sets, piece);
		pieces.push({ from: start, to: end, japanese: isJapanese(c) ? true : c.sx + c.tx > 0 ? false : null });
		start = end;
	}
	const near = nearest(pieces.map(p => p.japanese));
	pieces.forEach((p, i) => {
		p.japanese ??= near[i] ?? lineJapanese;
	});
	const found = pieces.filter(p => p.japanese).flatMap(p => japaneseClauses(sets, text, p.from, p.to));
	return found.length === 1 && found[0]![0] === from && found[0]![1] === to ? 'all' : found.reduce((n, [a, b]) => n + b - a, 0) === to - from ? 'all' : found;
}

// The clauses of a Japanese piece that are Japanese: all of them, unless one shows it is Chinese. A
// clause is Chinese if it holds a character only Chinese writes and Japanese does not commonly use
// (这 说, not 机), or a word only Chinese sentences have (很 你 吗); with kana in it, only such a
// word, or two different Simplified characters and more of them than stretches of kana, show it: 樱が咲く
// is Japanese, so is a clause with a form only Japanese writes (帰 実), and so is annotated classical Chinese (东ニ行カント欲ス). A clause that shows neither (以后)
// goes with the nearest one that does on the same side of the quotation marks, before it, else after
// it; else with the nearest one, else it is Japanese.
function japaneseClauses(sets: ScriptSets, text: string, from: number, to: number): Array<[number, number]> {
	// Without kana there is no Japanese sentence to quote: classical Chinese in Japanese forms stays whole, unless
	// it has a word only Chinese sentences have (沢田先生的面色不好，他只吃了一碗面: a Japanese name in Chinese; decision 97).
	const piece = text.slice(from, to);
	if (!KANA.test(piece) && !sets.chinese.test(piece)) return [[from, to]];
	const clauses = splitClauses(text, from, to);
	const own = clauses.map((cl): boolean | null => {
		const clause = text.slice(cl.from, cl.to);
		const simplified = new Set<string>();
		let traditional = false;
		for (const c of clause) {
			if (sets.japaneseCommon.has(c) || sets.japaneseForms.has(c)) continue;
			if (sets.simplified.has(c)) simplified.add(c);
			else if (sets.traditional.has(c) && !sets.oldForms.has(c)) traditional = true;
		}
		const kanaRuns = clause.match(KANA_RUNS)?.length ?? 0;
		if (sets.chinese.test(clause) || simplified.size > Math.max(1, kanaRuns)) return false;
		return KANA.test(clause) || [...clause].some(c => sets.japanese.has(c)) ? true : simplified.size || traditional ? false : null;
	});
	if (!own.includes(false)) return [[from, to]];
	const beside = nearest(own, i => `${clauses[i]!.quoted}`);
	const any = nearest(own);
	return clauses.filter((_, i) => own[i] ?? beside[i] ?? any[i] ?? true).map(cl => [cl.from, cl.to]);
}

// Clauses, each ending after its punctuation; a clause inside quotation marks is quoted.
function splitClauses(text: string, from: number, to: number): Array<{ from: number; to: number; quoted: boolean }> {
	const clauses: Array<{ from: number; to: number; quoted: boolean }> = [];
	let start = from;
	let depth = 0;
	let startDepth = 0;
	for (let i = from; i < to; i++) {
		const char = text[i]!;
		if (OPEN_QUOTE.includes(char)) depth++;
		else if (CLOSE_QUOTE.includes(char)) depth = Math.max(0, depth - 1);
		if (CLAUSE_END.test(char)) {
			clauses.push({ from: start, to: i + 1, quoted: startDepth > 0 });
			start = i + 1;
			startDepth = depth;
		}
	}
	if (start < to) clauses.push({ from: start, to, quoted: startDepth > 0 });
	return clauses;
}
