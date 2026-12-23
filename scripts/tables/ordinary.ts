// The ordinary words Simplified text is cut by (src/core/cut.ts): those of ICU's word list written with
// Simplified characters, short and common enough to matter, with what our cues add and leave out, and
// the words of our own corrections. A cost is ICU's: the lower, the commoner.

import type { Cues } from '../../src/core/cues.ts';
import { OWN_WORDS, UNKNOWN } from '../../src/core/cut.ts';
import type { Read } from './layers.ts';

export const ICU = 'third_party/icu/cjdict.txt';
const LONGEST = 4;
const RAREST = 135;
// What a word costs that our cues add.
const ADDED = 90;

const HAN = /^\p{Script=Han}+$/u;

export function ordinaryWords(read: Read, cues: Cues, simplified: (word: string) => boolean, own: ReadonlyMap<string, Iterable<string>>): string {
	const [particles, whole, numerals, not] = ['particle-end', 'whole-with-particle', 'numeral', 'not-a-word'].map(list => cues.set(list)) as [ReadonlySet<string>, ReadonlySet<string>, ReadonlySet<string>, ReadonlySet<string>];
	const costs = new Map<string, number>();
	for (const line of read(ICU).split('\n')) {
		const [word = '', cost] = line.trim().split('\t');
		if (cost === undefined || !HAN.test(word) || !simplified(word)) continue;
		const chars = [...word];
		if (chars.length === 1 && Number(cost) >= UNKNOWN) continue;
		if (chars.length > 1) {
			if (chars.length > LONGEST || Number(cost) > RAREST || not.has(word) || chars.slice(-2).every(c => numerals.has(c))) continue;
			// A verb and its particle are two words (做|了): as one they would claim what follows.
			if (chars.length === 2 && particles.has(chars[1]!) && !whole.has(word)) continue;
		}
		costs.set(word, Number(cost));
	}
	for (const word of cues.set('also-a-word')) costs.set(word, ADDED);
	const rows = new Map<number | string, string[]>();
	for (const [word, cost] of [...costs].sort(([, a], [, b]) => a - b)) rows.set(cost, [...(rows.get(cost) ?? []), word]);
	for (const [target, words] of own) rows.set(OWN_WORDS + target, [...new Set(words)]);
	return [...rows].map(([cost, words]) => `${cost}\t${words.sort().join(' ')}\n`).join('');
}
