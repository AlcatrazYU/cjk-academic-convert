// The user dictionary, from the settings: how each is written in Simplified, in Traditional
// and in Japanese text (decision 85), and, where the user says so, in kyujitai and in Korean hanja (decision 109).
// They come last: the text is converted as if there were none, then each
// is written over what stands there. No table and no rule knows of them.

import { isHan } from './han.ts';
import type { Script } from './detect.ts';
import { unique } from './place.ts';
import type { Place } from './place.ts';
import type { Written } from './read.ts';
import { STANDARDS } from './tables.ts';
import type { Standard, Tables, Target } from './tables.ts';

// The targets a word needs no form for: it is the Traditional one in the forms of the target, unless one is given.
export const EXTRAS = ['old', 'kr'] as const;
export type Extra = (typeof EXTRAS)[number];

// How it is written in text of each script. `standard`: the one chosen when the Traditional form was given.
// `ask`: ask at each place whether it is this word; otherwise it is written so everywhere.
export type OwnWord = Record<Script, string> & Partial<Record<Extra, string>> & { standard?: Standard; ask?: boolean };

const FORM: Record<Target, Script> = { s: 's', gov: 't', tw: 't', hk: 't', mo: 't', jp: 'j', old: 't', kr: 't' };

export type Convert = (target: Target, script: Script, text: string) => Written;

// Whether two forms have a character for each other's.
export function formsFit(one: string, other: string): boolean {
	const [a, b] = [[...one], [...other]] as const;
	return a.length === b.length && a.every((x, i) => (isHan(x) ? isHan(b[i]) : x === b[i]));
}

// Whether a word can be used: its forms fit, and there is something to convert.
export const ownWordFits = ({ s, t, j, old, kr }: OwnWord): boolean => [...s].some(isHan) && [t, j, old || s, kr || s].every(form => formsFit(s, form));

// A word as it counts: without the forms given for a target whose field is not shown, where they no longer fit the
// others. The user cannot see what is wrong with those, so they are kept for when it is shown again, and left out here.
export function ownWordShown(word: OwnWord, shown: Record<Extra, boolean>): OwnWord {
	const counts = { ...word };
	for (const extra of EXTRAS) if (!shown[extra] && !formsFit(word.t, word[extra] ?? word.t)) delete counts[extra];
	return counts;
}

// What the plugin writes itself for the forms not given, from the one given.
export function ownWordFrom(convert: Convert, script: Script, text: string, standard: Target): OwnWord {
	const to = (target: Target, from: Script, form: string): string => convert(target, from, form).out.join('');
	const word: OwnWord = { s: '', t: '', j: '', [script]: text };
	if (script !== 't') word.t = to(standard, script, text);
	if (script !== 's') word.s = to('s', script, text);
	if (script !== 'j') word.j = to('jp', 't', word.t);
	return word;
}

// What the user gave, without the characters its script does not have (国 typed for Traditional: 國).
export function ownFormOf(convert: Convert, script: Script, text: string, standard: Target): string {
	if (script === 's') return text;
	const { src, out, basis } = convert(script === 'j' ? 'jp' : standard, script, text);
	return src.map((c, i) => (basis[i] === 'foreign' ? out[i] : c)).join('');
}

// The form a standard has for one given, where it leaves the choice: 裡 for 裏, but 著 for 著.
const standardForm = ({ src, out, places }: Written): string => {
	const form = [...out];
	for (const p of places) if (p.choices.includes(src.slice(p.start, p.end).join(''))) for (let i = p.start; i < p.end; i++) form[i] = src[i]!;
	return form.join('');
};

export class OwnWords {
	private readonly tables: Tables;
	private readonly convert: Convert;
	private readonly words: readonly OwnWord[];
	private readonly made = new Map<string, unknown>();

	constructor(tables: Tables, convert: Convert, words: readonly OwnWord[]) {
		this.tables = tables;
		this.convert = convert;
		this.words = words.filter(ownWordFits);
	}

	private once<T>(key: string, make: () => T): T {
		if (!this.made.has(key)) this.made.set(key, make());
		return this.made.get(key) as T;
	}

	// The forms text of a script can have a word in, by their first character, the longest first. A form of
	// another script counts too, but not the Simplified one in Traditional text: 丁里 is not 丁裏 there.
	private forms(script: Script): ReadonlyMap<string, ReadonlyArray<readonly [form: readonly string[], word: OwnWord]>> {
		return this.once(`forms ${script}`, () => {
			const taken = new Set<string>();
			const by = new Map<string, Array<readonly [readonly string[], OwnWord]>>();
			for (const word of this.words) {
				const traditional = [word.t, ...STANDARDS.map(target => standardForm(this.convert(target, 't', word.t))), ...EXTRAS.map(target => this.formOf(target, word))];
				for (const form of script === 't' ? [...traditional, ...(word.j === word.s ? [] : [word.j])] : [word[script], ...traditional]) {
					if (taken.has(form)) continue;
					taken.add(form);
					const chars = [...form];
					by.set(chars[0], [...(by.get(chars[0]) ?? []), [chars, word] as const].sort(([a], [b]) => b.length - a.length));
				}
			}
			return by;
		});
	}

	// A word as a target writes it: as the user gave it. A Traditional form that was the usual one of the standard
	// chosen then is the usual one of the standard chosen now (于爲民, for Taiwan 于為民); one that was not (裏 for
	// Taiwan) is the user's own, and stays. What no form was given for is written in the forms of the target.
	formOf(target: Target, word: OwnWord): string {
		const { t, standard } = word;
		if (target === 'old' || target === 'kr') {
			return word[target] || this.once(`form ${target} ${t}`, () => this.convert(target, 't', t).out.join(''));
		}
		if (FORM[target] !== 't' || !standard || standard === target) return word[FORM[target]];
		return this.once(`form ${standard} ${target} ${t}`, () => (standardForm(this.convert(standard, 't', t)) === t ? standardForm(this.convert(target, 't', t)) : t));
	}

	// The single characters the user writes in another form than the standard (裏 for Taiwan's 裡), by that form:
	// they are written so in every word.
	private variants(target: Target): ReadonlyMap<string, string> {
		return this.once(`variants ${target}`, () => {
			const map = new Map<string, string>();
			for (const word of this.words) {
				const form = this.formOf(target, word);
				if ([...form].length > 1 || target === 's') continue;
				const standard = standardForm(this.convert(target, FORM[target], form));
				if (standard !== form && !map.has(standard)) map.set(standard, form);
			}
			return map;
		});
	}

	// Whether a word had better be asked about: one everyone uses, which the plugin writes as another word than the
	// user does (周末, the end of the Zhou, or the weekend); not one it writes the same in the form of the standard
	// (裏面 for Taiwan's 裡面).
	betterAsked(word: OwnWord, target: Target): boolean {
		if (target === 's' || !([...word.s].length === 1 || this.tables.vocabulary().has(word.s))) return false;
		return this.convert(target, 's', word.s).out.join('') !== standardForm(this.convert(target, FORM[target], this.formOf(target, word)));
	}

	// Text of a target with the standard's form where the user writes another everywhere (裡 for 裏).
	standard(target: Target, chars: readonly string[]): readonly string[] {
		const forms = new Map([...this.variants(target)].map(([standard, form]) => [form, standard]));
		return forms.size ? chars.map(c => forms.get(c) ?? c) : chars;
	}

	// Where the user's words stand in text of a script.
	private *stretches(script: Script, source: string, src: readonly string[], words: Written['words']): Generator<{ at: number; form: readonly string[]; word: OwnWord }> {
		const forms = this.forms(script);
		let stands: ((start: number, end: number) => boolean) | null = null;
		for (let i = 0; i < src.length; i++) {
			for (const [form, word] of forms.get(src[i]) ?? []) {
				if (!form.every((c, k) => src[i + k] === c)) continue;
				// Words are told apart in Simplified text: the list of ordinary words is.
				stands ??= this.tables.vocabulary().stands(script === 's' ? src : this.convert('s', script, source).out);
				if (!stands(i, i + form.length) || (form.length === 1 && words.some(t => t.start <= i && i < t.end))) continue;
				yield { at: i, form, word };
				i += form.length - 1;
				break;
			}
		}
	}

	// The characters of text of a script that are in a word of the user's.
	at(script: Script, source: string, words: Written['words']): ReadonlySet<number> {
		const found = new Set<number>();
		for (const { at, form } of this.stretches(script, source, [...source], words)) form.forEach((_, k) => found.add(at + k));
		return found;
	}

	// Write the user's words over a converted stretch: a character of theirs only where it is in no word.
	write(target: Target, script: Script, source: string, w: Written): void {
		if (!this.words.length) return;
		const { src, out, basis } = w;
		const asked: Place[] = [];
		const mine = new Set<number>();
		const put = (i: number, form: string): void => {
			if (!isHan(src[i])) return;
			out[i] = form;
			basis[i] = 'own';
			mine.add(i);
		};
		for (const { at, form, word } of this.stretches(script, source, src, w.words)) {
			const end = at + form.length;
			const otherwise = out.slice(at, end).join('');
			[...this.formOf(target, word)].forEach((c, k) => put(at + k, c));
			const now = out.slice(at, end).join('');
			if (word.ask && now !== otherwise) asked.push({ start: at, end, source: src.slice(at, end).join(''), choices: [now, otherwise], kind: 'own', folded: false, gloss: '' });
		}
		const variants = this.variants(target);
		if (variants.size) out.forEach((c, i) => {
			const form = variants.get(c);
			if (form && !mine.has(i)) put(i, form);
		});
		if (!mine.size) return;
		// What the user wrote is not asked about.
		w.places = w.places.flatMap(p => {
			const choices = unique(p.choices.map(choice => [...choice].map((c, k) => (mine.has(p.start + k) ? out[p.start + k] : c)).join('')));
			return choices.length > 1 ? [{ ...p, choices }] : [];
		});
		// Unless they want to be: then of what the plugin asks itself, only what lies outside these.
		if (asked.length) w.places = [...w.places.filter(p => !asked.some(q => p.start < q.end && q.start < p.end)), ...asked].sort((x, y) => x.start - y.start);
	}
}
