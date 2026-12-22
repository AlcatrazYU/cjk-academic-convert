// One stretch of text after its route has converted it (decision 46): what each code point is
// written as, the evidence that wrote it, and the places to confirm. The rules that follow the
// route (decisions 42 to 45) read and change a stretch only through this object, so that places are
// changed in one way and every written character says why.
import type { Place } from './doubt.ts';
import type { Script } from './detect.ts';

export const unique = <T>(xs: readonly T[]): T[] => [...new Set(xs)];

// The evidence that wrote a code point.
//   source     nothing: the stretch is already in the target's script and no rule changed it
//   route      the stretch's own route (dictionaries and our corrections)
//   general    decision 45: what Taiwan and Hong Kong agree on, or the dictionary's word
//   surname    decision 44: a surname in a surname context
//   foreign    decision 42: a character the target cannot have, written by another script's route
//   japanese   decision 42 (5): the Japanese route's own choice the target writes
//   common     decision 43: the common reading of a character the target's table lacks
//   oldform    decision 48: an old form in Japanese text, written in shinjitai for the Japanese target
//   variant    decision 49: a variant or vulgar form in Japanese text, written in the common form
export type Basis = 'source' | 'route' | 'general' | 'surname' | 'foreign' | 'japanese' | 'common' | 'oldform' | 'variant' | 'jp-common';

// What stops a rule from writing a character (decision 46):
//   pinned            the route pins it (Japanese 咲 is not Chinese 笑)
//   regions-write     Traditional or Japanese text, and Taiwan and Hong Kong write it themselves (于 周)
//   regional-variant  the source has a variant both regions write, which the route changed (彊 毀)
//   japanese-keep     Japanese text, and Japanese writes it (机 叶)
//   word              a word the route matched covers it
//   word-list         a Traditional word from the word lists covers it (叶韻 張三丰)
//   listed            a place already lists it
//   surname-context   a surname in a surname context (涂先生)
//   word-row          a word row of our corrections for the route covers it (沉淀 沈殿, decision 53)
export type Hold = 'pinned' | 'regions-write' | 'regional-variant' | 'japanese-keep' | 'word' | 'word-list' | 'listed' | 'surname-context' | 'word-row';

// One rule meeting another (decision 46): it changed what another rule had written (held null), or
// something else held it back. Counted by the regression, so that rules working against each
// other show.
export interface Conflict {
	i: number;
	rule: Basis;
	over: Basis;
	held: Hold | null;
}

export class Stretch {
	readonly source: string;
	readonly script: Script;
	readonly src: readonly string[];
	readonly out: string[];
	readonly basis: Basis[];
	places: Place[];
	readonly conflicts: Conflict[] = [];

	constructor(source: string, script: Script, run: { output: string; places: Place[] }, initial: Basis) {
		this.source = source;
		this.script = script;
		this.src = [...source];
		this.out = [...run.output];
		this.basis = this.out.map(() => initial);
		this.places = run.places;
	}

	get output(): string {
		return this.out.join('');
	}

	write(i: number, c: string, basis: Basis): void {
		const was = this.basis[i]!;
		if (was !== 'route' && was !== 'source' && was !== basis && this.out[i] !== c) this.conflicts.push({ i, rule: basis, over: was, held: null });
		this.out[i] = c;
		this.basis[i] = basis;
	}

	hold(i: number, rule: Basis, held: Hold): void {
		this.conflicts.push({ i, rule, over: this.basis[i]!, held });
	}

	// The place over exactly code point i.
	single(i: number): Place | undefined {
		return this.places.find(q => q.start === i && q.end === i + 1);
	}

	// Whether a place over more than one code point (a word) covers i.
	inWord(i: number): boolean {
		return this.places.some(q => q.start <= i && i < q.end && q.end - q.start > 1);
	}

	covered(i: number): boolean {
		return this.places.some(q => q.start <= i && i < q.end);
	}

	sort(): void {
		this.places = [...this.places].sort((a, b) => a.start - b.start);
	}
}
