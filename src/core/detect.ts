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
const HAN = /\p{Script=Han}/u;
// Clause boundaries: sentence and clause punctuation, quotation marks and brackets.
const CLAUSE_END = /[。！？；，、：!?;,:「」『』“”‘’《》〈〉（）()\[\]【】]/u;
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
	const spans: ScriptSpan[] = [];
	const push = (from: number, to: number, script: Script): void => {
		if (to <= from) return;
		const last = spans[spans.length - 1];
		if (last && last.script === script && last.to === from) last.to = to;
		else spans.push({ from, to, script });
	};
	let at = 0;
	for (const line of text.split('\n')) {
		const from = at;
		const to = at + line.length;
		at = to + 1;
		const c = count(sets, line);
		if (isJapanese(c)) {
			push(from, Math.min(at, text.length), 'j');
			continue;
		}
		const paragraph = lean(c) ?? whole;
		if (unit === 'paragraph') {
			push(from, Math.min(at, text.length), paragraph);
			continue;
		}
		// Clauses, each ending after its punctuation; a clause inside quotation marks is quoted.
		const clauses: Array<{ from: number; to: number; quoted: boolean; script: Script | null }> = [];
		let start = from;
		let depth = 0;
		let startDepth = 0;
		for (let i = from; i < to; i++) {
			const char = text[i]!;
			if (OPEN_QUOTE.includes(char)) depth++;
			else if (CLOSE_QUOTE.includes(char)) depth = Math.max(0, depth - 1);
			if (CLAUSE_END.test(char)) {
				clauses.push({ from: start, to: i + 1, quoted: startDepth > 0, script: null });
				start = i + 1;
				startDepth = depth;
			}
		}
		if (start < to) clauses.push({ from: start, to, quoted: startDepth > 0, script: null });
		for (const cl of clauses) cl.script = lean(count(sets, text.slice(cl.from, cl.to)));
		// An undecided clause goes with the nearest decided clause before it, else after it, on the
		// same side of the quotation marks; else with the paragraph.
		const decided = clauses.map(cl => cl.script);
		clauses.forEach((cl, i) => {
			if (cl.script) return;
			const near = (list: typeof clauses): Script | null => list.find((x, k) => x.quoted === cl.quoted && decided[clauses.indexOf(x)] !== null && k >= 0)?.script ?? null;
			cl.script = near(clauses.slice(0, i).reverse()) ?? near(clauses.slice(i + 1)) ?? paragraph;
		});
		for (const cl of clauses) push(cl.from, cl.to, cl.script!);
		push(to, Math.min(at, text.length), clauses[clauses.length - 1]?.script ?? paragraph);
	}
	return spans;
}
