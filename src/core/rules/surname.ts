// Decision 44: a Simplified character that is itself a Traditional surname (涂 钟 范) is written as the
// surname where the text shows it is one. What shows it is in src/data/cues.tsv: a title after it
// (涂先生; some only after characters that are mostly surnames in that place: 于总), or 姓 before it; and before the character, the start of the text, a character that is not Han
// or one a name may follow, so that 这种老师, 对于老师 are not read as surnames.
// Decision 107: after 小, 老 or 阿, what a person does shows the name (小于没说话), though the two are a word that
// means something else (小于: less than); some of it only where no word stands before (数值小于已经…).

import type { Cues } from '../cues.ts';
import { KEPT } from '../detect.ts';
import { isHan } from '../han.ts';
import { unique } from '../place.ts';
import type { Place } from '../place.ts';
import { read } from '../read.ts';
import type { Column, Written } from '../read.ts';
import type { Surname } from '../tables.ts';

// The longest title is three characters, and the longest of the words for what a person does.
const REACH = 3;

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
	const from = src[i]! + src.slice(i + 1, i + 8).filter(c => c !== KEPT).slice(0, REACH).join('');
	const apart = (c: string | undefined): boolean => c === undefined || !isHan(c) || cues.set('surname-before').has(c);
	if (last !== undefined && cues.set('surname-nick').has(last)) return cues.pattern('surname-nick-does', '^.').test(from) || (apart(src[back(b - 1)]) && cues.pattern('surname-nick-begins', '^.').test(from));
	return apart(last) && cues.pattern('surname-title', '^.').test(from);
}

// In a surname context the surname is written, the usual form a choice; not where a longer word decided
// the character. A character that is no surname of ours but may be written otherwise is offered as it
// would be on its own, though a word decided it (钟的 鐘的 in 姓钟的人, decision 53 (4)).
export function surnames(rows: ReadonlyMap<string, Surname>, column: Column, w: Written): void {
	if (!rows.size) return;
	const { src, out } = w;
	const { cues } = column;
	src.forEach((c, i) => {
		if (!isHan(c) || !surnameContext(cues, src, i)) return;
		const row = rows.get(c);
		const [surname] = row?.forms ?? [];
		// The word it is with the character before (小于: less than) is the other reading, and stays a choice.
		const other = w.places.find(q => q.start < i && q.end === i + 1);
		if (row && other && out[i] !== surname) {
			out[i] = surname!;
			w.basis[i] = 'surname';
			w.places = w.places.map(q => (q === other ? { ...q, choices: unique([out.slice(q.start, q.end).join(''), ...q.choices]), folded: true } : q));
			return;
		}
		// Written as the surname already (钟教授 鍾教授): nothing to ask (decision 59).
		if (row && out[i] === surname) {
			w.places = w.places.map(q => (q.start === i && q.end === i + 1 ? { ...q, folded: true } : q));
			offer(row.forms, i);
			return;
		}
		// What stands beside a character says less than that it is a surname.
		if (row && (row.forms.includes(out[i]!) || w.basis[i] === 'beside') && !w.places.some(q => q.start <= i && i < q.end && q.end - q.start > 1)) {
			out[i] = surname!;
			w.basis[i] = 'surname';
			w.places = [...w.places.filter(q => q.start !== i), { start: i, end: i + 1, source: c, choices: [...row.forms], kind: 'multiple' as const, folded: true, gloss: row.gloss }];
			return;
		}
		const single = read(column, c);
		const alone: Place | undefined = single.places.find(q => q.end === 1);
		// A name is not told by the rest of the sentence: as the tables write it (周先生每週: 周).
		if (!row && w.basis[i] === 'beside' && alone?.choices.includes(out[i]!)) out[i] = single.out[0]!;
		if (w.places.some(q => q.start <= i && i < q.end)) offer(row?.forms ?? alone?.choices ?? [], i);
		else if (alone?.choices.includes(out[i]!)) w.places = [...w.places, { ...alone, start: i, end: i + 1, choices: unique([out[i]!, ...alone.choices]) }];
	});
	w.places.sort((a, b) => a.start - b.start);

	// A place of a word gets the forms it lacks at i.
	function offer(forms: readonly string[], i: number): void {
		w.places = w.places.map(q => {
			if (q.end <= i || q.start > i) return q;
			const k = i - q.start;
			const extra = forms.filter(f => !q.choices.some(c => [...c][k] === f)).map(f => [...q.choices[0]!].map((y, j) => (j === k ? f : y)).join(''));
			return extra.length ? { ...q, choices: [...q.choices, ...extra], folded: false } : q;
		});
	}
}
