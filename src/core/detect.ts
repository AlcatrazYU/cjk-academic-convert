// Which script a stretch of text is written in: Japanese, Simplified or Traditional Chinese
// (方案第二稿 §3, step 2). Kana means Japanese; a character used in only one script decides; in a
// paragraph mixing Simplified and Traditional, each clause is judged on its own, so a Traditional
// quotation in Simplified text never goes through Simplified to Traditional (方案 R6).

import type { Entry } from './dictionary.ts';

export type Script = 's' | 't' | 'j';

export interface ScriptSets {
	// Characters only Simplified Chinese uses, only Traditional Chinese uses, only Japanese uses.
	simplified: ReadonlySet<string>;
	traditional: ReadonlySet<string>;
	japanese: ReadonlySet<string>;
	// Modern Japanese forms (shinjitai, also those Simplified shares: 学 会 内), and the old forms
	// modern Japanese replaced (國 學 說).
	japaneseForms: ReadonlySet<string>;
	oldForms: ReadonlySet<string>;
	// The characters Japanese uses in common writing (Joyo and Jinmeiyo): 机 芸 灯 are Simplified forms
	// of other characters, and ordinary Japanese ones. Empty where a caller does not give it.
	japaneseCommon?: ReadonlySet<string>;
}

// From OpenCC's character dictionaries. A Japanese shinjitai form counts as Japanese only when no
// Chinese dictionary (`chinese`: phrase and variant dictionaries) uses the character anywhere.
export function scriptSets(st: readonly Entry[], ts: readonly Entry[], jp: readonly Entry[], chinese: readonly (readonly Entry[])[] = []): ScriptSets {
	const onlyKeys = (entries: readonly Entry[]): Set<string> => {
		const values = new Set(entries.flatMap(([, v]) => v));
		return new Set(entries.filter(([k, v]) => !values.has(k) && !(v.length === 1 && v[0] === k)).map(([k]) => k));
	};
	const simplified = onlyKeys(st);
	const traditional = onlyKeys(ts);
	const used = new Set<string>();
	for (const entries of [st, ts, ...chinese]) {
		for (const [k, v] of entries) {
			for (const c of k) used.add(c);
			for (const x of v) for (const c of x) used.add(c);
		}
	}
	const japanese = new Set(jp.map(([k]) => k).filter(k => !used.has(k)));
	const japaneseForms = new Set(jp.map(([k]) => k));
	const oldForms = new Set(jp.flatMap(([, v]) => v).filter(c => !japaneseForms.has(c)));
	return { simplified, traditional, japanese, japaneseForms, oldForms };
}

// Hiragana and katakana, without the middle dot and the long vowel mark Chinese text also uses.
const KANA = /[\u3041-\u3096\u309d\u309e\u30a1-\u30fa\u30fd\u30fe\u31f0-\u31ff\uff66-\uff9d]/u;
const KANA_RUNS = new RegExp(`${KANA.source}+`, 'gu');
const HAN = /\p{Script=Han}/u;
// Where the converter joined text around kept Markdown (a link's address, code, an HTML tag): one
// character no dictionary word holds (decision 51). The text between two of them was a piece of
// its own in the note, so it ends a clause, and it is Japanese if it is Japanese on its own.
export const KEPT = '\uFFFC';
// Words Chinese sentences are made of and Japanese never has. 這 is left out: older Japanese writes 這入る.
// 后 is Japanese only for an empress, 里 only for a village: 然后 以后 后面 里面 are Simplified Chinese.
const CHINESE_WORDS = /[你您她吧呢啊很哪怎这吗嗎们們么麼种]|[然以之最今背]后|后[来面]|里[的面有]|[裡裏][的有]|写[着在]|[我他](?:把|在(?![レル一二三上下]))|(?<![利自])他的|(?<![自无無])我的/u;
// Clause boundaries: sentence and clause punctuation, quotation marks and brackets, kept Markdown.
const CLAUSE_END = /[。！？；，、：!?;,:「」『』“”‘’《》〈〉（）()\[\]【】\uFFFC]/u;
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
}

function count(sets: ScriptSets, text: string): Counts {
	const c: Counts = { s: 0, t: 0, j: 0, kana: 0, han: 0, sj: 0, tj: 0, sx: 0, tx: 0 };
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
// 東 is not Simplified, 学 is not Traditional) with nothing only Chinese writes.
const isJapanese = (c: Counts): boolean =>
	(c.kana > 0 && c.kana >= 0.05 * (c.kana + c.han)) ||
	(c.j > 0 && c.j > c.sx + c.tx) ||
	(c.sj > 0 && c.tj > 0 && c.sx + c.tx === 0);

const lean = (c: Counts): Script | null => (c.s > c.t ? 's' : c.t > c.s ? 't' : null);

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

// Split text into spans of one script each. `fallback` is the script assumed where nothing in the
// text decides it. Adjacent spans of the same script are joined.
export function detectScripts(sets: ScriptSets, text: string, fallback: Script, unit: DetectUnit = 'clause'): ScriptSpan[] {
	const whole = lean(count(sets, text)) ?? fallback;
	// What each line decides on its own. A line nothing decides goes with the nearest line that is
	// decided, before it, else after it (a heading of two characters goes with the text under it,
	// Japanese included), else with the whole text.
	const lines = text.split('\n');
	const own = lines.map((line): Script | null => {
		const c = count(sets, line);
		return isJapanese(c) ? 'j' : lean(c);
	});
	const nearLine = (i: number): Script | null => own.slice(0, i).reverse().find(x => x !== null) ?? own.slice(i + 1).find(x => x !== null) ?? null;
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
		const c = count(sets, line);
		// A line joined around kept Markdown is judged piece by piece (decision 51), as the pieces were
		// before they were joined: a Japanese piece is Japanese; a piece with characters only Chinese
		// writes is Chinese, whatever the line; the rest go with the nearest piece that is decided.
		const lineJapanese = isJapanese(c);
		const japanese = japanesePieces(sets, text, from, to, lineJapanese);
		if (japanese === 'all') {
			push(from, Math.min(at, text.length), 'j');
			continue;
		}
		const paragraph = lean(c) ?? nearLine(index) ?? whole;
		if (unit === 'paragraph') {
			push(from, Math.min(at, text.length), lineJapanese ? 'j' : paragraph);
			continue;
		}
		const clauses = splitClauses(text, from, to).map(cl => ({ ...cl, script: null as Script | null }));
		// A clause in a Japanese piece is Japanese, and decides no other clause.
		const forced = clauses.map(cl => japanese.some(([a, b]) => cl.from >= a && cl.to <= b));
		clauses.forEach((cl, i) => {
			cl.script = forced[i] ? 'j' : lean(count(sets, text.slice(cl.from, cl.to)));
		});
		// An undecided clause goes with the nearest decided clause before it, else after it, on the
		// same side of the quotation marks: first within its own piece of a joined line, then across
		// pieces (decision 51); else with the paragraph.
		const decided = clauses.map((cl, i) => (forced[i] ? null : cl.script));
		const piece = clauses.map(cl => [...text.slice(from, cl.from)].filter(ch => ch === KEPT).length);
		clauses.forEach((cl, i) => {
			if (cl.script) return;
			const near = (ks: number[]): Script | null => {
				const k = ks.find(x => clauses[x]!.quoted === cl.quoted && decided[x] !== null);
				return k === undefined ? null : decided[k]!;
			};
			const before = clauses.map((_, k) => k).slice(0, i).reverse();
			const after = clauses.map((_, k) => k).slice(i + 1);
			const own = (k: number): boolean => piece[k] === piece[i];
			cl.script = near(before.filter(own)) ?? near(after.filter(own)) ?? near(before) ?? near(after) ?? paragraph;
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
	const own = pieces.map(p => p.japanese);
	pieces.forEach((p, i) => {
		if (p.japanese !== null) return;
		const before = own.slice(0, i).reverse().find(x => x !== null);
		const after = own.slice(i + 1).find(x => x !== null);
		p.japanese = before ?? after ?? lineJapanese;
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
	// Without kana there is no Japanese sentence to quote: classical Chinese in Japanese forms stays whole.
	if (!KANA.test(text.slice(from, to))) return [[from, to]];
	const clauses = splitClauses(text, from, to);
	const own = clauses.map((cl): boolean | null => {
		const clause = text.slice(cl.from, cl.to);
		const simplified = new Set<string>();
		let traditional = false;
		for (const c of clause) {
			if (sets.japaneseCommon?.has(c) || sets.japaneseForms.has(c)) continue;
			if (sets.simplified.has(c)) simplified.add(c);
			else if (sets.traditional.has(c) && !sets.oldForms.has(c)) traditional = true;
		}
		const kanaRuns = clause.match(KANA_RUNS)?.length ?? 0;
		if (CHINESE_WORDS.test(clause) || simplified.size > Math.max(1, kanaRuns)) return false;
		return KANA.test(clause) || [...clause].some(c => sets.japanese.has(c)) ? true : simplified.size || traditional ? false : null;
	});
	if (!own.includes(false)) return [[from, to]];
	const nearest = (i: number, side: boolean): boolean | null => {
		const fits = (k: number): boolean => own[k] !== null && (!side || clauses[k]!.quoted === clauses[i]!.quoted);
		for (let k = i - 1; k >= 0; k--) if (fits(k)) return own[k]!;
		for (let k = i + 1; k < own.length; k++) if (fits(k)) return own[k]!;
		return null;
	};
	return clauses.filter((_, i) => own[i] ?? nearest(i, true) ?? nearest(i, false) ?? true).map(cl => [cl.from, cl.to]);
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
