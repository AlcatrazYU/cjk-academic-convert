// The knowledge the tables are made from, layer by layer: OpenCC's and TerryTian's dictionaries, with
// our corrections (src/data/corrections.tsv) laid over them. Only the programs that make the tables
// read these files; the plugin reads the tables (src/core/table.ts).

import { parseDictionary, reverseDictionary } from './opencc.ts';
import type { Dictionary } from './opencc.ts';
import { rowsOf } from './rows.ts';
import type { Row } from './rows.ts';

export type Read = (path: string) => string;
export type From = 's' | 't' | 'j';
export type Target = 's' | 'gov' | 'tw' | 'hk' | 'jp';

// What our rows say of a word or character: whether it is asked about, folded with one more form, and
// what its forms mean.
export interface Listing {
	listed: boolean;
	fold: string | null;
	gloss: string;
}

// One layer: what it writes for each word or character it has, the first form written.
export interface Layer {
	forms: ReadonlyMap<string, readonly string[]>;
	listing: ReadonlyMap<string, Listing>;
}

export interface Route {
	layers: Layer[];
	// Characters written as they are, whatever a word says.
	pinned: ReadonlySet<string>;
	// Whether two words that share characters are compared (decision 36): where the first layer has words.
	compares: boolean;
}

export const OPENCC = 'third_party/opencc/dictionary/';
export const TERRYTIAN = 'third_party/terrytian/t2gov/';
// OpenCC's Simplified forms of its Hong Kong and Taiwan phrases, worked out (scripts.ts).
export const REGIONAL = 'regional phrases';

// A layer's dictionaries, words first, and our rows for it ('a+b': b's after a's).
export interface Source {
	words: readonly string[];
	chars: string;
	rows: string;
}

const ST = (rows: string): Source => ({ words: [`${OPENCC}STPhrases.txt`, REGIONAL], chars: `${OPENCC}STCharacters.txt`, rows });
const TW = (rows: string): Source => ({ words: [`${OPENCC}TWVariantsPhrases.txt`], chars: `${OPENCC}TWVariants.txt`, rows });
const HK = (rows: string): Source => ({ words: [`${OPENCC}HKVariantsPhrases.txt`], chars: `${OPENCC}HKVariants.txt`, rows });
// Japanese forms are one character table, read the other way; our words join it.
const JP = (rows: string): Source => ({ words: [], chars: `${OPENCC}JPShinjitaiCharacters.txt@reversed`, rows });
const GOV = (rows: string): Source => ({ words: [`${TERRYTIAN}TGPhrases.txt`], chars: `${TERRYTIAN}TGCharacters.txt`, rows });
const S = (rows: string): Source => ({ words: [`${TERRYTIAN}TSPhrases.txt`], chars: `${TERRYTIAN}TSCharacters.txt`, rows });
const JT = (rows: string): Source => ({ words: [`${OPENCC}JPShinjitaiPhrases.txt`], chars: `${OPENCC}JPShinjitaiCharacters.txt`, rows });

// The layers of each table column. The .direct rows are for text written in Traditional: they do not
// act where the same layer follows another (decisions 63, 65). Japanese text is read as Traditional
// first, by its own column for each target, and then by the Traditional table.
export const ROUTES: Record<From, Partial<Record<Target, readonly Source[]>>> = {
	s: {
		gov: [{ words: [`${TERRYTIAN}STPhrases.txt`], chars: `${TERRYTIAN}STCharacters.txt`, rows: 's2gov' }],
		tw: [ST('s2tw'), TW('t2tw')],
		hk: [ST('s2hk'), HK('t2hk')],
		jp: [ST('s2jp'), JP('t2jp')],
	},
	t: { s: [S('t2s')], gov: [GOV('t2gov+t2gov.direct')], tw: [TW('t2tw+t2tw.direct')], hk: [HK('t2hk+t2hk.direct')], jp: [JP('t2jp+t2jp.direct')] },
	j: { s: [JT('jp2t+jp2s')], gov: [JT('jp2t+jp2gov')], tw: [JT('jp2t')], hk: [JT('jp2t')] },
};
// What follows the Japanese columns.
export const AFTER_JAPANESE: Partial<Record<Target, Source>> = { s: S('t2s'), gov: GOV('t2gov+jp2gov.after'), tw: TW('t2tw+jp2tw.after'), hk: HK('t2hk+jp2hk') };

const listings = (rows: readonly Row[]): Map<string, Listing> => {
	const map = new Map<string, Listing>();
	for (const r of rows) {
		if (!['default', 'add', 'map', 'fold', 'oldform'].includes(r.action)) continue;
		const old = map.get(r.source);
		const gloss = r.gloss || old?.gloss || '';
		if (r.action === 'fold') map.set(r.source, { listed: true, fold: r.result[0]!, gloss });
		else map.set(r.source, old?.fold ? { ...old, gloss } : { listed: r.doubt, fold: null, gloss });
	}
	return map;
};

export class Layers {
	private readonly read: Read;
	private readonly rows: readonly Row[];
	private readonly dictionaries = new Map<string, Dictionary>();

	constructor(read: Read, rows: readonly Row[]) {
		this.read = read;
		this.rows = rows;
	}

	text(path: string): string {
		return this.read(path);
	}

	dictionary(path: string): Dictionary {
		let d = this.dictionaries.get(path);
		if (!d) {
			const [file, reversed] = path.split('@') as [string, string?];
			d = reversed ? reverseDictionary(this.read(file)) : parseDictionary(this.read(file));
			this.dictionaries.set(path, d);
		}
		return d;
	}

	route(sources: readonly Source[]): Route {
		const pinned = new Set<string>();
		const layers = sources.map(({ words, chars, rows: ids }) => {
			const forms = new Map<string, readonly string[]>();
			for (const path of [...words, chars]) for (const [k, v] of this.dictionary(path)) if (!forms.has(k)) forms.set(k, v);
			const rows = rowsOf(this.rows, ids);
			for (const r of rows) {
				this.lay(r, forms);
				if (r.layer === 'char' && r.action === 'map' && r.result.length === 1 && r.result[0] === r.source) pinned.add(r.source);
			}
			return { forms, listing: listings(rows) };
		});
		return { layers, pinned, compares: sources[0]!.words.length > 0 };
	}

	private lay(r: Row, forms: Map<string, readonly string[]>): void {
		const now = forms.get(r.source) ?? [r.source];
		const [first] = r.result as [string];
		const rest = now.filter(c => c !== first);
		if (r.action === 'map') forms.set(r.source, r.result);
		else if (r.action === 'default') forms.set(r.source, [first, ...rest]);
		else if (r.action === 'add' && !now.includes(first)) forms.set(r.source, [...now, first]);
		else if (r.action === 'remove') {
			// A word taken away is written character by character.
			if (r.layer === 'word') forms.delete(r.source);
			else forms.set(r.source, rest.length ? rest : [r.source]);
		}
	}
}
