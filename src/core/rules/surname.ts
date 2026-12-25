// Decision 44: a Simplified character that is itself a Traditional surname (涂 钟 范) is written as the
// surname where the text shows it is one. What shows it is in src/data/cues.tsv: a title after it
// (涂先生; some only after characters that are mostly surnames in that place: 于总), or 姓 before it; and before the character, the start of the text, a character that is not Han
// or one a name may follow, so that 这种老师, 对于老师 are not read as surnames.
// Decision 107: after 小, 老 or 阿, what a person does shows the name (小于没说话), though the two are a word that
// means something else (小于: less than); some of it only where no word stands before (数值小于已经…).
// Decision 110: a name in full, as lists of works, notes on authors and court papers write it (于海涛，男; 主编：于国强;
// 于沛、王小明：《…》; 被告人于某).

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
	if (last !== undefined && cues.set('surname-mark').has(last)) {
		const told = (src[back(b - 1)] ?? '') + last;
		return cues.pattern('surname-mark', '', '$').test(told) && !cues.set('surname-not').has(told + src[i]!);
	}
	const from = src[i]! + src.slice(i + 1, i + 8).filter(c => c !== KEPT).slice(0, REACH).join('');
	const apart = (c: string | undefined): boolean => c === undefined || !isHan(c) || cues.set('surname-before').has(c);
	if (last !== undefined && cues.set('surname-nick').has(last)) return cues.pattern('surname-nick-does', '^.').test(from) || (apart(src[back(b - 1)]) && cues.pattern('surname-nick-begins', '^.').test(from));
	return apart(last) && cues.pattern('surname-title', '^.').test(from);
}

const HAN = '\\p{Script=Han}';
// After the names of a work's authors: its title.
const TITLE = new RegExp(`^(?:、${HAN}{2,4})*[:：][《〈]`, 'u');
const YEARS = /^ ?[(（]\d{4}/;
const REFERENCE = /[[［【〔]\d+[\]］】〕] ?$/;
const NEXT = new RegExp(`^、(${HAN}{2,3})(?!${HAN})`, 'u');
const LAST = new RegExp(`(?<!${HAN})(${HAN}{2,3})、$`, 'u');

// Whether a name in full stands at i: its surname one of those that are mostly surnames there (surname-alone), and what
// stands around tells it is a name. A word of the surname with what follows (范围), or a given name that is an
// ordinary word (于会上), is none, but for a place only names stand in.
function fullName(column: Column, src: readonly string[], i: number): boolean {
	const { cues, vocabulary } = column;
	if (!vocabulary || !cues.set('surname-alone').has(src[i]!)) return false;
	const before = src.slice(Math.max(0, i - 8), i).join('');
	const after = src.slice(i + 1, i + 40).join('');
	const apart = !before || !isHan(src[i - 1]!);
	const some = cues.one('name-some');
	if (after.startsWith(some)) {
		// 于某, 于某某: the given name is left out.
		const twice = after.startsWith(some + some);
		if (cues.set('name-not-some').has(src[i + (twice ? 3 : 2)] ?? '')) return false;
		return twice ? !vocabulary.has(src[i - 1] + src[i]!) : cues.pattern('name-person', '', '$').test(before);
	}
	if (vocabulary.has(src[i]! + src[i + 1])) return false;
	if (!apart && (!cues.set('name-before').has(src[i - 1]!) || vocabulary.has(src[i - 1]! + src[i]!))) return false;
	const isName = (word: string | undefined): boolean => word !== undefined && cues.set('surname-common').has([...word][0]!) && !vocabulary.has(word);
	const listed = REFERENCE.test(before) || cues.pattern('name-role', '', '[:：] ?$').test(before);
	for (const size of [2, 1]) {
		const given = src.slice(i + 1, i + 1 + size);
		if (given.length < size || !given.every(isHan)) continue;
		const rest = after.slice(given.join('').length);
		const ends = !isHan([...rest][0] ?? '');
		if (listed && (ends || cues.pattern('name-does', '^').test(rest))) return true;
		if (cues.set('name-not').has(given.at(-1)!) || cues.set('name-not-first').has(given[0]!) || (size > 1 && vocabulary.has(given.join('')))) continue;
		if (apart && ends && (isName(NEXT.exec(rest)?.[1]) || isName(LAST.exec(before)?.[1]))) return true;
		if (TITLE.test(rest) || cues.pattern('name-title', `^(?:、${HAN}{2,4})*`, '[:：]?[《〈]').test(rest) || cues.pattern('name-sex', '^[,，] ?').test(rest)) return true;
		if (size > 1 && (YEARS.test(rest) || cues.pattern('name-does', '^').test(rest) || cues.pattern('name-does-last', '^', `(?!${HAN})`).test(rest))) return true;
	}
	return false;
}

// In a surname context the surname is written, the usual form a choice; not where a longer word decided
// the character. A character that is no surname of ours but may be written otherwise is offered as it
// would be on its own, though a word decided it (钟的 鐘的 in 姓钟的人, decision 53 (4)).
export function surnames(rows: ReadonlyMap<string, Surname>, column: Column, w: Written): void {
	if (!rows.size) return;
	const { src, out } = w;
	const { cues } = column;
	src.forEach((c, i) => {
		if (!isHan(c)) return;
		const row = rows.get(c);
		const [surname] = row?.forms ?? [];
		if (row && out[i] !== surname && fullName(column, src, i)) {
			// Nothing else is likely: written so, whatever word it was read as (范金: 範金).
			w.places = [...w.places.filter(q => q.end <= i || q.start > i), { start: i, end: i + 1, source: c, choices: unique([surname!, out[i]!]), kind: 'multiple' as const, folded: true, gloss: row.gloss }].sort((a, b) => a.start - b.start);
			out[i] = surname!;
			w.basis[i] = 'surname';
			return;
		}
		if (!surnameContext(cues, src, i)) return;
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
