// What may be written wrong in text already converted (方案「核对表」): the converter is sure of these words, so
// it does not ask, but on official texts it has written them wrong. Which words, and how often, is measured
// (src/data/review, a file per target): nothing here judges by how sure the converter is.

import { isHan } from './han.ts';
import { unique } from './place.ts';
import type { Place } from './place.ts';

// How often a word is written wrong, per thousand, and the forms it may have instead.
interface Entry {
	rate: number;
	others: readonly string[];
}

// A place to look over: the form it has now first, then the others.
export interface Doubt extends Place {
	rate: number;
}

// From one wrong in a hundred.
const LISTED = 10;
// The forms shown for a word the texts do not have.
const MOST = 5;

export class Review {
	private readonly words = new Map<string, Entry>();
	private readonly chars = new Map<string, Entry>();

	constructor(text: string) {
		for (const line of text.split('\n')) {
			if (!line || line.startsWith('#')) continue;
			const [kind, source, form, rate, others = ''] = line.split('\t');
			(kind === 'w' ? this.words : this.chars).set(`${source}\t${form}`, { rate: Number(rate), others: others.split(' ').filter(Boolean) });
		}
	}

	// A word as Simplified text has it, and as it is written: null where it need not be looked at.
	of(source: readonly string[], form: readonly string[]): Entry | null {
		const written = form.join('');
		const word = this.words.get(`${source.join('')}\t${written}`);
		if (word) return word.rate < LISTED ? null : word;
		const others: string[] = [];
		let rate = 0;
		// A shorter word in it that was measured goes by that measure (克制 in 他克制), the rest by its characters.
		for (let i = 0; i < source.length; ) {
			let end = source.length;
			let found: Entry | undefined;
			for (; end > i && !found; end--) found = (end > i + 1 ? this.words : this.chars).get(`${source.slice(i, end).join('')}\t${form.slice(i, end).join('')}`);
			const to = found ? end + 1 : i + 1;
			if (found) {
				rate = Math.max(rate, found.rate);
				for (const other of found.others) others.push([...form.slice(0, i), other, ...form.slice(to)].join(''));
			}
			i = to;
		}
		return rate < LISTED || !others.length ? null : { rate, others: others.slice(0, MOST - 1) };
	}

	// The places of a stretch: its characters as they are, as Simplified text has them, and its words.
	places(form: readonly string[], source: readonly string[], words: ReadonlyArray<{ start: number; end: number }>): Doubt[] {
		const places: Doubt[] = [];
		const look = (start: number, end: number): void => {
			const now = form.slice(start, end);
			if (!now.some(isHan)) return;
			const found = this.of(source.slice(start, end), now);
			if (!found) return;
			const text = now.join('');
			places.push({
				start,
				end,
				source: text,
				choices: unique([text, ...found.others]),
				kind: 'multiple',
				folded: false,
				// What a character means tells its forms apart; in a word it may mislead (子云, a name).
				gloss: '',
				rate: found.rate,
			});
		};
		let at = 0;
		for (const { start, end } of words) {
			for (; at < start; at++) look(at, at + 1);
			if (start < at) continue;
			look(start, end);
			at = end;
		}
		for (; at < form.length; at++) look(at, at + 1);
		return places;
	}
}
