// What Taiwan and Hong Kong write, where the general standard follows them (decision 45): the
// characters Annex 1 gives only variants for (周 週, 并 並 併), as src/data/regions.tsv has them. The
// table is worked out from both regions' dictionaries and our corrections before the plugin is built
// (scripts/gen/derived.ts); converting to the general standard never runs another target's route, and
// a change to a region that reaches the general standard shows as a changed row.

import type { Script } from './detect.ts';
import { DictionaryGroup, Trie } from './dictionary.ts';
import type { Entry, Match, Matcher } from './dictionary.ts';
import { Engine } from './engine.ts';

const HEADER = 'from\tword\ttw\thk\toffered\tasked\tgloss';
// In a region's column: the region has no such word.
const NO_WORD = '-';

// A place both regions list with the same choices.
export interface RegionPlace {
	choices: readonly string[];
	asked: boolean;
	gloss: string;
}

export interface RegionReading {
	// Per code point, what each region writes. True where the character is one the table is about (or
	// part of a word it is written in); other characters may come as the text has them.
	tw: readonly string[];
	hk: readonly string[];
	// The places both list over one code point.
	places: ReadonlyMap<number, RegionPlace>;
}

// Words no row changes: each character as it is written on its own, but not to be split.
class PlainWords implements Matcher {
	private readonly words: Matcher;
	private readonly alone: ReadonlyMap<string, string>;

	constructor(words: Matcher, alone: ReadonlyMap<string, string>) {
		this.words = words;
		this.alone = alone;
	}

	match(s: string, i: number): Match | null {
		const m = this.words.match(s, i);
		return m && { ...m, values: [[...m.key].map(c => this.alone.get(c) ?? c).join('')] };
	}
}

export class Regions {
	private readonly engines = new Map<Script, { tw: Engine; hk: Engine; places: Map<string, RegionPlace> }>();

	// `phrases` are the words of Simplified text both regions' dictionaries share.
	constructor(text: string, phrases: Iterable<Entry>, normalization: Matcher) {
		const rows = text.split('\n').filter(line => line && !line.startsWith('#')).map(line => line.split('\t'));
		if (rows.shift()?.join('\t') !== HEADER) throw new Error('regions.tsv: unexpected header');
		const shared = new Trie(phrases, 'words');
		for (const script of ['s', 't', 'j'] as const) {
			const own = rows.filter(r => r[0] === script);
			const places = new Map(own.filter(r => r[4]).map(r => [r[1]!, { choices: r[4]!.split(' '), asked: r[5] === 'yes', gloss: r[6] ?? '' }]));
			// A word with a place has its choices as candidates, the written one first, so that the engine
			// reports where it took it.
			const engine = (column: 2 | 3): Engine => {
				const written = own.filter(r => r[column] !== NO_WORD).map(r => [r[1]!, places.get(r[1]!)?.choices ?? [r[column]!]] as Entry);
				const table = new Trie(written, 'regions');
				if (script !== 's') return new Engine({ normalization: [normalization], segmentation: null, chain: [table] });
				const alone = new Map(written.filter(([w]) => [...w].length === 1).map(([w, [form]]) => [w, form!]));
				return new Engine({ normalization: [normalization], segmentation: null, chain: [new DictionaryGroup([table, new PlainWords(shared, alone)], 'union')] });
			};
			this.engines.set(script, { tw: engine(2), hk: engine(3), places });
		}
	}

	read(script: Script, source: string): RegionReading {
		const { tw, hk, places } = this.engines.get(script)!;
		const run = tw.inspect(source);
		const found = new Map<number, RegionPlace>();
		let at = 0;
		for (const { out, amb } of run.tokens) {
			const place = amb[0] && places.get(amb[0].key);
			if (place) {
				// The one character of the word the choices differ at.
				const k = [...out].findIndex((_, j) => new Set(place.choices.map(c => [...c][j])).size > 1);
				found.set(at + k, { ...place, choices: place.choices.map(c => [...c][k]!) });
			}
			at += [...out].length;
		}
		return { tw: [...run.output], hk: [...hk.convert(source)], places: found };
	}
}
