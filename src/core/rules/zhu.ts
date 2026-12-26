// 著 and 着. 著 in Traditional text becomes 着 in Simplified and general-standard Traditional, except
// where it marks authorship (decision 35, narrowed after measurement); Hong Kong and Japan write both
// (decision 63). The place stays listed either way. The characters and words it goes by are in
// src/data/cues.tsv; which characters take 着 (看著, 著急) is the near row of 著 in the corrections.
//   A. a book title follows (著《 or 著：《), unless the character before is a verb that takes 着;
//   B. a comma follows and the clause names a publisher (王力著，商務印書館), with the same exception;
//   C. the character before is 編 合 譯 原 撰;
//   D. 有 follows (他著有多部小說), with the same exception.
// 著 before a full stop, a comma alone or the line end is not kept: 接著，站著。 are far more common.
//
// More is written only where the text shows it (decision 135), else all stays as said above:
//   1. a whole word after 著 tells, before anything else is asked: 著作權, 著稱於 are 著, 批改著|作業 is 着;
//   2. a name alone between two marks, and after 著 what a list of works goes on with, is an author (錢穆著（1987）):
//      either without the other is not enough;
//   3. where 著 is written if nothing tells, more verbs show 着 (遇著, 等待著);
//   4. what is as good a reading either way (看著名畫家的展覽) stays, and is listed.

import type { Cues } from '../cues.ts';
import { KEPT } from '../detect.ts';
import type { Beside } from '../evidence.ts';
import { isHan } from '../han.ts';

const HAN = '\\p{Script=Han}';
// The last stretch of characters without a mark or a space between, and a foreign name: 馬克斯．韋伯.
const RUN = new RegExp(`(?:^|[^${HAN}．·・])(${HAN}[${HAN}．·・]{0,12})$`, 'u');
const FOREIGN = new RegExp(`^${HAN}{1,6}[．·・]${HAN}{1,6}$`, 'u');
// What a list of works goes on with after 著: the year, the title, the closing bracket after a title.
const YEAR = /^[（(]\s*\d{4}\s*[）)]/;
const TITLE = /^[，、,：:]\s*[《〈][^》〉\n]{1,40}[》〉](?=$|[\s，。,.；;（(、])/;
const TITLED = /[》〉][\s\u3000]*[（(]$/;
const AFTER_TITLE = /[》〉][\s\u3000]+$/;
const NEXT_NAME = new RegExp(`^\\s*[／/，、,；;]\\s*(${HAN}[${HAN}．·・]{1,12})`, 'u');

const NONE: Beside = { before: new Set(), after: new Set(), vernacular: false, today: null };

export class ZhuRule {
	readonly zhu: string;
	readonly zhe: string;
	private readonly cues: Cues;
	private readonly near: Beside;
	// Our words that settle their own 著, whatever stands beside: 着 in 配合著 (合著 is writing
	// together), 著 in 窮愁著書.
	private readonly words: { kept: ReadonlySet<string>; changed: ReadonlySet<string> };
	// Whether the target writes 著 where nothing beside it tells (李樂著 for Hong Kong and Japan).
	private readonly writesZhu: boolean;

	constructor(cues: Cues, near: Beside | undefined, words: { kept: ReadonlySet<string>; changed: ReadonlySet<string> }, writesZhu: boolean) {
		this.zhu = cues.one('zhu');
		this.zhe = cues.one('zhe');
		this.cues = cues;
		this.near = near ?? NONE;
		this.words = words;
		this.writesZhu = writesZhu;
	}

	// What the 著 at s[i] is written as, where the route writes `written`, and whether the other form has to be listed even
	// inside a word that has no place there (decision 135). `first` are the spans of the words the route took.
	at(s: string, i: number, written: string, first: ReadonlyArray<{ from: number; to: number }>, vernacular: boolean): { form: string; list: boolean } {
		const inWord = (words: ReadonlySet<string>): boolean => first.some(t => t.from <= i && i < t.to && words.has(s.slice(t.from, t.to)));
		// Kept text between (a link's address, decision 51) is passed over, as a reader passes over it:
		// [王力著](…)，商務印書館 reads 王力著，商務印書館.
		const before = s.slice(Math.max(0, i - 48), i).replaceAll(KEPT, '');
		const after = s.slice(i + 1, i + 60).replaceAll(KEPT, '');
		if (written !== this.zhe && written !== this.zhu) return { form: written, list: false };
		const begins = first.some(t => t.from === i);
		const usual = this.usual(before, after, written, inWord, begins, vernacular);
		// 原著, 名著 are words themselves.
		const form = this.byNextWord(before, after, !begins && inWord(this.words.kept), vernacular) ?? usual;
		return { form, list: form !== usual || this.either(before, after, form, vernacular) };
	}

	// Whether it is as good a reading the other way, though a word has it so.
	private either(before: string, after: string, form: string, vernacular: boolean): boolean {
		const prev = before.slice(-1);
		if (this.cues.pattern('zhu-or-zhe-person', '^').test(after)) return this.verbBefore(before, true);
		if (form !== this.zhu) return false;
		if (this.cues.set('author-before').has(prev)) return !isHan(after[0] ?? '') && this.cues.set('zhu-or-zhe-who').has(before.slice(-2, -1));
		if (!this.cues.set('zhu-or-zhe').has(after[0] ?? '') || this.cues.pattern('zhu-next', '^').test(after)) return false;
		return this.verbBefore(before, vernacular);
	}

	// Some of the verbs also end a name or stand before 著 in classical text: those tell in vernacular text only.
	private verbBefore(before: string, vernacular: boolean): boolean {
		const prev = before.slice(-1);
		return this.verbWord(before) || (this.takesZhe(prev) && (vernacular || !this.cues.set('name-or-classical').has(prev)));
	}

	// By the characters beside it. `begins`: a word of the route begins with it.
	private usual(before: string, after: string, written: string, inWord: (words: ReadonlySet<string>) => boolean, begins: boolean, vernacular: boolean): string {
		if (written === this.zhe) return !inWord(this.words.changed) && (this.kept(before, after) || (!this.writesZhu && this.author(before, after))) ? this.zhu : written;
		// 著書 and 著說 themselves are what a verb before them breaks.
		const later = inWord(this.words.kept) && !begins;
		if (!later && this.beforeWord(before.slice(-1), after)) return this.zhe;
		return this.writesZhu && !inWord(this.words.kept) && (this.beside(before, after, vernacular) || this.verb(before, after)) ? this.zhe : written;
	}

	// 著作權 and 著稱於 are words whatever stands before; 書包, 作業 and 名單 are what follows a verb and its 着.
	private byNextWord(before: string, after: string, ends: boolean, vernacular: boolean): string | null {
		const prev = before.slice(-1);
		if (this.cues.pattern('zhu-next', '^').test(after)) return this.zhu;
		if (this.cues.set('zhu-after').has(prev) && this.cues.pattern('zhu-closing', '^', `(?!${HAN})`).test(after) && this.cues.pattern('zhu-because', '', '[^。！？!?\\n]*$').test(before)) return this.zhu;
		// 聚合著 is not 合著.
		if (this.cues.set('author-before').has(prev) && this.verbWord(before)) return this.zhe;
		if (ends || !isHan(prev) || this.cues.set('zhe-next-not').has(prev) || this.cues.set('author-before').has(prev) || this.name(RUN.exec(before)?.[1] ?? '')) return null;
		if (this.cues.pattern('zhe-next', '^').test(after) || this.cues.pattern('zhe-next-end', '^', `(?!${HAN})`).test(after)) return this.zhe;
		return (vernacular || this.verbWord(before)) && this.cues.pattern('zhe-next-spoken', '^').test(after) ? this.zhe : null;
	}

	// Whether a stretch of characters is a name and nothing else.
	private name(run: string): boolean {
		if (FOREIGN.test(run)) return true;
		if (!this.cues.pattern('author-surname', '^', `${HAN}{1,2}$`).test(run) || this.cues.set('author-not').has(run)) return false;
		return ![...run].some(c => this.cues.set('author-not-in').has(c));
	}

	// A name alone, and what a list of works has after it.
	private author(before: string, after: string): boolean {
		const run = RUN.exec(before)?.[1];
		if (!run || !this.name(run) || this.takesZhe(run.slice(-1))) return false;
		if (!FOREIGN.test(run) && !this.cues.pattern('surname-double', '^', `${HAN}$`).test(run)) {
			if ((run.length > 2 || this.cues.set('surname-is-word').has(run[0])) && this.cues.set('author-not-last').has(run.slice(-1))) return false;
			if (this.cues.pattern('surname-begins-word', '^', `${HAN}$`).test(run)) return false;
		}
		if (YEAR.test(after) || TITLE.test(after)) return true;
		const until = before.slice(0, -run.length);
		if (TITLED.test(until) ? /^[）)]/.test(after) : AFTER_TITLE.test(until) && /^(?:$|[\n。，,])/.test(after)) return true;
		const next = NEXT_NAME.exec(after)?.[1];
		const done = next && this.cues.pattern('edited-by', '', '$').exec(next);
		return !!done && [...next.slice(0, done.index)].length > 1;
	}

	private takesZhe(c: string): boolean {
		return this.near.before.has(c) || this.cues.set('zhe-verb').has(c);
	}

	// A verb that no name ends in here: 作者李露著 may be one.
	private verbCharacter(before: string): boolean {
		return this.cues.set('zhe-verb').has(before.slice(-1)) && !this.name(RUN.exec(before)?.[1] ?? '') && !this.cues.pattern('author-surname', '', `${HAN}{1,2}$`).test(before);
	}

	// Two or three characters alone that end in a verb a pen name ends in too (曉露著，北京).
	private penName(before: string): boolean {
		const run = RUN.exec(before)?.[1] ?? '';
		return run.length > 1 && run.length < 4 && this.cues.set('zhe-verb-in-name').has(run.slice(-1)) && ![...run].some(c => this.cues.set('author-not-in').has(c));
	}

	// A verb of two characters, and not the whole of a name (陳列著).
	private verbWord(before: string): boolean {
		return this.cues.pattern('zhe-verb-word', '', '$').test(before) && !this.name(RUN.exec(before)?.[1] ?? '');
	}

	// A verb that only shows 着 where 著 is written if nothing tells.
	private verb(before: string, after: string): boolean {
		const next = after[0] ?? '';
		if (/[《〈（(／/]/.test(next) || this.cues.set('zhe-verb-not-before').has(next) || this.kept(before, after)) return false;
		// 作者李運行著， and 高興著，: a name may be a verb but for its surname, or with it.
		if (this.verbWord(before)) return isHan(next) || !(this.cues.pattern('author-surname', '', `${HAN}{2}$`).test(before) || this.cues.pattern('author-surname', '^', `${HAN}$`).test(RUN.exec(before)?.[1] ?? ''));
		if (this.verbCharacter(before)) return isHan(next) || !this.penName(before);
		return isHan(next) && !this.cues.set('zhe-verb-or-name').has(next) && this.cues.set('zhe-verb').has(before.slice(-1)) && !this.name(RUN.exec(before)?.[1] ?? '');
	}

	// Whether it marks authorship.
	private kept(before: string, after: string): boolean {
		const prev = before.slice(-1);
		const next = after[0] ?? '';
		const next2 = after[1] ?? '';
		if (this.cues.set('author-before').has(prev)) return true;
		if (this.near.before.has(prev)) return false;
		// 存在著有待解決的問題 has no author.
		if (this.cues.set('author-has').has(next)) return next2 === '《' || next2 === '〈' || this.cues.pattern('zhu-has', '^').test(after) || !(this.verbWord(before) || this.verbCharacter(before));
		if (next === '《' || next === '〈') return true;
		if ((next === '：' || next === ':') && (next2 === '《' || next2 === '〈')) return true;
		return (next === '，' || next === ',' || next === '、') && this.cues.pattern('publisher', '^[^。！？\\n]{0,14}?').test(after.slice(1));
	}

	// The other way round: a word for writing (著書, 著說, 著錄) read across a verb and its 着
	// (抱著書包, 笑著說, 帶著錄音機); after 愁, 有 and 關 it is the word (憂愁著書, 有著述, 相關著述). 著名 and
	// 著作 stay: 看著名畫家的展覽 is as good a reading.
	private beforeWord(prev: string, after: string): boolean {
		return this.near.before.has(prev) && !this.cues.set('writing-word-after').has(prev) && !this.cues.set('author-before').has(prev) && this.cues.set('writing').has(after[0] ?? '');
	}

	// Whether a character beside shows it is 着 (看著, 著急). Some of them also end an author's name or
	// stand before 著 in classical text (李樂著, 王朝著, 有著錄): those show it in vernacular text only.
	private beside(before: string, after: string, vernacular: boolean): boolean {
		if (this.kept(before, after)) return false;
		const prev = before.slice(-1);
		const next = after[0] ?? '';
		if (this.cues.set('author-has').has(prev) && this.cues.set('writing').has(next)) return false;
		return this.near.after.has(next) || (this.near.before.has(prev) && (!this.cues.set('name-or-classical').has(prev) || vernacular));
	}
}
