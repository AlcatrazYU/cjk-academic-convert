// What tells the forms of a place apart (decision 90), for the window that lists them. Forms that mean the same
// say so, and which one official writing has; the others show ordinary words with them, as the target writes
// them. Nothing here is asked for a conversion.

import { isHan } from './han.ts';
import { unique } from './place.ts';
import type { Target } from './tables.ts';

export type Meaning =
	// The same in meaning as another form given; official or dictionary: the one official writing, or a dictionary, has;
	// common: the usual one, where the dictionary has the other (decision 113).
	| { kind: 'official' | 'dictionary' | 'common' | 'same' }
	// The word as it was written before the reforms of Japanese writing, and since.
	| { kind: 'before' | 'today' }
	// Ordinary words with the character.
	| { kind: 'words'; char: string; words: readonly string[] }
	// The target writes such words with another character.
	| { kind: 'usual'; char: string; usual: string }
	// A character of surnames, one that is a surname or means “I” in literary Chinese (余), of given names, or seldom used.
	| { kind: 'surname' | 'me' | 'name' | 'rare'; char: string };

// A Simplified word as a target writes it, or null where the converter would ask.
export type WriteWord = (target: Target, word: string) => string | null;

// Whether a word stands across the edge of a part of a form: 一條 across that of 划一 in 划一條船.
export type Crossed = (form: string) => (start: number, end: number) => boolean;

// The words shown for a character.
const SHOWN = 2;

interface Same {
	forms: ReadonlySet<string>;
	official: string;
	by: string;
}

const said = (same: Same, form: string): Meaning => ({ kind: same.by === 'common' ? (same.official === form ? 'common' : 'dictionary') : same.official !== form ? 'same' : same.by === 'dictionary' ? 'dictionary' : 'official' });

// A text of so many characters whole, then without a word before or after it, the longest first: a phrase is said to
// mean the same where the word in it that differs does, unless another word stands across its edge. One character more
// can be of another word, and is not left out.
function* spans(length: number): Generator<[from: number, to: number]> {
	yield [0, length];
	for (let left = 2; length - left > 1; left++) yield* [[left, length], [0, length - left]] as Array<[number, number]>;
}

export class Meanings {
	private readonly words = new Map<string, Same>();
	private readonly chars = new Map<string, Same>();
	private readonly examples = new Map<string, readonly string[]>();
	private readonly write: WriteWord;
	private readonly crossed: Crossed;

	constructor(text: string, write: WriteWord, crossed: Crossed = () => () => false) {
		this.write = write;
		this.crossed = crossed;
		for (const line of text.split('\n')) {
			if (!line || line.startsWith('#')) continue;
			const [kind, targets = '', forms = '', last = '', by = ''] = line.split('\t');
			if (kind === 'kind') continue;
			const same: Same = { forms: new Set(forms.split(' ')), official: last, by };
			for (const target of targets.split(',')) {
				if (kind === 'e') this.examples.set(`${target}\t${forms}`, last.split(' '));
				else for (const form of same.forms) (kind === 'c' ? this.chars : this.words).set(`${target}\t${form}`, same);
			}
		}
	}

	// What to say of each form a place may have, one thing for each character that differs; nothing of a form the
	// lists do not have, such as one the user typed. A target without lists of its own is told by those of another:
	// `here` are the forms as it has them, and its words are written as it writes them. Where another word stands across the
	// edge of the forms in the text (`crossed`), they are told apart by their characters, not as words.
	of(target: Target, forms: readonly string[], crossed = false, as: Target = target, here: readonly string[] = forms): Map<string, Meaning[]> {
		const chars = forms.map(form => [...form].filter(isHan));
		const shown = here.map(form => [...form].filter(isHan));
		const at = chars[0].map((_, i) => i).filter(i => chars.some(c => c[i] !== chars[0][i]));
		return new Map(here.map((form, k) => {
			for (const [from, to] of crossed ? [] : spans(chars[k].length)) {
				if (at.some(i => i < from || i >= to)) continue;
				const [mine, ...others] = [chars[k], ...chars].map(c => c.slice(from, to).join(''));
				const word = this.words.get(`${target}\t${mine}`);
				if (word && others.some(o => o !== mine && word.forms.has(o)) && (to - from === chars[k].length || !this.crossed(chars[k].join(''))(from, to))) return [form, [said(word, mine)]];
			}
			const each = at.flatMap(i => this.char(target, chars[k][i], unique(chars.map(c => c[i])), as, shown[k][i], unique(shown.map(c => c[i]))) ?? []);
			// Characters that are the same character are said once, and only if no other tells the form apart.
			const telling = each.filter(m => 'char' in m);
			if (telling.length || !each.length) return [form, unique(telling.map(m => m.char)).map(c => telling.find(m => m.char === c)!)];
			return [form, [each.find(m => m.kind === 'same') ?? each[0]]];
		}));
	}

	private char(target: Target, key: string, keys: readonly string[], as: Target, char: string, beside: readonly string[]): Meaning | null {
		const same = this.chars.get(`${target}\t${key}`);
		if (same && keys.every(c => same.forms.has(c))) return said(same, key);
		const given = this.examples.get(`${target}\t${key}`) ?? [];
		const words: string[] = [];
		let usual = '';
		for (const word of given) {
			if (word.startsWith('@')) continue;
			const written = as === 's' ? word : this.write(as, word);
			// 著 and 著 are one character at two places of the character set.
			if (written?.normalize('NFC').includes(char.normalize('NFC'))) words.push(written);
			else if (written) usual ||= [...beside, ...(same?.forms ?? [])].find(c => c !== char && written.includes(c)) ?? [...written][[...word].indexOf(char)] ?? '';
		}
		if (words.length) return { kind: 'words', char, words: words.slice(0, SHOWN) };
		if (usual) return { kind: 'usual', char, usual };
		if (same && keys.some(c => c !== key && same.forms.has(c))) return said(same, key);
		const kind = (['surname', 'me', 'name'] as const).find(k => given.includes(`@${k}`)) ?? (given.length ? 'rare' : null);
		return kind && { kind, char };
	}
}
