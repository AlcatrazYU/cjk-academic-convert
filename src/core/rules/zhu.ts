// 著 and 着. 著 in Traditional text becomes 着 in Simplified and general-standard Traditional, except
// where it marks authorship (decision 35, narrowed after measurement); Hong Kong and Japan write both
// (decision 63). The place stays listed either way. The characters and words it goes by are in
// src/data/cues.tsv; which characters take 着 (看著, 著急) is the near row of 著 in the corrections.
//   A. a book title follows (著《 or 著：《), unless the character before is a verb that takes 着;
//   B. a comma follows and the clause names a publisher (王力著，商務印書館), with the same exception;
//   C. the character before is 編 合 譯 原 撰;
//   D. 有 follows (他著有多部小說), with the same exception.
// 著 before a full stop, a comma alone or the line end is not kept: 接著，站著。 are far more common.

import type { Neighbours } from '../corrections.ts';
import type { Cues } from '../cues.ts';
import { KEPT } from '../detect.ts';

const NONE: Neighbours = { before: new Set(), after: new Set(), vernacular: false, today: null };

export class ZhuRule {
	readonly zhu: string;
	readonly zhe: string;
	private readonly cues: Cues;
	private readonly near: Neighbours;
	// Our words that settle their own 著, whatever stands beside: 着 in 配合著 (合著 is writing
	// together), 著 in 窮愁著書.
	private readonly words: { kept: ReadonlySet<string>; changed: ReadonlySet<string> };
	// Whether the target writes 著 where nothing beside it tells (李樂著 for Hong Kong and Japan).
	private readonly writesZhu: boolean;

	constructor(cues: Cues, near: Neighbours | undefined, words: { kept: ReadonlySet<string>; changed: ReadonlySet<string> }, writesZhu: boolean) {
		this.zhu = cues.one('zhu');
		this.zhe = cues.one('zhe');
		this.cues = cues;
		this.near = near ?? NONE;
		this.words = words;
		this.writesZhu = writesZhu;
	}

	// What the 著 at s[i] is written as, where the route writes `written`. `first` are the spans of the
	// words the route took.
	at(s: string, i: number, written: string, first: ReadonlyArray<{ from: number; to: number }>, vernacular: boolean): string {
		const inWord = (words: ReadonlySet<string>): boolean => first.some(t => t.from <= i && i < t.to && words.has(s.slice(t.from, t.to)));
		// Kept text between (a link's address, decision 51) is passed over, as a reader passes over it:
		// [王力著](…)，商務印書館 reads 王力著，商務印書館.
		const prev = s.slice(Math.max(0, i - 8), i).replaceAll(KEPT, '').slice(-1);
		const after = s.slice(i + 1, i + 40).replaceAll(KEPT, '');
		if (written === this.zhe) return !inWord(this.words.changed) && this.kept(prev, after) ? this.zhu : written;
		if (written !== this.zhu) return written;
		// 著書 and 著說 themselves are what a verb before them breaks.
		const later = inWord(this.words.kept) && !first.some(t => t.from === i);
		if (!later && this.beforeWord(prev, after)) return this.zhe;
		return this.writesZhu && !inWord(this.words.kept) && this.beside(prev, after, vernacular) ? this.zhe : written;
	}

	// Whether it marks authorship.
	private kept(prev: string, after: string): boolean {
		const next = after[0] ?? '';
		const next2 = after[1] ?? '';
		if (this.cues.set('author-before').has(prev)) return true;
		if (this.near.before.has(prev)) return false;
		if (this.cues.set('author-has').has(next)) return true;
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
	private beside(prev: string, after: string, vernacular: boolean): boolean {
		if (this.kept(prev, after)) return false;
		const next = after[0] ?? '';
		if (this.cues.set('author-has').has(prev) && this.cues.set('writing').has(next)) return false;
		return this.near.after.has(next) || (this.near.before.has(prev) && (!this.cues.set('name-or-classical').has(prev) || vernacular));
	}
}
