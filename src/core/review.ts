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
	// Another word stands across its edge, so what is said of it as a word may not hold: 藉口 in 向同事藉口罩.
	crossed?: boolean;
}

// From one wrong in a hundred.
const LISTED = 10;
// The forms shown for a word the texts do not have.
const MOST = 5;
// How often a word that gave way was the right one after all: once in 29 on texts of Taiwan, Hong Kong and Japan.
const GAVE_WAY = 30;
// How far before a word to look for what makes its first character one by itself.
const BEFORE = 3;

export class Review {
	private readonly words = new Map<string, Entry>();
	// Words the texts have often and never otherwise: listed only where another word may claim a part of them.
	private readonly right = new Set<string>();
	private readonly chars = new Map<string, Entry>();

	constructor(text: string) {
		for (const line of text.split('\n')) {
			if (!line || line.startsWith('#')) continue;
			const [kind, source, form, rate, others = ''] = line.split('\t');
			if (kind === 'r') this.right.add(`${source}\t${form}`);
			else (kind === 'w' ? this.words : this.chars).set(`${source}\t${form}`, { rate: Number(rate), others: others.split(' ').filter(Boolean) });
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

	// The places of a stretch: its characters as they are, as Simplified text has them, and its words. `crossed` tells
	// whether an ordinary word stands across the edge of one: 白发 across that of 发生 in 可怜白发生. `ends` finds what
	// makes the first character of a word one by itself: 她的发 before 生 in 她的发生得密.
	places(form: readonly string[], source: readonly string[], words: ReadonlyArray<{ start: number; end: number }>, crossed: (start: number, end: number) => boolean, ends: RegExp): Doubt[] {
		const places: Doubt[] = [];
		const look = (start: number, end: number): void => {
			const now = form.slice(start, end);
			if (!now.some(isHan)) return;
			const found = this.of(source.slice(start, end), now);
			if (!found) return;
			if (this.right.has(`${source.slice(start, end).join('')}\t${now.join('')}`) && !crossed(start, end) && !ends.test(source.slice(Math.max(0, start - BEFORE), start + 1).join(''))) return;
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

// With the words that gave way to another across their edge and left a character over (王 of 王后 in 王后来了): the cut of
// the text may be the wrong one, so the word is offered as it would be written. Where it meets a place already listed,
// the two are one place.
export function gaveWay(form: readonly string[], yielded: ReadonlyArray<{ start: number; end: number; form: string }>, places: readonly Doubt[]): Doubt[] {
	const all = [...places];
	for (const y of yielded) {
		if (form.slice(y.start, y.end).join('') === y.form) continue;
		const met = all.filter(p => p.start < y.end && y.start < p.end);
		const start = Math.min(y.start, ...met.map(p => p.start));
		const end = Math.max(y.end, ...met.map(p => p.end));
		const whole = (from: number, to: number, piece: string): string => [...form.slice(start, from), piece, ...form.slice(to, end)].join('');
		const now = form.slice(start, end).join('');
		all.splice(0, all.length, ...all.filter(p => !met.includes(p)), {
			start,
			end,
			source: now,
			choices: unique([now, whole(y.start, y.end, y.form), ...met.flatMap(p => p.choices.map(c => whole(p.start, p.end, c)))]),
			kind: 'overlap',
			folded: false,
			gloss: '',
			rate: Math.max(GAVE_WAY, ...met.map(p => p.rate)),
		});
	}
	return all;
}
