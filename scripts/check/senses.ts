// Whether the targets agree on what a word means (decision 83). Simplified writes several words with one character;
// src/data/senses.tsv says which form stands for which sense in each target. A word has one sense, so for every
// word of the tables there has to be a sense all the targets' forms can have.

import type { Converter, Target } from '../../src/core/convert.ts';

export const SENSES = 'src/data/senses.tsv';
const HAN = /^\p{Script=Han}+$/u;

export interface Senses {
	targets: Target[];
	// Character → its senses in order, each with the forms every target writes it in.
	of: Map<string, Array<{ gloss: string; forms: string[][] }>>;
}

export function parseSenses(text: string): Senses {
	const [header = '', ...lines] = text.split('\n').filter(line => line.trim() && !line.startsWith('#'));
	const [char, sense, ...targets] = header.split('\t');
	if (char !== 'char' || sense !== 'sense' || !targets.length) throw new Error('senses.tsv: unexpected header');
	const of: Senses['of'] = new Map();
	for (const line of lines) {
		const [c = '', gloss = '', ...cells] = line.split('\t');
		if ([...c].length !== 1 || !gloss || cells.length !== targets.length || cells.some(x => !x)) throw new Error(`senses.tsv: ${line}`);
		const all = of.get(c) ?? of.set(c, []).get(c)!;
		all.push({ gloss, forms: cells.map(x => x.split(' ')) });
	}
	return { targets: targets as Target[], of };
}

export interface Disagreement {
	word: string;
	char: string;
	// What each target writes for the character, in the order of the table's columns.
	forms: string[];
}

export function disagreements(converter: Converter, senses: Senses, words: Iterable<string>): { checked: number; found: Disagreement[] } {
	const found: Disagreement[] = [];
	let checked = 0;
	for (const word of words) {
		const source = [...word];
		if (source.length < 2 || !HAN.test(word) || !source.some(c => senses.of.has(c))) continue;
		// Between quotation marks: no neighbour says anything about it.
		const written = senses.targets.map(t => [...converter.convertText(t, `“${word}”`, 0, 's').map(p => p.output).join('')].slice(1, -1));
		if (written.some(w => w.length !== source.length)) continue;
		checked++;
		source.forEach((char, i) => {
			const all = senses.of.get(char);
			if (!all) return;
			const forms = written.map(w => w[i]!);
			if (!all.some(s => s.forms.every((f, k) => f.includes(forms[k]!)))) found.push({ word, char, forms });
		});
	}
	return { checked, found };
}
