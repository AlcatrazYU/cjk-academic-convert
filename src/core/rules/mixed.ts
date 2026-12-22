// One selection, one target (decisions 41 to 43): text of one script can hold characters of another,
// such as a Japanese name in a Chinese sentence. What the target's text cannot have is written as the
// table of the script it belongs to writes it in this text; so is a character the target's own table
// lacks, by its common reading, unless a word or a name keeps it.

import type { Script } from '../detect.ts';
import { unique } from '../place.ts';
import type { Place } from '../place.ts';
import { read } from '../read.ts';
import type { Written } from '../read.ts';
import type { Tables, Target } from '../tables.ts';
import { surnameContext } from './surname.ts';

const SCRIPTS: readonly Script[] = ['s', 't', 'j'];

export function mixed(tables: Tables, target: Target, script: Script, source: string, w: Written): void {
	const { foreign, common, words, surnames, japaneseKeeps } = tables.target(target);
	const { src, out } = w;
	const lacks = (c: string): boolean => script !== 's' && common.has(c);
	if (!out.some(c => foreign.has(c) || lacks(c))) return;
	const column = tables.column(target, script);
	const pinned = column?.pinned;
	const evidence = tables.scripts();
	const runs = new Map<Script, Written>();
	const as = (other: Script): Written | null => {
		const table = tables.column(target, other);
		if (!table) return null;
		let run = runs.get(other);
		if (!run) runs.set(other, (run = read(table, source)));
		return run;
	};
	const covered = (i: number): boolean => w.places.some(q => q.start <= i && i < q.end);
	const fixedBy = new Map<number, Script>();
	const added: Place[] = [];
	out.forEach((c, i) => {
		if (!foreign.has(c) || (c === src[i] && pinned?.has(c))) return;
		// A character Japanese writes is Japanese in Japanese text, not a stray Simplified one (机 is a desk);
		// a form its own table offers and the target writes still wins (群: 羣 for Hong Kong).
		if (script === 'j' && c === src[i] && japaneseKeeps.has(c)) {
			const own = w.places.find(q => q.start === i && q.end === i + 1);
			const form = own?.choices.find(f => f !== c && !foreign.has(f));
			if (!own || !form) return;
			out[i] = form;
			w.basis[i] = 'foreign';
			own.choices = unique([form, ...own.choices]);
			return;
		}
		// The script the character belongs to first, then the others.
		const own: Script = evidence.japanese.has(c) ? 'j' : evidence.simplified.has(c) ? 's' : 't';
		// Its own table writes it so (the Simplified 栖, which Japanese uses in common writing).
		if (own === script && column?.tables[0].get(c)?.out[0] === c) return;
		for (const other of unique([own, ...SCRIPTS])) {
			const form = other === script ? undefined : as(other)?.out[i];
			if (!form || form === c || form === src[i] || foreign.has(form)) continue;
			out[i] = form;
			w.basis[i] = 'foreign';
			fixedBy.set(i, other);
			break;
		}
	});
	out.forEach((c, i) => {
		if (!lacks(c) || c !== src[i] || pinned?.has(c) || covered(i)) return;
		const kept = script === 'j' ? japaneseKeeps.has(c) : inWord(words.get(c) ?? [], c, i, src, out) || (surnames.get(c)?.forms[0] === c && surnameContext(tables.cues(), src, i));
		const form = kept ? undefined : as('s')?.out[i];
		if (form && form !== c && !foreign.has(form)) {
			out[i] = form;
			w.basis[i] = 'common';
		}
		added.push({ start: i, end: i + 1, source: c, choices: out[i] === c ? [c, common.get(c)!] : [out[i]!, c], kind: 'multiple', folded: true, gloss: '' });
	});
	// What the other table offers over the characters it wrote comes along.
	for (const [other, run] of runs) for (const p of run.places) {
		const span = Array.from({ length: p.end - p.start }, (_, k) => p.start + k);
		if (!span.some(k => fixedBy.get(k) === other) || span.some(k => out[k] !== run.out[k])) continue;
		if (![...w.places, ...added].some(q => q.start < p.end && p.start < q.end)) added.push(p);
	}
	w.places = [...w.places, ...added].sort((a, b) => a.start - b.start);
}

// Whether one of the words covers position i, as the text has it or as it is written.
const inWord = (words: readonly string[], c: string, i: number, ...texts: readonly (readonly string[])[]): boolean =>
	words.some(word => {
		const cs = [...word];
		return cs.some((x, k) => x === c && i >= k && texts.some(t => cs.every((y, n) => t[i - k + n] === y)));
	});
