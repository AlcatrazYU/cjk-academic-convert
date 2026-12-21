// Conversion with the real dictionaries and corrections: places to confirm, the context rules,
// script detection, the invariant and the edits to write. Sentences are invented.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convertRun, groupPlaces, InvariantError } from '../src/core/doubt.ts';
import type { Place } from '../src/core/doubt.ts';
import { checkInvariant, Converter, edits, writtenText } from '../src/core/convert.ts';
import { detectScripts } from '../src/core/detect.ts';
import { SchemeLibrary } from '../src/core/schemes.ts';
import type { SchemeId } from '../src/core/schemes.ts';
import type { Segmentation } from '../src/core/segment.ts';
import { readData } from './support/data.ts';

const lib = new SchemeLibrary(readData);
const converter = new Converter(lib);
const run = (id: SchemeId, s: string) => convertRun(lib.get(id), s);
const brief = (places: Place[]) => places.map(p => `${p.source}:${p.choices.join('/')}:${p.kind}${p.folded ? ':folded' : ''}`);

test('every scheme builds and keeps text that is not Han', () => {
	for (const id of ['s2gov', 's2tw', 's2hk', 's2jp', 't2s', 't2gov', 't2tw', 't2hk', 't2jp', 'jp2s', 'jp2gov', 'jp2tw', 'jp2hk'] as const) {
		const out = run(id, 'Note 1: 汉字 and kana かな, 2026.').output;
		assert.equal(out.replace(/\p{Script=Han}/gu, ''), 'Note 1:  and kana かな, 2026.', id);
	}
});

test('simplified to general standard traditional', () => {
	assert.equal(run('s2gov', '头发很长，Hello 世界').output, '頭髮很長，Hello 世界');
	assert.equal(run('t2s', '他靠著牆站著。').output, '他靠着墙站着。');
	assert.equal(run('t2jp', '戰爭').output, '戦争');
	assert.equal(run('jp2s', '戦争').output, '战争');
});

test('two words claiming one character are listed, the written text unchanged (decision 36)', () => {
	const r = run('s2gov', '保护发展');
	assert.equal(r.output, '保護髮展');
	assert.deepEqual(brief(r.places), ['护发:護髮/護發:overlap']);
});

test('a correction marked "no doubt" is not listed', () => {
	const r = run('s2gov', '苧麻');
	assert.equal(r.output, '薴麻');
	assert.deepEqual(r.places, []);
});

test('著 stays where it marks authorship, and is listed either way (decision 35)', () => {
	assert.deepEqual([run('t2s', '張三著《山海札記》').output, brief(run('t2s', '張三著《山海札記》').places)], ['张三著《山海札记》', ['著:著/着:multiple']]);
	assert.equal(run('t2gov', '王五著，青山出版社出版').output, '王五著，青山出版社出版');
	assert.equal(run('t2s', '他看著《山海札記》').output, '他看着《山海札记》');
});

test('岩 stays 岩 in Japanese, phrases included', () => {
	assert.equal(run('s2jp', '岩石和七星岩').output, '岩石和七星岩');
});

test('rare characters with an extension-block simplified form stay, and are listed (decision 22)', () => {
	const r = run('t2s', '韛');
	assert.equal(r.output, '韛');
	assert.deepEqual(brief(r.places), ['韛:韛/𫖔:rare']);
});

test('extension-block forms are listed: as another candidate, and where the table converts to one (decision 38)', () => {
	assert.deepEqual(brief(run('t2s', '蘋果').places), ['蘋:苹/𬞟:multiple']);
	const r = run('t2s', '趙孟頫的字');
	assert.equal(r.output, '赵孟𫖯的字');
	assert.deepEqual(brief(r.places), ['頫:𫖯/頫:rare']);
});

test('places are grouped by source text, one row per character (decision 21)', () => {
	const r = run('t2s', '他靠著牆站著。');
	const rows = groupPlaces(r.places);
	assert.equal(rows.length, 1);
	assert.equal(rows[0]!.places.length, 2);
});

test('the invariant: same number of code points, non-Han code points unchanged', () => {
	checkInvariant('汉字a', '漢字a');
	assert.throws(() => checkInvariant('汉字', '漢字字'), InvariantError);
	assert.throws(() => checkInvariant('汉a', '漢b'), InvariantError);
});

test('detection: kana means Japanese; a clause decides for itself; quotations judged apart', () => {
	const sets = (converter as unknown as { scriptSets(): Parameters<typeof detectScripts>[0] }).scriptSets();
	const scripts = (text: string) => detectScripts(sets, text, 's').map(s => `${text.slice(s.from, s.to)}=${s.script}`);
	assert.deepEqual(scripts('这是简体字。'), ['这是简体字。=s']);
	assert.deepEqual(scripts('這是繁體字。'), ['這是繁體字。=t']);
	assert.deepEqual(scripts('これは日本語です。'), ['これは日本語です。=j']);
	assert.deepEqual(scripts('他说：「這個問題很難」我们再谈。'), ['他说：「=s', '這個問題很難」=t', '我们再谈。=s']);
	assert.deepEqual(scripts('第一行这样写\n第二行這樣寫'), ['第一行这样写\n=s', '第二行這樣寫=t']);
});

test('a traditional quotation in simplified text is not converted again (方案 R6)', () => {
	const text = '他说：「這齣戲很長」我们一起去看了。';
	const out = converter.convertText('gov', text).map(p => p.output).join('');
	// The general standard writes 説 (TerryTian, after the 2013 table).
	assert.equal(out, '他説：「這齣戲很長」我們一起去看了。');
});

test('converting a note: wikilink targets get an alias, kept segments stay, edits only where changed', () => {
	const text = '看[[读书笔记]]和`代码`，然后[[已读]]';
	const seg = (from: number, to: number, kind: 'text' | 'keep' | 'wikilink') =>
		kind === 'keep' ? { kind, from, to, reason: 'structure' as const } : kind === 'wikilink' ? { kind, from, to, inTable: false } : { kind, from, to };
	const segmentation: Segmentation = {
		ranges: [{ from: 0, to: text.length, segments: [seg(0, 3, 'text'), seg(3, 7, 'wikilink'), seg(7, 10, 'text'), seg(10, 14, 'keep'), seg(14, 19, 'text'), seg(19, 21, 'wikilink'), seg(21, 23, 'text')] }],
		unknownNames: [],
	};
	const { pieces, report } = converter.convert('gov', text, segmentation);
	const out = edits(pieces);
	let written = text;
	for (const e of [...out].reverse()) written = written.slice(0, e.from) + e.insert + written.slice(e.to);
	assert.equal(written, '看[[读书笔记|讀書筆記]]和`代码`，然後[[已读|已讀]]');
	assert.equal(report.sent, 10);
	assert.equal(report.kept.structure, 2);
	const inTable = { ...pieces.find(p => p.wikilink)!, wikilink: { inTable: true } };
	assert.equal(writtenText(inTable), '读书笔记\\|讀書筆記');
});

test('a chosen candidate replaces the written one', () => {
	const [piece] = converter.convertText('gov', '保护发展');
	assert.ok(piece);
	assert.equal(writtenText(piece, new Map([[0, '護發']])), '保護發展');
	assert.equal(writtenText(piece, new Map([[0, '不在候选里']])), '保護髮展');
});

test('every written character says why, and a rule held back is recorded (decision 46)', () => {
	const why = (target: 'gov' | 'hk', text: string) => {
		const [p] = converter.convertText(target, text);
		assert.ok(p);
		return { output: p.output, basis: p.basis.flatMap((b, i) => (b === 'route' || b === 'source' ? [] : [`${i}:${b}`])), conflicts: p.conflicts };
	};
	// A variant both regions write stays, though the general standard's route changes it.
	assert.deepEqual(why('gov', '他把舊屋毀了。'), { output: '他把舊屋毀了。', basis: ['4:general'], conflicts: [{ i: 4, rule: 'foreign', over: 'general', held: 'regional-variant' }] });
	assert.deepEqual(why('gov', '敵軍日强，我軍日弱。').basis, ['3:general']);
	assert.deepEqual(why('gov', '涂先生来了').basis, ['0:surname']);
	assert.deepEqual(why('hk', '鳥の群れ'), { output: '鳥の羣れ', basis: ['2:japanese'], conflicts: [] });
});
