// Decision 58: t2gov word rows for words inherited from TerryTian's general-standard phrases that
// write a form one of our character rows takes away (沈思 → 沉思 though 沈 stays 沈), or that rewrite
// a variant inside the only words it is written in (崑崙山 → 昆侖山). Prints the rows; with --check,
// compares them with the decision 58 t2gov word rows of src/data/corrections.tsv and exits non-zero
// on any difference.
//
//   node scripts/gen/inherited-words.ts [--check]
//
// Classes:
//   source   沈 or 彷 as the text has it (decision 58 (1): Annex 1 keeps both standard characters);
//            the inherited word, which the general standard also writes (沉思, 仿佛), folded
//   only     a variant inside one of the only words it is written in (decision 58 (3), the s2gov only
//            rows): written as the text has it, as both regions write it; the inherited strict
//            spelling (昆侖山), which the general standard also writes, folded
//   char     another removed form (璿笛 → 瓊笛): the word removed, so it is converted character by
//            character (璇笛), no fold
//   kept     the inherited word is right where the character row is not (KEPT below): a keep row
// A word one of our other word rows decides is left to that row.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Converter } from '../../src/core/convert.ts';
import { Tables } from '../../src/core/tables.ts';
import { readData } from '../../tests/support/data.ts';
import { TERRYTIAN } from '../tables/layers.ts';
import { parseDictionary } from '../tables/opencc.ts';
import { parseRows } from '../tables/rows.ts';
import type { Row as Correction } from '../tables/rows.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const SOURCE = new Set(['沈', '彷']);
const KEPT: Record<string, string> = {
	廼賢: '附件1 注2：「迺」可用于姓氏人名、地名（元代迺賢）；继承的写法对',
	閤府上: '《國語辭典簡編本》：「閤」通「闔」（閤府）；附件1：「阖(闔)」；继承的写法对',
	靼蹻: '《重編國語辭典》：「蹻」也指草鞋（屩）；附件1只把「蹻」对应「蹺」，这个意思规范字表没有对应字；留继承的写法',
};

const all = parseRows(readFileSync(join(ROOT, 'src', 'data', 'corrections.tsv'), 'utf8'));
// The decision 58 word rows with 坏 are scripts/gen/huai-words.ts's.
const generated = (r: Correction): boolean => r.scheme === 't2gov' && r.layer === 'word' && r.decision === '58' && !r.source.includes('坏');
const ours = new Set(all.filter(r => r.scheme === 't2gov' && r.layer === 'word' && !generated(r)).map(r => r.source));
const removed = new Map<string, Set<string>>();
for (const r of all) if (r.scheme === 't2gov' && r.layer === 'char' && r.action === 'remove' && r.result[0] !== r.source) removed.set(r.source, (removed.get(r.source) ?? new Set()).add(r.result[0]!));
const only = all.filter(r => r.scheme === 's2gov' && r.layer === 'char' && r.action === 'only').flatMap(r => r.result);

const converter = new Converter(new Tables(readData));
// What the whole pipeline writes for a word in Traditional text (alone, a word may read as Simplified).
const FRAME = [...'這個說法：'];
const written = (w: string): string[] => [...converter.convertText('gov', FRAME.join('') + w + '。').map(p => p.output).join('')].slice(FRAME.length, FRAME.length + [...w].length);

interface Row { action: 'map' | 'fold' | 'keep' | 'remove'; word: string; result: string[]; basis: string }
const rows: Row[] = [];
const notes: string[] = [];
for (const [word, values] of parseDictionary(readData(`${TERRYTIAN}TGPhrases.txt`))) {
	if (ours.has(word)) continue;
	const value = values[0]!;
	const k = [...word];
	const v = [...value];
	if (k.length !== v.length) continue;
	const fixed = new Map<number, string>();
	const why = new Set<string>();
	let cls: 'source' | 'only' | 'char' | null = null;
	k.forEach((c, j) => {
		if (!removed.get(c)?.has(v[j]!)) return;
		if (SOURCE.has(c)) {
			fixed.set(j, c);
			cls = 'source';
			why.add(`附件1：「${c}」是规范字，照原文写`);
		} else {
			cls ??= 'char';
			why.add(`我们的字表不把「${c}」写成「${v[j]}」（第 32 条），逐字转换`);
		}
	});
	for (const w of only) {
		for (let s = word.indexOf(w); s >= 0; s = word.indexOf(w, s + 1)) {
			const at = [...word.slice(0, s)].length;
			const n = [...w].length;
			if (v.slice(at, at + n).join('') === w) continue;
			[...w].forEach((c, j) => fixed.set(at + j, c));
			cls = cls === 'char' ? 'char' : 'only';
			why.add(`「${w}」：只用于这个词的异体字照原文写（《规范字与繁体字、异体字辨析字典》特例），台湾、香港都这样写`);
		}
	}
	if (!cls) continue;
	if (KEPT[word]) {
		rows.push({ action: 'keep', word, result: [value], basis: KEPT[word]! });
		continue;
	}
	// The pipeline's other characters (decision 45 writes 痾 for 疴 in 沈痾), ours at the fixed ones;
	// the folded spelling has the inherited word's characters there.
	const base = written(word);
	const corrected = base.map((c, j) => fixed.get(j) ?? c).join('');
	const strict = base.map((c, j) => (fixed.has(j) ? v[j]! : c)).join('');
	const basis = [...why].join('；');
	if (cls === 'char') {
		rows.push({ action: 'remove', word, result: [value], basis });
		continue;
	}
	const fold = `规范繁体也写「${strict}」，折叠`;
	rows.push({ action: 'map', word, result: [corrected, strict], basis: `${basis}；${fold}` });
	rows.push({ action: 'fold', word, result: [strict], basis: fold });
}
for (const w of Object.keys(KEPT)) if (!rows.some(r => r.word === w)) notes.push(`KEPT ${w} no longer conflicts`);

const sorted = rows.sort((a, b) => (a.word < b.word ? -1 : a.word > b.word ? 1 : a.action.localeCompare(b.action)));
const line = (r: Row): string => ['t2gov', 'word', r.action, r.word, r.result.join(' '), 'no', r.basis, 'dictionary', '', '58'].join('\t');

if (process.argv.includes('--check')) {
	const key = (r: { action: string; source: string; result: string[]; basis: string }) => [r.action, r.source, r.result.join(' '), r.basis].join('\t');
	const want = new Set(sorted.map(r => key({ ...r, source: r.word })));
	const got = new Set(all.filter(generated).map(key));
	const missing = [...want].filter(k => !got.has(k));
	const extra = [...got].filter(k => !want.has(k));
	console.log(`t2gov decision 58 word rows: ${want.size} generated, ${got.size} in corrections.tsv; ${missing.length} missing, ${extra.length} extra`);
	for (const k of [...missing.map(k => `missing\t${k}`), ...extra.map(k => `extra\t${k}`)].slice(0, 20)) console.log(k);
	for (const n of notes) console.log(n);
	process.exit(missing.length || extra.length || notes.length ? 1 : 0);
}
const count = (a: string) => sorted.filter(r => r.action === a).length;
console.error(`map ${count('map')}, fold ${count('fold')}, keep ${count('keep')}; notes ${notes.length}`);
for (const n of notes) console.error('  ' + n);
console.log(sorted.map(line).join('\n'));
