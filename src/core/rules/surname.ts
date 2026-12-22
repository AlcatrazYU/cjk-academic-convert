// Decision 44: a Simplified character that is itself a Traditional surname (涂 钟 范) is written as
// the surname where the text shows it is one. What shows it is in src/data/cues.tsv: a title after it
// (涂先生), or 姓 before it; and before the character, the start of the text, a character that is not
// Han or one a name may follow, so that 这种老师, 对于老师 are not read as surnames.

import type { Cues } from '../cues.ts';
import { KEPT } from '../detect.ts';
import type { Place } from '../doubt.ts';
import { isHan } from '../han.ts';
import { unique } from '../stretch.ts';
import type { Stretch } from '../stretch.ts';
import type { TargetTables } from '../target.ts';
import { held } from './holds.ts';

// The longest title is three characters.
const TITLE_REACH = 3;

// Kept text between (a link's brackets and address, decision 51) is passed over, as a reader passes
// over it: 姓[涂](…)的人 reads 姓涂的人.
export function surnameContext(cues: Cues, src: readonly string[], i: number): boolean {
	const back = (k: number): number => {
		while (src[k] === KEPT) k--;
		return k;
	};
	const b = back(i - 1);
	const last = src[b];
	if (last !== undefined && cues.set('surname-mark').has(last)) return cues.pattern('surname-mark', '', '$').test((src[back(b - 1)] ?? '') + last);
	if (last !== undefined && isHan(last) && !cues.set('surname-before').has(last)) return false;
	const after = src.slice(i + 1, i + 8).filter(c => c !== KEPT).slice(0, TITLE_REACH).join('');
	return cues.pattern('surname-title', '^').test(after);
}

// Decision 44: in a Simplified stretch, a surname in a surname context (姓涂, 涂先生) is written as
// the surname, the usual form a choice; not where a longer word decided the character.
export function surnames(t: TargetTables, st: Stretch): void {
	const rows = t.surnames();
	if (!rows.size) return;
	const { src, out } = st;
	const inContext = (i: number): boolean => surnameContext(t.cues, src, i);
	let changed = false;
	for (let i = 0; i < src.length; i++) {
		const row = rows.get(src[i]!);
		// Written as the surname already (钟教授 鍾教授): nothing to ask (decision 59).
		if (row && out[i] === row.forms[0] && inContext(i)) {
			st.places = st.places.map(q => (q.start === i && q.end === i + 1 ? { ...q, folded: true } : q));
			continue;
		}
		if (!row || out[i] === row.forms[0] || !row.forms.includes(out[i]!) || !inContext(i)) continue;
		const hold = held('surname', t, st, i);
		if (hold) {
			st.hold(i, 'surname', hold);
			continue;
		}
		st.write(i, row.forms[0]!, 'surname');
		st.places = [...st.places.filter(q => q.start !== i), { start: i, end: i + 1, source: src[i]!, choices: [...row.forms], kind: 'multiple', folded: true, gloss: row.gloss }];
		changed = true;
	}
	// Decision 53 (4): in a surname context, a character the route lists on its own, which an inherited
	// word decided without listing it (钟的 鐘的 in 姓钟的人), is listed as it would be on its own;
	// where the word lists it without the surname's forms (干的: 乾的 幹的 in 姓干的人), they are added.
	const listed = (c: string): Place | null => t.alone(st.script, c);
	for (let i = 0; i < src.length; i++) {
		if (!isHan(src[i]!) || !inContext(i)) continue;
		if (st.covered(i)) {
			const forms = rows.get(src[i]!)?.forms ?? listed(src[i]!)?.choices ?? [];
			st.places = st.places.map(q => {
				if (q.end <= i || q.start > i) return q;
				const k = i - q.start;
				const extra = forms.filter(f => !q.choices.some(c => [...c][k] === f)).map(f => [...q.choices[0]!].map((y, j) => (j === k ? f : y)).join(''));
				if (!extra.length) return q;
				changed = true;
				return { ...q, choices: [...q.choices, ...extra], folded: false };
			});
			continue;
		}
		const alone = listed(src[i]!);
		if (rows.get(src[i]!)?.forms[0] === out[i]) continue;
		if (!alone || !alone.choices.includes(out[i]!)) continue;
		st.places = [...st.places, { ...alone, start: i, end: i + 1, choices: unique([out[i]!, ...alone.choices]) }];
		changed = true;
	}
	if (changed) st.sort();
}
