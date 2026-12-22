// What holds a rule back (decision 46): it writes no character one of its holds applies to. One
// definition of each hold, whichever rule asks.

import type { Hold, Stretch } from '../stretch.ts';
import type { TargetTables } from '../target.ts';
import { surnameContext } from './surname.ts';

export type Rule = 'general' | 'surname' | 'foreign' | 'common' | 'oldform' | 'jp-common';

// Measured on the copy of the notes, 2026-12-21: the regions' variant held decision 42 back 6,413
// times (毀), Japanese characters held decisions 42 and 43 back about 1,000 times, words 230.
const HELD_BY: Record<Rule, readonly Hold[]> = {
	general: ['regions-write'],
	surname: ['word'],
	foreign: ['pinned', 'regional-variant'],
	common: ['pinned', 'listed', 'japanese-keep', 'word-list', 'surname-context'],
	oldform: ['listed'],
	'jp-common': ['word-row'],
};

function holds(h: Hold, t: TargetTables, st: Stretch, i: number): boolean {
	const { src, out, script } = st;
	const c = out[i]!;
	switch (h) {
		case 'pinned':
			return c === src[i] && !!t.scheme(script)?.pinned.has(c);
		case 'regions-write':
			return script !== 's' && c === src[i] && t.regionsKeep(c);
		case 'regional-variant':
			return c === src[i] && t.regionalVariant(c);
		case 'japanese-keep':
			return script === 'j' && t.japaneseKeeps().has(c);
		case 'word':
			return st.inWord(i);
		case 'word-list':
			return script !== 'j' && t.inTraditionalWord(c, i, src, out);
		case 'listed':
			return st.covered(i);
		case 'surname-context':
			return script !== 'j' && t.surnames().get(c)?.forms[0] === c && surnameContext(t.cues, src, i);
		case 'word-row':
			return wordRowCover(t, st).has(i);
	}
}

export function held(rule: Rule, t: TargetTables, st: Stretch, i: number): Hold | null {
	return HELD_BY[rule].find(h => holds(h, t, st, i)) ?? null;
}

// The positions of a stretch a word row of the route's first stage covers (map and keep rows).
const covers = new WeakMap<Stretch, Set<number>>();

function wordRowCover(t: TargetTables, st: Stretch): Set<number> {
	let cover = covers.get(st);
	if (!cover) {
		cover = new Set();
		const { src } = st;
		const words = t.japanese()?.words;
		for (let s = 0; words && s < src.length; s++) {
			for (const w of words.get(src[s]!) ?? []) if (s + w.length <= src.length && w.every((x, j) => src[s + j] === x)) w.forEach((_, j) => cover!.add(s + j));
		}
		covers.set(st, cover);
	}
	return cover;
}
