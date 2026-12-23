// Decision 53 (4): where a phrase inherited from OpenCC or TerryTian overrides one of our character
// rows. A map row is meant to hold in every word, so an override is a fault: decide the word with a
// word row of ours. A default row holds only outside the words that decide otherwise, so its
// overrides are listed for review (--all), not counted as faults. Decision 58: a remove row takes a
// form away in every word too, so a phrase writing it is a fault (scripts/gen/inherited-words.ts writes
// the word rows for the general standard). tests/data-rules.test.ts runs this.
//
//   node scripts/check/phrase-overrides.ts [--all]
import { Tables } from '../../src/core/tables.ts';
import { DIRECTIONS, readAs, readData, rowsFor } from '../../tests/support/data.ts';
import type { Direction } from '../../tests/support/data.ts';
import { OPENCC, TERRYTIAN } from '../tables/layers.ts';
import { parseDictionary } from '../tables/opencc.ts';

const PHRASES = {
	opencc: ['STPhrases', 'TSPhrases', 'JPShinjitaiPhrases'].map(f => `${OPENCC}${f}.txt`),
	terrytian: ['STPhrases', 'TSPhrases', 'TGPhrases'].map(f => `${TERRYTIAN}${f}.txt`),
};

export interface Override {
	scheme: Direction;
	action: 'map' | 'default' | 'remove';
	source: string;
	want: string;
	// 'word→output' for each inherited word that writes the character otherwise.
	words: string[];
	basis: string;
}

export function phraseOverrides(tables: Tables): Override[] {
	const found: Override[] = [];
	for (const id of DIRECTIONS) {
		// The rows of the first stage: Japanese text is read as Traditional first.
		const all = rowsFor(id.startsWith('jp') ? 'jp2t' : id);
		const rows = all.filter(r => r.layer === 'char' && (r.action === 'map' || r.action === 'default'));
		const removes = all.filter(r => r.layer === 'char' && r.action === 'remove' && r.result[0] !== r.source);
		if (!rows.length && !removes.length) continue;
		const ours = new Set(all.filter(r => r.layer === 'word').map(r => r.source));
		const words = new Set<string>();
		for (const path of PHRASES[id === 's2gov' || id === 't2gov' || id === 't2s' ? 'terrytian' : 'opencc']) for (const k of parseDictionary(readData(path)).keys()) if (!ours.has(k)) words.add(k);
		for (const r of rows) {
			const want = readAs(tables, id, r.source).output;
			const over: string[] = [];
			for (const w of words) {
				if (!w.includes(r.source)) continue;
				const out = [...readAs(tables, id, w).output];
				if ([...w].some((x, j) => x === r.source && out[j] !== want)) over.push(`${w}→${out.join('')}`);
			}
			if (over.length) found.push({ scheme: id, action: r.action as 'map' | 'default', source: r.source, want, words: over, basis: r.basis });
		}
		for (const r of removes) {
			const gone = r.result[0]!;
			// A word row of ours that writes the form decides the longer words it stands in (decision 78: 吃茶 → 喫茶).
			const decided = all.filter(x => x.layer === 'word' && x.source.includes(r.source) && x.result[0]!.includes(gone)).map(x => x.source);
			const over: string[] = [];
			for (const w of words) {
				if (!w.includes(r.source) || decided.some(d => w.includes(d))) continue;
				const out = [...readAs(tables, id, w).output];
				if ([...w].some((x, j) => x === r.source && out[j] === gone)) over.push(`${w}→${out.join('')}`);
			}
			if (over.length) found.push({ scheme: id, action: 'remove', source: r.source, want: `not ${gone}`, words: over, basis: r.basis });
		}
	}
	return found;
}

if (import.meta.main) {
	const all = process.argv.includes('--all');
	const found = phraseOverrides(new Tables(readData));
	let faults = 0;
	for (const o of found) {
		const fault = o.action !== 'default';
		if (fault) faults += o.words.length;
		if (fault || all) console.log(`${fault ? 'FAULT' : 'review'}\t${o.scheme}\t${o.action}\t${o.source}→${o.want}\t${o.words.length}\t${o.words.slice(0, 8).join(' ')}\t${o.basis.slice(0, 40)}`);
	}
	console.log(`map and remove rows overridden by inherited phrases: ${faults}`);
	process.exit(faults ? 1 : 0);
}
