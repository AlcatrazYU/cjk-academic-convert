// Targets that write the characters of another target in forms of their own (decision 100): Japanese as printed
// before the reform of 1946 (kyujitai), Korean hanja, and, since decision 104, the Traditional Chinese of Macao. Their words are those of the target they are read by;
// where one of its characters has several forms here (弁: 辯 辨 瓣), a Traditional target, which keeps them apart,
// tells which it is.

import type { Script } from './detect.ts';
import { isHan } from './han.ts';
import { unique } from './place.ts';
import type { Place } from './place.ts';
import type { Doubt } from './review.ts';
import type { Written } from './read.ts';
import type { Target } from './tables.ts';

// `by`: the target the text is read for first. `sense`: the one that tells the forms of a character apart.
export const DERIVED: Partial<Record<Target, { by: Target; sense: Target; path: string }>> = {
	mo: { by: 'tw', sense: 'hk', path: 'src/data/forms/macau.tsv' },
	old: { by: 'jp', sense: 'gov', path: 'src/data/forms/old.tsv' },
	kr: { by: 'tw', sense: 'gov', path: 'src/data/forms/korea.tsv' },
};

// Text with it is Korean.
export const HANGUL = /\p{Script=Hangul}/u;

// Where a character stands among the characters around it: alone, first, last or inside; in a name, a surname and
// two characters; or after a figure (300余).
type Stand = 'lone' | 'first' | 'mid' | 'end' | 'name' | 'figure';

type Words = Map<string, Array<readonly [word: readonly string[], form: readonly string[]]>>;

const addWord = (words: Words, from: string, to: string): void => {
	const word = [...from];
	words.set(word[0], [...(words.get(word[0]) ?? []), [word, [...to]] as const].sort(([a], [b]) => b.length - a.length));
};

const wordAt = (words: Words, text: readonly string[], at: number): readonly [readonly string[], readonly string[]] | undefined =>
	words.get(text[at])?.find(([word]) => word.every((c, k) => text[at + k] === c));

export class Forms {
	private readonly chars = new Map<string, readonly string[]>();
	// Other forms its texts have, left as they are where the text has them already.
	private readonly kept = new Set<string>();
	// Characters with several forms that are written in the wrong one now and then, and how often in a thousand.
	private readonly asked = new Map<string, number>();
	// Words by their first character, the longest first.
	private readonly words: Words = new Map();
	// Words written with other characters at the time, always or often: shown, not written, for the word is the user's.
	private readonly then: Words = new Map();
	private readonly before = new Set<string>();
	// Words of Simplified text, as this target writes them; those only text with hangul has; and, in such text,
	// characters no word settles, by where they stand.
	private readonly simplified: Words = new Map();
	private readonly beside: Words = new Map();
	private readonly stands = new Map<string, Partial<Record<Stand, string>>>();
	private readonly surnames = new Set<string>();
	// Those of them to look over, how often in a thousand they were written in the wrong form, and the forms.
	private readonly unsure = new Map<string, readonly [rate: number, forms: readonly string[]]>();

	constructor(text: string) {
		for (const line of text.split('\n')) {
			if (!line || line.startsWith('#')) continue;
			const [kind, from = '', to = ''] = line.split('\t');
			if (kind === 'c') this.chars.set(from, to.split(' '));
			else if (kind === 'k') for (const c of from) this.kept.add(c);
			else if (kind === 'a') this.asked.set(from, Number(to));
			else if (kind === 'w') addWord(this.words, from, to);
			else if (kind === 'o') {
				addWord(this.then, from, to);
				this.before.add(to);
			}
			else if (kind === 's') addWord(this.simplified, from, to);
			else if (kind === 'h') addWord(this.beside, from, to);
			else if (kind === 'q') this.unsure.set(from, [Number(to.split(' ')[0]), to.split(' ').slice(1)]);
			else if (kind === 'f') for (const c of from) this.surnames.add(c);
			else if (kind === 'p') this.stands.set(from, Object.fromEntries(to.split(' ').flatMap(of => {
				const [form, stands = ''] = of.split(':');
				return stands.split(',').map(stand => [stand, form]);
			})));
		}
	}

	// Whether it is a word as it was written before the reforms, and with other characters since.
	wasWritten(form: string): boolean {
		return this.before.has(form);
	}

	// The usual forms of text of the target read by.
	usual(text: string): string {
		return [...text].map(c => this.chars.get(c)?.[0] ?? c).join('');
	}

	// The words of a list in text, from the start; a word with no form is there to be left as it is.
	private *found(words: Words, base: readonly string[]): Generator<{ at: number; form: readonly string[] }> {
		for (let i = 0; i < base.length; i++) {
			const found = wordAt(words, base, i);
			if (!found) continue;
			if (found[1].length) yield { at: i, form: found[1] };
			i += found[0].length - 1;
		}
	}

	// The characters to look over in text in these forms, `now`, which the target read by writes `base`: those with
	// several forms, in no word that tells which.
	doubts(base: readonly string[], now: readonly string[]): Doubt[] {
		const told = new Set([...this.found(this.words, base)].flatMap(({ at, form }) => form.map((_, k) => at + k)));
		return base.flatMap((c, i) => {
			const rate = this.asked.get(c);
			const forms = this.chars.get(c);
			if (!rate || !forms?.includes(now[i]) || told.has(i)) return [];
			return [{ start: i, end: i + 1, source: now[i], choices: unique([now[i], ...forms]), kind: 'multiple' as const, folded: true, gloss: '', rate }];
		});
	}

	// A character of the target read by, in the form this one has for it: the one the sense has, or the usual one.
	private form(char: string, sense: string): string {
		const forms = this.chars.get(char);
		return !forms ? char : forms.includes(sense) ? sense : forms[0];
	}

	// Simplified text writes several characters as one: which it is in the words of this target, and, in Korean
	// text, where no word tells, by where it stands. A word of the target read by is not cut in two (若干 生活, not 干生),
	// and tells what is inside it (履历表, not 历表).
	private *told({ src, words }: Written): Generator<{ at: number; form: readonly string[]; word: boolean }> {
		const korean = src.some(c => HANGUL.test(c));
		const cuts = (start: number, end: number): boolean => words.some(w => w.start < end && w.end > start && !(w.start >= start && w.end <= end));
		for (let from = 0; from < src.length; from++) {
			if (!isHan(src[from])) continue;
			let to = from + 1;
			while (to < src.length && isHan(src[to])) to++;
			const name = to - from === 3 && this.surnames.has(src[from]);
			for (let i = from; i < to; i++) {
				const [own, near] = [wordAt(this.simplified, src, i), korean ? wordAt(this.beside, src, i) : undefined];
				const found = near && near[0].length > (own?.[0].length ?? 0) ? near : own;
				if (found && !cuts(i, i + found[0].length)) {
					yield { at: i, form: found[1], word: true };
					i += found[0].length - 1;
					continue;
				}
				const form = korean && this.stands.get(src[i])?.[i === from && /[0-9０-９]/.test(src[i - 1] ?? '') && this.stands.get(src[i])?.figure ? 'figure' : name && i > from ? 'name' : to - from === 1 ? 'lone' : i === from ? 'first' : i === to - 1 ? 'end' : 'mid'];
				if (form) yield { at: i, form: [form], word: false };
			}
			from = to;
		}
	}

	// Text of a script written for the target read by, `by`, and for the one that tells the senses, in the forms of
	// this one. A form this one has is left as it is: in Traditional text, unless the sense tells another (Taiwan's
	// one for two); and in Japanese text where it is not the form of today. Korean has chosen its words already.
	write(script: Script, by: Written, sense: Written): Written {
		const { src } = by;
		const korean = script === 't' && src.some(c => HANGUL.test(c));
		const out = by.out.map((c, i) => {
			const was = src[i];
			if (!isHan(c) || (script !== 's' && this.kept.has(was))) return isHan(c) ? was : c;
			const has = (script === 't' || was !== c) && script !== 's' && !!this.chars.get(c)?.includes(was);
			return has && (korean || script === 'j' || !this.chars.get(c)!.includes(sense.out[i])) ? was : this.form(c, sense.out[i]);
		});
		const basis = by.basis.map((b, i) => (sense.out[i] !== by.out[i] && (this.chars.get(by.out[i])?.length ?? 0) > 1 ? sense.basis[i] : b));
		const settled = new Set<number>();
		if (!korean) for (const { at, form } of this.found(this.words, by.out)) {
			form.forEach((c, k) => {
				out[at + k] = c;
				settled.add(at + k);
			});
		}
		// Chinese text has them where the target read by has the words of today: 奇蹟, not 奇跡.
		const had = (at: number, c: string): boolean => c === out[at] || c === sense.out[at] || !!this.chars.get(sense.out[at])?.includes(c);
		if (script !== 'j') for (const { at, form } of this.found(this.then, by.out)) {
			if (form.some((c, k) => settled.has(at + k) || !had(at + k, c))) continue;
			form.forEach((c, k) => {
				out[at + k] = c;
				settled.add(at + k);
			});
		}
		if (script === 's') for (const { at, form, word } of this.told(by)) {
			form.forEach((c, k) => {
				if (!word && settled.has(at + k)) return;
				out[at + k] = c;
				if (word) settled.add(at + k);
			});
		}
		const places: Place[] = [];
		const add = (p: Place, char: (c: string, at: number) => string): void => {
			const choices = unique([out.slice(p.start, p.end).join(''), ...p.choices.map(choice => [...choice].map((c, k) => (settled.has(p.start + k) ? out[p.start + k] : char(c, p.start + k))).join(''))]);
			if (choices.length > 1 && !places.some(q => p.start < q.end && q.start < p.end)) places.push({ ...p, choices });
		};
		// What the target read by would ask, in these forms; and what the other asks of a character that has several here.
		for (const p of by.places) add(p, (c, at) => (c === by.out[at] ? out[at] : this.form(c, sense.out[at])));
		for (const p of sense.places) add(p, (c, at) => (this.chars.get(by.out[at])?.includes(c) ? c : out[at]));
		// Not in text that has older forms already: it is of the time, and has its words.
		if (script === 'j' && src.every((c, i) => c === by.out[i])) for (const { at, form } of this.found(this.then, by.out)) {
			const end = at + form.length;
			if (!form.some((_, k) => settled.has(at + k)) && !places.some(q => at < q.end && q.start < end)) places.push({ start: at, end, source: src.slice(at, end).join(''), choices: unique([out.slice(at, end).join(''), form.join('')]), kind: 'multiple', folded: true, gloss: '' });
		}
		if (script === 's' && src.some(c => HANGUL.test(c))) src.forEach((c, i) => {
			const [, forms] = this.unsure.get(c) ?? [];
			if (forms && !settled.has(i) && !places.some(q => q.start <= i && q.end > i)) places.push({ start: i, end: i + 1, source: c, choices: unique([out[i], ...forms]), kind: 'multiple', folded: true, gloss: '' });
		});
		for (const { rate: _, ...p } of this.doubts(by.out, out)) if (!places.some(q => p.start < q.end && q.start < p.end)) places.push({ ...p, source: src[p.start] });
		return { src, out, basis, places: places.sort((a, b) => a.start - b.start), words: by.words, yielded: [] };
	}
}
