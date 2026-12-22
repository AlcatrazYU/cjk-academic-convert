// Decision 58, 坏: in Traditional text a lone 坏 is first written 坯 (the Taiwan reading), but in a word
// that only 壞 makes, 坏 is 壞: Simplified words inside Traditional text (破坏), or 坏 written for 壞 as
// its variant (敗坏). This prints, for each such spelling, the word row of every Traditional-source
// stage that has a phrase table: t2gov, t2s, t2tw, t2hk (the Japanese stage has none). With --check,
// compares them with the rows in src/data/corrections.tsv and exits non-zero on any difference.
//
//   node scripts/gen/huai-words.ts [--check]
//
// The words are the headwords with 壞 of the Ministry of Education's 重編國語辭典修訂本 (the spellings
// only, as decision 39 (2) allows) and the words with 壞 in the OpenCC and TerryTian phrase tables.
// Each is spelled two ways: 壞 written 坏 among Traditional characters, and the whole word in
// Simplified. A spelling that overlaps a word where 坏 is 坯 (坏土, 土坏) is left out.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SchemeLibrary } from '../../src/core/schemes.ts';
import { Converter } from '../../src/core/convert.ts';
import { TargetTables } from '../../src/core/target.ts';
import { convertRun } from '../../src/core/doubt.ts';
import { parseCorrections } from '../../src/core/corrections.ts';
import type { Correction } from '../../src/core/corrections.ts';
import { readData } from '../../tests/support/data.ts';

const ROOT = join(import.meta.dirname, '..', '..');

// 教育部《重編國語辭典修訂本》 headwords with 壞 (the 簡編本 ones are among them).
const DICTIONARY = [
	'不論好壞', '使壞', '嚇壞', '四壞球', '坍壞', '壞了', '壞了性命', '壞事', '壞人', '壞分子', '壞嘴', '壞坯子', '壞帳',
	'壞心', '壞心肝', '壞東西', '壞死', '壞水', '壞球', '壞疽', '壞痞子', '壞腸子', '壞腹', '壞色衣', '壞處', '壞蛋', '壞血病',
	'壞話', '壞證', '壞運', '壞鈔', '大壞', '好壞', '學壞', '山頹木壞', '弄壞', '慣壞', '損壞', '損陰壞德', '摧壞', '敗壞',
	'敗壞門楣', '敗壞門面', '敗壞門風', '有好有壞', '木壞山頹', '朽壞', '梁木其壞', '毀壞', '氣急敗壞', '沮壞', '猿穴壞山',
	'破壞', '破壞力', '破壞力學', '破壞半徑', '破壞射擊', '破屋壞垣', '砸壞', '禮壞樂崩', '禮壞樂缺', '禮崩樂壞', '禮樂崩壞',
	'累壞', '胎裡壞', '腐壞', '變壞', '貪贓壞法', '金剛不壞之身', '隙大牆壞', '隳壞', '頹壞', '頹牆壞壁',
];
// Words with 壞 in the OpenCC and TerryTian phrase tables that the dictionary does not have. Left out:
// 壞于 and 壞於 (a word and a preposition), 獲得四壞 and the long saying ending 牆壞 (隙大牆壞 covers it).
const TABLES = ['壞傢伙', '壞惡', '幹壞事', '弄壞了', '樂壞了', '氣極敗壞', '沖壞', '衝壞', '盡做壞事', '破壞慾', '破壞欲', '胎裏壞', '踩壞了', '樑木其壞'];
// Words where 坏 is 坯, from the same dictionary (the phrase tables' are read below).
const PI = ['坏土', '拉坏', '捏坏', '鑿坏'];

const TARGETS = [
	['t2gov', 'gov'],
	['t2s', 's'],
	['t2tw', 'tw'],
	['t2hk', 'hk'],
] as const;

const all = parseCorrections(readFileSync(join(ROOT, 'src', 'data', 'corrections.tsv'), 'utf8'));
const generated = (r: Correction): boolean => r.layer === 'word' && r.decision === '58' && r.source.includes('坏');
// The pipeline without these rows: each spelling is written as it would be, 坏 aside.
const isOurs = (line: string): boolean => {
	const f = line.split('\t');
	return f[1] === 'word' && f[9] === '58' && (f[3] ?? '').includes('坏');
};
const readBase: typeof readData = path => (path.endsWith('corrections.tsv') ? readData(path).split('\n').filter(l => !isOurs(l)).join('\n') : readData(path));
const lib = new SchemeLibrary(readBase);
const converter = new Converter(lib);
const t2s = lib.get('t2s');

const pi = new Set(PI);
for (const [project, file] of [['terrytian', 'TSPhrases'], ['terrytian', 'TGPhrases'], ['opencc', 'TSPhrases']] as const) {
	for (const [word, values] of lib.entries(project, file)) {
		const k = [...word];
		if (k.some((c, j) => c === '坏' && [...values[0]!][j] === '坯')) pi.add(word);
	}
}

// What the whole pipeline writes for a word in Traditional or in Simplified text (alone, a short word
// may read as either).
const FRAMES = { t: [...'這個說法：'], s: [...'这个说法：'] };
const written = (target: string, w: string, script: 't' | 's'): string => {
	const frame = FRAMES[script];
	return [...converter.convertText(target as never, frame.join('') + w + '。').map(p => p.output).join('')].slice(frame.length, frame.length + [...w].length).join('');
};

// Each spelling, with the words it spells: 壞 written 坏 among Traditional characters, and the whole
// word in Simplified. The row writes what the pipeline writes for the spelling, read as Traditional
// text, or as Simplified text if only a Simplified word gives it, with 坏 as the target writes 壞;
// nothing else changes. A row may not write a form foreign to the
// target (毀 in 毀坏: decision 45 keeps it from the text, but the general standard's route rewrites
// it), since what a row writes counts as the target's own form; such a spelling is left out and its
// 坏 is listed as any lone 坏.
interface Row { scheme: string; word: string; result: string; basis: string }
const rows: Row[] = [];
const notes: string[] = [];
const spells = new Map<string, { words: string[]; script: 't' | 's' }>();
for (const script of ['t', 's'] as const) {
	for (const w of [...DICTIONARY, ...TABLES]) {
		const s = script === 't' ? w.replaceAll('壞', '坏') : convertRun(t2s, w).output;
		if (!s.includes('坏')) continue;
		const known = spells.get(s);
		spells.set(s, { words: [...(known?.words ?? []), w], script: known?.script ?? script });
	}
}
const foreign = new Map(TARGETS.map(([, target]) => [target, new TargetTables(target, lib).foreign()]));
for (const [s, { words, script }] of spells) {
	const clash = [...pi].find(p => s.includes(p) || p.includes(s));
	if (clash) {
		notes.push(`${s} left out: overlaps ${clash}`);
		continue;
	}
	const from = [...new Set(words)].map(w => (DICTIONARY.includes(w) ? `教育部《重編國語辭典修訂本》詞目「${w}」` : `OpenCC、TerryTian 词表「${w}」`)).join('、');
	const k = [...s];
	const outs = TARGETS.map(([scheme, target]) => {
		// A Simplified word is read as Simplified text (坏家伙: 壞傢伙), any other as Traditional.
		const base = [...written(target, s, script)];
		const out = base.map((c, j) => (k[j] === '坏' ? (target === 's' ? '坏' : '壞') : c)).join('');
		return { scheme, target, out, bad: [...out].filter(c => foreign.get(target)!.has(c)) };
	});
	const bad = outs.filter(o => o.bad.length);
	if (bad.length) {
		notes.push(`${s} left out: ${bad.map(o => `${o.scheme} ${o.out} writes ${o.bad.join('')}`).join('; ')}`);
		continue;
	}
	for (const { scheme, out } of outs) rows.push({ scheme, word: s, result: out, basis: `「坏」在这里是「壞」：${from}` });
}
const ours = new Set(all.filter(r => r.layer === 'word' && !generated(r)).map(r => `${r.scheme}\t${r.source}`));
for (const r of rows) if (ours.has(`${r.scheme}\t${r.word}`)) notes.push(`${r.scheme} ${r.word}: another word row decides it`);

const sorted = rows.sort((a, b) => (a.scheme < b.scheme ? -1 : a.scheme > b.scheme ? 1 : a.word < b.word ? -1 : a.word > b.word ? 1 : 0));
const line = (r: Row): string => [r.scheme, 'word', 'map', r.word, r.result, 'no', r.basis, 'dictionary', '', '58'].join('\t');

if (process.argv.includes('--check')) {
	const want = new Set(sorted.map(line));
	const got = new Set(all.filter(generated).map(r => [r.scheme, r.layer, r.action, r.source, r.result.join(' '), r.doubt ? 'yes' : 'no', r.basis, r.level, r.gloss, r.decision].join('\t')));
	const missing = [...want].filter(k => !got.has(k));
	const extra = [...got].filter(k => !want.has(k));
	console.log(`decision 58 坏 word rows: ${want.size} generated, ${got.size} in corrections.tsv; ${missing.length} missing, ${extra.length} extra`);
	for (const k of [...missing.map(k => `missing\t${k}`), ...extra.map(k => `extra\t${k}`)].slice(0, 20)) console.log(k);
	for (const n of notes) console.log(n);
	process.exit(missing.length || extra.length ? 1 : 0);
}
console.error(`${sorted.length} rows; notes ${notes.length}`);
for (const n of notes) console.error('  ' + n);
console.log(sorted.map(line).join('\n'));
