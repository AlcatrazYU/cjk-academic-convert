// The Japanese target's own forms: the characters common writing uses (decisions 53, 54), shinjitai
// for old forms and the common form for variants (decisions 48, 49).

import { isHan } from '../han.ts';
import { unique } from '../stretch.ts';
import type { Stretch } from '../stretch.ts';
import type { OldForm, TargetTables } from '../target.ts';
import { held } from './holds.ts';

// Decision 53 (2): Simplified text for the Japanese target. Where the source character is one Japanese
// uses in common writing (Joyo, Jinmeiyo) and the route writes one general writing does not use (覈
// for 核, 佈 for 布, 迴 for 回; decision 54: one only the Jinmeiyo table has, 註 for 注, 摺 for 折, as
// that table is for names), the source character is written, the route's folded; where the route
// lists the place, each choice is written so. A word row of the route decides first (沉淀 沈殿, 奏折
// 奏摺), and a keep row names a form of the route Japanese writes for that meaning (鬆 for 松: 骨粗鬆症).
export function japaneseCommon(t: TargetTables, st: Stretch): void {
	const japanese = t.japanese();
	if (!japanese) return;
	const { common, joyo, keptPairs: kept } = japanese;
	const { src, out } = st;
	let changed = false;
	for (let i = 0; i < out.length; i++) {
		const c = src[i]!;
		const o = out[i]!;
		if (o === c || !common.has(c) || joyo.has(o) || !isHan(o) || kept.has(c + o)) continue;
		const hold = held('jp-common', t, st, i);
		if (hold) {
			st.hold(i, 'jp-common', hold);
			continue;
		}
		st.write(i, c, 'jp-common');
		const covering = st.places.filter(q => q.start <= i && i < q.end);
		if (covering.length) {
			const swap = (choice: string, k: number): string => [...choice].map((y, j) => (j === k && y === o ? c : y)).join('');
			st.places = st.places.map(q => (covering.includes(q) ? { ...q, choices: unique([...q.choices.map(ch => swap(ch, i - q.start)), ...q.choices]) } : q));
		} else {
			st.places = [...st.places, { start: i, end: i + 1, source: c, choices: [c, o], kind: 'multiple', folded: true, gloss: '' }];
			changed = true;
		}
	}
	if (changed) st.sort();
}

// Decision 48: an old form in a Japanese stretch is written in shinjitai for the Japanese target, the
// old form folded (listed where no standard gives the form); decision 49: a variant or vulgar form
// likewise in its common form (listed where it has more than one). A compatibility ideograph is written as
// its unified character, the Unicode canonical equivalent (羽 for U+FA1E), or that character's
// shinjitai where it is itself an old form, folded too.
export function oldForms(t: TargetTables, st: Stretch): void {
	const rows = t.oldForms();
	if (!rows) return;
	if (st.script !== 'j') return commonForms(rows, st);
	const { src, out } = st;
	let changed = false;
	for (let i = 0; i < out.length; i++) {
		const c = out[i]!;
		if (c !== src[i]) continue;
		// A compatibility ideograph whose unified character is itself an old form goes on to its shinjitai.
		const unified = isHan(c) ? c.normalize('NFC') : c;
		const row = rows.get(c) ?? rows.get(unified);
		const forms = row ? row.forms : unified !== c ? [unified] : null;
		if (!forms || forms.some(f => [...f].length !== 1)) continue;
		const hold = held('oldform', t, st, i);
		if (hold) {
			st.hold(i, 'oldform', hold);
			continue;
		}
		st.write(i, forms[0]!, row?.basis ?? 'oldform');
		st.places = [...st.places, { start: i, end: i + 1, source: c, choices: [...forms, c], kind: 'multiple', folded: !row?.doubt, gloss: row?.gloss ?? '' }];
		changed = true;
	}
	if (changed) st.sort();
}

// Decision 49: the Japanese target's text is in the common forms whatever the source, so that
// converting it again changes nothing. What the route of a Chinese stretch writes or leaves (曬 for
// 晒, 綫, 窗) is written in the common form too, the route's character folded; where the route lists
// the place, each choice is written so, the route's choices kept after them. The old forms of
// decision 48 are mostly written by the route itself.
function commonForms(rows: ReadonlyMap<string, OldForm>, st: Stretch): void {
	const { src, out } = st;
	let changed = false;
	for (let i = 0; i < out.length; i++) {
		const c = out[i]!;
		const row = rows.get(c);
		if (!row || row.forms.some(f => [...f].length !== 1)) continue;
		st.write(i, row.forms[0]!, row.basis);
		const covering = st.places.filter(q => q.start <= i && i < q.end);
		if (covering.length) {
			const swap = (choice: string, k: number): string => {
				const cs = [...choice];
				const r = rows.get(cs[k]!);
				if (r) cs[k] = r.forms[0]!;
				return cs.join('');
			};
			st.places = st.places.map(q => (covering.includes(q) ? { ...q, choices: unique([...q.choices.map(ch => swap(ch, i - q.start)), ...q.choices]), folded: q.folded && !row.doubt } : q));
		} else {
			st.places = [...st.places, { start: i, end: i + 1, source: src[i]!, choices: [...row.forms, c], kind: 'multiple', folded: !row.doubt, gloss: row.gloss }];
			changed = true;
		}
	}
	if (changed) st.sort();
}
