// What each character says about the script of a text (src/core/detect.ts explains the sets), and
// OpenCC's Simplified forms of its regional phrases: worked out from whole dictionaries.

import type { Cues } from '../../src/core/cues.ts';
import { Table } from '../../src/core/table.ts';
import { parseBeside } from '../../src/core/evidence.ts';
import type { JapaneseForms } from './japanese.ts';
import { OPENCC } from './layers.ts';
import type { Layers, Read } from './layers.ts';
import type { Column } from './make.ts';
import { parseDictionary, rareForms } from './opencc.ts';
import type { Dictionary } from './opencc.ts';
import { rowsOf } from './rows.ts';
import type { Row } from './rows.ts';
import { write } from './words.ts';

// OpenCC's generate_st_phrases_from_regional_phrases.py: the keys of HKPhrases and TWPhrases converted
// with t2s (tofu-risk dictionary included); keys of three or more characters map back to the first
// regional key that gives them.
export function regionalPhrases(read: Read): string {
	const file = (name: string): Dictionary => parseDictionary(read(`${OPENCC}${name}.txt`));
	const forms = new Map([...rareForms(read(`${OPENCC}TSCharacters.txt`)), ...file('TSCharacters'), ...file('TSPhrases')]);
	const out = new Map<string, string>();
	for (const name of ['HKPhrases', 'TWPhrases']) for (const key of file(name).keys()) {
		const simplified = write([{ forms, listing: new Map() }], key);
		if ([...simplified].length >= 3 && !out.has(simplified)) out.set(simplified, key);
	}
	return [...out].map(([k, v]) => `${k}\t${v}`).join('\n');
}

// Decisions 42 and 55. A character that is only ever a key of the Simplified-to-Traditional table is
// Simplified, one that is only ever a key of the other is Traditional. A Japanese form counts as
// Japanese only when no Chinese dictionary uses the character anywhere.
export function scriptTable(layers: Layers, simplify: Column, rows: readonly Row[], japanese: JapaneseForms, cues: Cues): string {
	const zhu = cues.one('zhu');
	const file = (name: string): Dictionary => layers.dictionary(`${OPENCC}${name}.txt`);
	const st = file('STCharacters');
	const jp = file('JPShinjitaiCharacters');
	const onlyKeys = (d: Dictionary): string[] => {
		const values = new Set([...d.values()].flat());
		return [...d].filter(([k, v]) => !values.has(k) && !(v.length === 1 && v[0] === k)).map(([k]) => k);
	};
	const simplified = onlyKeys(st);
	const used = new Set<string>();
	for (const name of ['STCharacters', 'TSCharacters', 'STPhrases', 'TSPhrases', 'TWPhrases', 'HKPhrases', 'TWVariants', 'HKVariants']) for (const [k, v] of file(name)) for (const c of k + v.join('')) used.add(c);
	// The general standard's own forms that Simplified writes otherwise (麽: 么, 藴: 蕴) are no evidence
	// of Simplified, nor are the forms the Taiwan or Hong Kong standard writes as Simplified does (群 for
	// 羣, 床, 峰): 山峰下的羊群跑著 was read as Simplified. Some stay evidence (simplified-evidence in
	// src/data/cues.tsv). Nor are those Japanese writes for a variant, though they are no shinjitai (弑 for 弒, 携
	// for 攜): classical text in Japanese forms was read as Simplified for one 弑 (decision 86).
	const general = new Set([...layers.dictionary('third_party/terrytian/t2gov/TGCharacters.txt').values()].flatMap(v => [...v.join('')]));
	const regional = new Set(['TWVariants', 'HKVariants'].flatMap(name => [...file(name).values()].flat()).filter(c => !cues.set('simplified-evidence').has(c)));
	const japaneseToo = new Set([...japanese.modern.values()].flatMap(m => m.forms).filter(c => !jp.has(c)));
	const t2s = new Table(simplify);
	const own = rowsOf(rows, 't2s');
	const beside = own.find(r => r.action === 'near' && r.source === zhu);
	const sets: Record<string, string> = {
		simplified: simplified.join(''),
		traditional: onlyKeys(file('TSCharacters')).join(''),
		japanese: [...jp.keys()].filter(k => !used.has(k)).join(''),
		shared: simplified.filter(c => regional.has(c) || japaneseToo.has(c) || (general.has(c) && t2s.write(c) !== c)).join(''),
		'japanese-forms': [...jp.keys()].join(''),
		'old-forms': [...new Set([...jp.values()].flat().filter(c => !jp.has(c)))].join(''),
		'japanese-common': [...japanese.common].join(''),
		'zhe-verbs': [...(beside ? parseBeside(zhu, beside.result[0]!).before : [])].join(''),
		'zhe-words': own.filter(r => r.layer === 'word' && r.action === 'map' && !r.doubt && r.source.includes(zhu) && !r.result[0]!.includes(zhu)).map(r => r.source).join(' '),
	};
	return Object.entries(sets).map(([name, value]) => `${name}\t${value}\n`).join('');
}
