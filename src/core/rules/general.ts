// Decision 45: the general standard's own choices, where Annex 1 gives a character only variants.

import { settledBy } from '../doubt.ts';
import type { RegionReading } from '../regions.ts';
import { unique } from '../stretch.ts';
import type { Stretch } from '../stretch.ts';
import type { TargetTables } from '../target.ts';
import { held } from './holds.ts';

// The first of words that chars spell over code point i, with its span.
const wordOver = (chars: readonly string[], i: number, words: readonly (readonly string[])[]): { word: readonly string[]; start: number; end: number } | null => {
	for (const word of words) {
		for (let start = Math.max(0, i - word.length + 1); start <= i; start++) {
			if (word.every((c, j) => chars[start + j] === c)) return { word, start, end: start + word.length };
		}
	}
	return null;
};

// Decision 45: where the general standard's route leaves such a character, it is written the way
// Taiwan and Hong Kong both write it here (決定, 關於, 合併, 并州); where they differ, the standard
// character stays if one of them writes it (峰 峯), else the form the character usually takes
// (捲煙 for 卷烟, 捲菸 and 捲煙). The regions' choices come along.
export function general(t: TargetTables, st: Stretch): void {
	const table = t.general();
	if (!table) return;
	const { chars: rows, words, only: onlyWords, regions } = table;
	const { src, out, script, source } = st;
	const at = (i: number): string => (script === 's' ? src[i]! : out[i]!);
	if (!out.some((_, i) => rows.has(at(i)))) return;
	const { tw, hk, places } = regions.read(script, source);
	// The dictionary's words first (Simplified text only: its words are Simplified).
	const decided = new Map<number, string[]>();
	if (script === 's') {
		for (const { word, forms } of words) {
			for (let s = 0; s + word.length <= src.length; s++) {
				if (!word.every((c, j) => src[s + j] === c)) continue;
				word.forEach((c, j) => { if (rows.has(c) && !decided.has(s + j)) decided.set(s + j, unique(forms.map(f => f[j]!))); });
			}
		}
	}
	// In Traditional or Japanese text a character the regions never write is a Simplified form there:
	// ask the regions' routes from Simplified (强 → 強).
	let fromS: RegionReading | null = null;
	const regional = (i: number, x: string): [string, string] => {
		if (script === 's' || src[i] !== x || t.regionsKeep(x)) return [tw[i]!, hk[i]!];
		fromS ??= regions.read('s', source);
		return [fromS.tw[i]!, fromS.hk[i]!];
	};
	const initial = st.places;
	for (let i = 0; i < src.length; i++) {
		const x = at(i);
		const forms = rows.get(x);
		// Traditional or Japanese text keeps the character only where the regions write it too (于 并 游);
		// one they never write (强 晋 却) is a mainland or Japanese form there as well.
		if (!forms) continue;
		const hold = held('general', t, st, i);
		if (hold) {
			st.hold(i, 'general', hold);
			continue;
		}
		const [a, b] = regional(i, x);
		const dict = decided.get(i);
		// Traditional or Japanese text: what both regions write as the source has it stays (古书的彊), decision 45 (4).
		const asSource = script !== 's' && src[i] !== x && a === src[i] && b === src[i];
		const form = dict ? dict[0]! : asSource ? src[i]! : a === b ? a : a !== x && b !== x && [a, b].includes(forms[0]!) ? forms[0]! : x;
		if (form === out[i] || (!dict && !asSource && a === b && !forms.includes(form))) continue;
		// Decision 58 (3): a variant written only in some words (彿 only in 彷彿) is written only where
		// the text then forms one of them; elsewhere the standard character stays, and the word both
		// regions write over it, if it is one of those words, is offered folded (仿佛: 彷彿).
		const only = onlyWords.get(form);
		if (only && !wordOver(out.map((c, k) => (k === i ? form : c)), i, only)) {
			const w = wordOver(tw, i, only);
			if (w && wordOver(hk, i, [w.word]) && !st.places.some(q => q.start < w.end && w.start < q.end)) {
				const written = out.slice(w.start, w.end).join('');
				st.places = [...st.places, { start: w.start, end: w.end, source: src.slice(w.start, w.end).join(''), choices: [written, w.word.join('')], kind: 'multiple', folded: true, gloss: '' }];
			}
			continue;
		}
		const was = out[i]!;
		st.write(i, form, 'general');
		// The regions' own choices at this character, where both list the same ones; else what they write.
		const listed = places.get(i);
		const choices = dict ? [...dict, a] : a !== b ? [a, b, x] : listed ? listed.choices.filter(c => forms.includes(c)) : [];
		// Decision 52 (3): a word's place has every choice written so at i (復決 複決, not 複决); where
		// that leaves one choice, what was written before stays a choice; one choice is not a place.
		st.places = st.places.flatMap(q => {
			if (q.end <= i || q.start > i) return [q];
			if (q.end - q.start === 1) return [];
			const k = i - q.start;
			const mapped = unique(q.choices.map(c => [...c].map((y, j) => (j === k && y === was ? form : y)).join('')));
			const choices = mapped.length > 1 ? mapped : unique([...mapped, q.choices[0]!]);
			return choices.length > 1 ? [{ ...q, choices }] : [];
		});
		const old = initial.find(q => q.start === i && q.end === i + 1);
		// A character the regions also write in Traditional text (于 姓、古义；并州) stays a choice.
		const own = unique([form, ...choices, ...(old ? old.choices.filter(c => c !== was || forms.includes(c)) : []), ...(form !== x && t.regionsKeep(x) ? [x] : [])]);
		if (own.length > 1 && !st.covered(i)) {
			const folded = listed ? !listed.asked || settledBy(t.scheme(script)!.near.get(src[i]!), src[i - 1], src[i + 1], t.cues.pattern('vernacular').test(source)) : (old?.folded ?? true);
			st.places = [...st.places, { start: i, end: i + 1, source: src[i]!, choices: own, kind: old?.kind ?? 'multiple', folded, gloss: (listed ?? old)?.gloss ?? '' }];
		}
	}
	st.sort();
}
