// Conversion with the real dictionaries and corrections: places to confirm, the context rules,
// script detection, the invariant and the edits to write. Sentences are invented.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupPlaces, InvariantError } from '../src/core/place.ts';
import type { Place } from '../src/core/place.ts';
import { checkInvariant, Converter, edits, writtenText } from '../src/core/convert.ts';
import { detectScripts, KEPT } from '../src/core/detect.ts';
import { Tables } from '../src/core/tables.ts';
import type { Target } from '../src/core/tables.ts';
import { segment } from '../src/core/segment.ts';
import type { Segmentation, SyntaxNode } from '../src/core/segment.ts';
import { DIRECTIONS, readAs, readData, rowsFor } from './support/data.ts';
import type { Direction } from './support/data.ts';

const tables = new Tables(readData);
const converter = new Converter(tables);
const run = (id: Direction, s: string) => readAs(tables, id, s);
const brief = (places: Place[]) => places.map(p => `${p.source}:${p.choices.join('/')}:${p.kind}${p.folded ? ':folded' : ''}`);

test('every table reads and keeps text that is not Han', () => {
	for (const id of DIRECTIONS) {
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
	const r = run('s2gov', '标签名');
	assert.equal(r.output, '標籤名');
	assert.deepEqual(brief(r.places), ['标签:標籤/標簽:overlap:folded']);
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

test('rare characters with an extension-block simplified form stay, folded: one standard form each (decisions 22, 59)', () => {
	const r = run('t2s', '韛');
	assert.equal(r.output, '韛');
	assert.deepEqual(brief(r.places), ['韛:韛/𫖔:rare:folded']);
});

test('extension-block forms stay choices: folded, also where the table converts to one (decisions 38, 59)', () => {
	assert.deepEqual(brief(run('t2s', '蘋果').places), ['蘋:苹/𬞟:multiple:folded']);
	const r = run('t2s', '趙孟頫的字');
	assert.equal(r.output, '赵孟𫖯的字');
	assert.deepEqual(brief(r.places), ['頫:𫖯/頫:rare:folded']);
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
	const sets = (converter as unknown as { evidenceSets(): Parameters<typeof detectScripts>[0] }).evidenceSets();
	const scripts = (text: string) => detectScripts(sets, text, 's').map(s => `${text.slice(s.from, s.to)}=${s.script}`);
	assert.deepEqual(scripts('这是简体字。'), ['这是简体字。=s']);
	assert.deepEqual(scripts('這是繁體字。'), ['這是繁體字。=t']);
	assert.deepEqual(scripts('これは日本語です。'), ['これは日本語です。=j']);
	assert.deepEqual(scripts('他说：「這個問題很難」我们再谈。'), ['他说：「=s', '這個問題很難」=t', '我们再谈。=s']);
	assert.deepEqual(scripts('第一行这样写\n第二行這樣寫'), ['第一行这样写\n=s', '第二行這樣寫=t']);
});

test('detection over text joined around kept Markdown judges each piece as before (decision 51)', () => {
	const sets = (converter as unknown as { evidenceSets(): Parameters<typeof detectScripts>[0] }).evidenceSets();
	// | stands for kept Markdown (a link's address, code, an HTML tag) between two pieces of text.
	const scripts = (text: string) => {
		const t = text.replaceAll('|', KEPT);
		return detectScripts(sets, t, 's').map(s => `${t.slice(s.from, s.to).replaceAll(KEPT, '|')}=${s.script}`);
	};
	// A line nothing decides goes with the nearest line that is decided, Japanese included; not with
	// the whole text, which Japanese quotations can tip.
	assert.deepEqual(scripts('茶道\n茶道の作法を学ぶ'), ['茶道\n茶道の作法を学ぶ=j']);
	assert.deepEqual(scripts('### 目次\n原文：他通过考试\n引文：これは試験の話です'), ['### 目次\n原文：他通过考试\n=s', '引文：これは試験の話です=j']);
	assert.deepEqual(scripts('写法说明：\n- 「這」「这」都可以\n- 日本語では「です」を文末に置く'), ['写法说明：\n- 「=s', '這」=t', '「这」都可以\n=s', '- 日本語では「です」を文末に置く=j']);
	// A piece Japanese on its own stays Japanese in a Chinese line; Chinese pieces stay Chinese. A clause
	// with 这 is Chinese though it names something in kana (decision 62; decision 51 read it as Japanese).
	assert.deepEqual(scripts('参见|山田先生著、海辺の町の記録|。'), ['参见|=s', '山田先生著、海辺の町の記録|。=j']);
	assert.deepEqual(scripts('这本カタログ的用法|，请把这一节加进目录'), ['这本カタログ的用法|，请把这一节加进目录=s']);
	// A piece nothing decides goes with the nearest piece that is decided.
	assert.deepEqual(scripts('|貸出／返却|窓口で手続きします'), ['|貸出／返却|窓口で手続きします=j']);
	assert.deepEqual(scripts('我们的笔记里有|目次番号|，还有检索方法'), ['我们的笔记里有|目次番号|，还有检索方法=s']);
	// An undecided clause looks within its own piece first.
	assert.deepEqual(scripts('这是我写的批注|：其人本居於此，而後遷於西鄉。'), ['这是我写的批注|=s', '：其人本居於此，而後遷於西鄉。=t']);
});

test('a Japanese word selected alone, with no kana to tell it by, is read as Japanese (decision 112)', () => {
	const to = (target: Target, text: string): string => converter.convertText(target, text).map(p => p.output).join('');
	for (const [target, cases] of Object.entries({
		tw: [['予約', '預約'], ['花弁', '花瓣'], ['芸人', '藝人'], ['欠点', '缺點'], ['文芸復興', '文藝復興']],
		s: [['予約', '预约'], ['欠点', '缺点']],
		old: [['予約', '豫約'], ['猶予', '猶豫'], ['建筑', '建築'], ['今年的谷物收成很好。', '今年的\ufa54物收成很好。']],
		kr: [['予定', '豫定'], ['谷物의 价格이 올랐다.', '穀物의 價格이 올랐다.']],
	}) as Array<[Target, string[][]]>) for (const [text, want] of cases) assert.equal(to(target, text!), want, `${text} to ${target}`);
	// Chinese writes these too: they are read as Chinese.
	assert.equal(to('s', '授予學位'), '授予学位');
	assert.equal(to('tw', '可予批准。'), '可予批准。');
});

test('what is selected inside a Japanese note is Japanese, though it shows nothing itself (decision 112)', () => {
	const in_ = (note: string, part: string, target: Target): string => {
		const from = note.indexOf(part);
		const selected = { ranges: [{ from, to: from + part.length, segments: [{ kind: 'text' as const, from, to: from + part.length }] }], unknownNames: [] };
		return converter.convert(target, note, selected).pieces.map(p => p.output).join('');
	};
	assert.equal(in_('明日の舞台はとても楽しみです。', '舞台', 'old'), '舞臺');
	assert.equal(in_('これからの余暇の過ごし方を考える。', '余暇', 'tw'), '餘暇');
	assert.equal(in_('余先生明天到这里来。', '余先生', 'tw'), '余先生');
});

test('the Chinese part of a line that quotes Japanese is converted, though the line counts as Japanese (decision 98)', () => {
	const line = '「ありがとう」以后，他才回家。';
	const selected = { ranges: [{ from: 0, to: line.length, segments: [{ kind: 'text' as const, from: 0, to: line.length }] }], unknownNames: [] };
	const written = (target: Target): string => converter.convert(target, line, selected).pieces.map(p => p.output).join('');
	assert.equal(written('gov'), '「ありがとう」以後，他纔回家。');
	assert.equal(written('tw'), '「ありがとう」以後，他才回家。');
	// A title nothing decides still goes with the Japanese line under it.
	assert.equal(converter.convertText('tw', '目次\n「はじめに」は後で読む。', 0, 'j')[0]!.script, 'j');
});

test('小, 老 or 阿 and a surname is a person where what follows is what a person does (decision 107)', () => {
	const written = (target: Target, text: string): string => converter.convertText(target, text).map(p => p.output).join('');
	for (const s of ['小于没有说话。', '今天小于没有来。', '小于是我的同学。', '小于和我一起去。', '“小于不肯去。”', '阿于没有说话。', '小于同学很高兴。']) assert.match(written('tw', s), /[小阿]于/, s);
	for (const s of ['小钟没有说话。', '老钟笑了。', '阿钟不知道。']) assert.match(written('tw', s), /鍾/, s);
	// Less than, a clock, ginger, and words that begin with the two.
	for (const s of ['显著小于没有施肥的对照组。', '小于没有施肥的对照组。', '数值小于已经发表的结果。', '小于说明书中的规定。', '小于去年同期。', '小于给定值。', '小于不等于大于。', '误差小于来自仪器的误差。', '小于对照组。', '小于把手的宽度。', '声音很小于是我走近了。', '小于和小于等于。', '数值小于五。']) assert.ok(!/小于/.test(written('tw', s)), written('tw', s));
	for (const s of ['小钟不走了。', '老钟不走了。']) assert.match(written('tw', s), /鐘/, s);
	assert.equal(written('tw', '老姜去皮。'), '老薑去皮。');
	assert.match(written('tw', '小范围没有说清。'), /範圍/);
	// The other reading stays a choice.
	assert.deepEqual(converter.convertText('tw', '小于没有说话。').flatMap(p => p.places).map(p => p.choices), [['小于', '小於']]);
});

test('a surname before 总, 哥, 工 and the like, not before words that begin with them (decision 98)', () => {
	const tw = (text: string): string => converter.convertText('tw', text).map(p => p.output).join('');
	assert.equal(tw('于总说，涂总来了，于哥也来了。'), '于總說，涂總來了，于哥也來了。');
	assert.equal(tw('于总体上，于工作中，于哥伦比亚，于姐妹之间'), '於總體上，於工作中，於哥倫比亞，於姐妹之間');
	assert.equal(tw('后妈和干妈，云层很厚'), '後媽和乾媽，雲層很厚');
	assert.equal(tw('小涂说，从小涂鸦，小郁来了，老郁闷'), '小涂說，從小塗鴉，小郁來了，老鬱悶');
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

// Obsidian's nodes for **inner** or ==inner== starting at a (names as in tests/fixtures/markdown-nodes.json).
const marked = (kind: 'strong' | 'highlight', a: number, n: number): SyntaxNode[] => [
	[a, a + 2, `formatting_formatting-${kind}_${kind}`],
	[a + 2, a + 2 + n, kind],
	[a + 2 + n, a + 4 + n, `formatting_formatting-${kind}_formatting-${kind}-end_${kind}`],
];
const code = (a: number, n: number): SyntaxNode[] => [
	[a, a + 1, 'formatting_formatting-code_inline-code'],
	[a + 1, a + 1 + n, 'inline-code'],
	[a + 1 + n, a + 2 + n, 'formatting_formatting-code_formatting-code-end_inline-code'],
];
const written = (target: 's' | 'gov' | 'tw' | 'hk' | 'jp', text: string, nodes: SyntaxNode[]) => {
	const conversion = converter.convert(target, text, segment(text, nodes, [{ from: 0, to: text.length }]));
	let out = text;
	for (const e of [...edits(conversion.pieces)].reverse()) out = out.slice(0, e.from) + e.insert + out.slice(e.to);
	return { out, rows: conversion.rows.map(r => r.choices.map(c => c.replace(/[*=]/g, '')).join('/')), pieces: conversion.pieces };
};

test('text cut by bold or highlight converts as it would without them (decision 51)', () => {
	const cases: Array<['s' | 'gov' | 'tw' | 'hk' | 'jp', string, SyntaxNode[], string]> = [
		['s', 'これは**芸術**の話です。', marked('strong', 3, 2), 'これは**艺术**の话です。'],
		['tw', '日本の==弁護士==に相談した。', marked('highlight', 3, 3), '日本の==辯護士==に相談した。'],
		['gov', '日本の==弁護士==に相談した。', marked('highlight', 3, 3), '日本の==辯護士==に相談した。'],
		['s', '張三著**《山海札記》**', marked('strong', 3, 6), '张三著**《山海札记》**'],
		['gov', '**涂**先生来了。', marked('strong', 0, 1), '**涂**先生來了。'],
	];
	for (const [target, text, nodes, want] of cases) {
		const plain = text.replace(/\*\*|==/g, '');
		const a = written(target, text, nodes);
		const b = written(target, plain, []);
		assert.equal(a.out, want, text);
		assert.equal(a.out.replace(/\*\*|==/g, ''), b.out, text);
		assert.deepEqual(a.rows, b.rows, text);
	}
});

test('a place across formatting marks keeps them in every choice; other kept text ends a word (decision 51)', () => {
	const r = written('gov', '**乱**发', marked('strong', 0, 1));
	assert.equal(r.out, '**亂**髮');
	const piece = r.pieces.find(p => p.places.length)!;
	assert.equal(piece.source, '乱**发');
	assert.deepEqual(piece.places.map(q => q.choices), [['亂**髮', '亂**發']]);
	assert.equal(writtenText(piece, new Map([[0, '亂**發']])), '亂**發');
	// Inline code between two characters: no word across it (头发 would be 頭髮).
	assert.equal(written('gov', '头`x`发', code(1, 1)).out, '頭`x`發');
});

test('a chosen candidate replaces the written one', () => {
	const [piece] = converter.convertText('gov', '标签名');
	assert.ok(piece);
	assert.equal(writtenText(piece, new Map([[0, '標簽']])), '標簽名');
	assert.equal(writtenText(piece, new Map([[0, '不在候选里']])), '標籤名');
});

test('what a target writes for a word is in its table; what the text around decides says so (decision 46)', () => {
	const why = (target: 'gov' | 'hk', text: string) => {
		const [p] = converter.convertText(target, text);
		assert.ok(p);
		return { output: p.output, basis: p.basis.flatMap((b, i) => (b === 'table' ? [] : [`${i}:${b}`])) };
	};
	// A variant both regions write stays, though the general standard's route changes it.
	assert.deepEqual(why('gov', '他把舊屋毀了。'), { output: '他把舊屋毀了。', basis: [] });
	assert.deepEqual(why('gov', '敵軍日强，我軍日弱。'), { output: '敵軍日強，我軍日弱。', basis: [] });
	assert.deepEqual(why('gov', '涂先生来了').basis, ['0:surname']);
	assert.deepEqual(why('hk', '鳥の群れ'), { output: '鳥の羣れ', basis: ['2:foreign'] });
});

test('old forms in Japanese text become shinjitai for the Japanese target, the old form folded (decision 48)', () => {
	const [p] = converter.convertText('jp', '國語を學ぶ');
	assert.ok(p);
	assert.equal(p.output, '国語を学ぶ');
	assert.deepEqual(brief(p.places), ['國:国/國:multiple:folded', '學:学/學:multiple:folded']);
	// A compatibility ideograph is written as its unified character.
	const [q] = converter.convertText('jp', '\uFA1Eを広げる');
	assert.equal(q?.output, '羽を広げる');
});

test('variant forms become the common form for the Japanese target, folded, listed where there are several (decision 49)', () => {
	const [p] = converter.convertText('jp', '舘の主人と山嵜さん');
	assert.ok(p);
	assert.equal(p.output, '館の主人と山崎さん');
	assert.deepEqual(brief(p.places), ['舘:館/舘:multiple:folded', '嵜:崎/埼/嵜:multiple']);
	// What only JIS X 0208 writes stays; so does a character Chinese keeps apart.
	assert.equal(converter.convertText('jp', '焔を見て縄を繋ぐ')[0]?.output, '焔を見て縄を繋ぐ');
	// Chinese text converted to Japanese is in the common forms too, so that a second conversion changes nothing.
	const [c] = converter.convertText('jp', '這條綫索');
	assert.equal(c?.output, '這条線索');
	assert.deepEqual(brief(c!.places).filter(b => b.startsWith('綫')), ['綫:線/綫:multiple:folded']);
	assert.equal(converter.convertText('jp', '你好嗎')[0]?.output, '你好嗎');
});

// One stretch's written text and places, the pieces joined.
const both = (target: 's' | 'gov' | 'tw' | 'hk' | 'jp', text: string): { output: string; places: string[] } => {
	const pieces = converter.convertText(target, text);
	return { output: pieces.map(p => p.output).join(''), places: pieces.flatMap(p => brief(p.places)) };
};

test('the general standard\'s own forms Simplified writes otherwise are no evidence of Simplified (decision 55)', () => {
	// 藴 is the general standard's form of 蘊; alone it made 彼云 read as Simplified (彼雲).
	assert.equal(both('tw', '彼云藴真').output, '彼云蘊真');
	assert.equal(both('s', '那麽好').output, '那么好');
	// The Simplified set itself is unchanged: Taiwan still writes 蘊 and 麼 for them.
	assert.equal(both('tw', '藴藏著甚麽').output, '蘊藏著甚麼');
});

test('沈 and 彷 stay as written in the general standard; the inherited word is folded (decision 58 (1))', () => {
	assert.deepEqual(both('gov', '他沈思良久，說不出話'), { output: '他沈思良久，説不出話', places: ['沈思:沈思/沉思:multiple:folded'] });
	assert.deepEqual(both('gov', '這個說法彷彿有理'), { output: '這個説法彷彿有理', places: ['彷彿:彷彿/仿佛:multiple:folded'] });
	// A word ours replaces is converted character by character (璿 is only 璇).
	assert.equal(both('gov', '他吹璿簫').output, '他吹璇簫');
});

// Decision 59: asked only where two meanings are both ordinary; one right form is written without asking.
test('only places with two ordinary meanings are asked about (decision 59)', () => {
	const asked = (target: 'gov' | 'tw' | 'hk' | 'jp' | 's', text: string) => {
		const pieces = converter.convertText(target, text);
		return [pieces.map(p => p.output).join(''), ...pieces.flatMap(p => p.places).filter(q => !q.folded).map(q => q.choices.join('/'))];
	};
	const cases: Array<['gov' | 'tw' | 'hk' | 'jp' | 's', string, string[]]> = [
		// Two meanings: asked, whichever is written.
		['tw', '余以为不然', ['餘以為不然', '餘/余']],
		['tw', '这个时间不准', ['這個時間不準']],
		['gov', '才', ['纔', '纔/才']],
		['s', '魯迅著', ['鲁迅着', '着/著']],
		['tw', '仓库长300里', ['倉庫長300里', '0里/0裡']],
		// One right form for what the words leave over: not asked.
		['tw', '范某占了三成', ['范某占了三成']],
		['tw', '他签了名，已签收', ['他簽了名，已簽收']],
		['gov', '他克己复礼', ['他克己復禮']],
		['tw', '聊天后，他生发出新的想法', ['聊天後，他生發出新的想法']],
		['hk', '10天后再看这出戏', ['10天後再看這齣戲']],
		['tw', '桌面的计划', ['桌面的計畫']],
		['s', '他想像不出覆核的結果', ['他想象不出复核的结果']],
		// The words of the sentence settle it: not asked (decision 71).
		['tw', '老子云彩', ['老子雲彩']],
		['gov', '保护发展', ['保護發展']],
		// The word or the character beside settles it: not asked (second pass).
		['tw', '他不准进门', ['他不准進門']],
		['gov', '他才三岁，你才能懂', ['他纔三歲，你纔能懂']],
		['gov', '他的才能很高', ['他的才能很高']],
		['s', '乾燥的倉庫', ['干燥的仓库']],
		['s', '他笑著說，抱著書包走了', ['他笑着说，抱着书包走了']],
		['s', '他們配合著音樂跳舞', ['他们配合着音乐跳舞']],
		['s', '坐著', ['坐着']],
		['gov', '坐著', ['坐着']],
		['gov', '著名', ['著名']],
		['s', '壞掉的拉鍊', ['坏掉的拉链']],
		['s', '一群人站著', ['一群人站着']],
		// 著書 and 著述 themselves stay, though a verb may stand before them.
		['s', '他有著述三種', ['他有著述三种']],
		['s', '晚年著書自娛', ['晚年著书自娱']],
		// 藉 is 借 in today's Chinese, and may be itself in an older text.
		['s', '藉水力的推動', ['借水力的推动']],
		['s', '敢藉其力', ['敢藉其力', '藉/借']],
		['tw', '詩云', ['詩云']],
		['tw', '天上的云彩', ['天上的雲彩']],
		['tw', '绳子系在树上', ['繩子繫在樹上']],
		['tw', '历史系在三楼', ['歷史系在三樓']],
	];
	for (const [target, text, want] of cases) assert.deepEqual(asked(target, text), want, text);
});

test('two words claiming one character are asked about by meaning, where a row gives it (decision 59)', () => {
	const place = converter.convertText('tw', '他刚干了三天').flatMap(p => p.places).find(q => !q.folded)!;
	assert.deepEqual([place.kind, place.choices, place.gloss], ['overlap', ['剛乾', '剛幹'], '幹：做、主干；乾：干燥；干：干支、盾牌、冒犯；榦：井栏、筑墙的柱子（文言）']);
});

// Asking about a word the question itself explains (干燥 beside 乾燥) is what decision 59 forbids.
test('no example word of a gloss is asked about, and each is written as its gloss says (decision 59)', () => {
	const ROUTE: Record<string, ['gov' | 'tw' | 'hk' | 'jp' | 's', 's' | 't' | 'j']> = { s2gov: ['gov', 's'], s2tw: ['tw', 's'], s2hk: ['hk', 's'], s2jp: ['jp', 's'], t2s: ['s', 't'], t2gov: ['gov', 't'], jp2t: ['tw', 'j'] };
	const writtenIn = (target: 'tw' | 'jp', w: string) => [...converter.convertText(target, w, 0, 's').map(p => p.output).join('')];
	const bad: string[] = [];
	let checked = 0;
	for (const r of rowsFor(Object.keys(ROUTE).join('+'))) {
		if (!r.doubt || !r.gloss || r.layer !== 'char') continue;
		const [target, script] = ROUTE[r.scheme]!;
		for (const part of r.gloss.split('；')) {
			const [form, words] = part.split('：');
			for (const word of (words ?? '').replace(/（[^）]*）/g, '').split('、')) {
				const chars = [...word];
				const i = chars.findIndex(c => c === form || c === r.source);
				if (chars.length < 2 || i < 0) continue;
				const src = script === 's' ? [...chars] : writtenIn(script === 'j' ? 'jp' : 'tw', word);
				src[i] = r.source;
				checked++;
				const pieces = converter.convertText(target, src.join('') + (script === 'j' ? 'の' : ''), 0, script);
				const asked = pieces.some(p => p.places.some(q => !q.folded));
				// Japanese writes the gloss's Traditional form its own way.
				const written = [...pieces.map(p => p.output).join('')][i];
				if (asked || (target !== 'jp' && written !== form)) bad.push(`${r.scheme} ${src.join('')}: ${written}, ${form}${asked ? ', asked' : ''}`);
			}
		}
	}
	assert.ok(checked > 100, `${checked} words`);
	assert.deepEqual(bad, []);
});

test('a character with a second meaning written with another character lists both (decision 58 (2))', () => {
	const cases: Array<[string, string, string]> = [
		['這條鍊很長', '這條煉很長', '鍊:煉/鏈:multiple'],
		['閒', '閑', '閒:閑/間:multiple'],
		['這塊坏還沒燒過', '這塊坯還没燒過', '坏:坯/壞:multiple'],
		['這方印彫得很深', '這方印彫得很深', '彫:彫/雕/凋:multiple'],
		['秦晉戰於殽', '秦晉戰於淆', '殽:淆/崤/肴:multiple'],
		['他俛而不倦', '他俯而不倦', '俛:俯/勉:multiple'],
		['其地阨', '其地厄', '阨:厄/隘:multiple'],
	];
	for (const [text, output, place] of cases) {
		const got = both('gov', text);
		assert.equal(got.output, output, text);
		assert.ok(got.places.includes(place), `${text}: ${got.places.join(' ')}`);
	}
	// Simplified too: the second meaning is offered. 坏 stays 坏 first there: Simplified writes 坏 for
	// 壞, and a short clause with nothing to show its script is read as Traditional (破坏 is no 破坯).
	assert.ok(both('s', '秦晉戰於殽').places.includes('殽:淆/崤/肴:multiple'));
	assert.deepEqual(both('s', '這塊坏還沒燒過'), { output: '这块坏还没烧过', places: ['坏:坏/坯:multiple'] });
	for (const text of ['破坏', '好坏', '不好不坏']) assert.equal(both('s', text).output, text);
	// A word the inherited dictionary knows stays as it writes it, not listed.
	assert.deepEqual(both('gov', '閒來無事'), { output: '閑來無事', places: [] });
});

test('坏 in a word only 壞 makes is 壞, not listed; alone in Traditional text it is 坯 first (decision 58, 坏)', () => {
	// Simplified words inside Traditional text, and 坏 written for 壞 among Traditional characters.
	const huai: Array<[string, string, string]> = [
		['大水破坏了房屋', '大水破壞了房屋', '大水破坏了房屋'],
		['他敗坏了名聲', '他敗壞了名聲', '他败坏了名声'],
		['這件事败坏了風氣', '這件事敗壞了風氣', '这件事败坏了风气'],
	];
	for (const [text, traditional, simplified] of huai) {
		for (const [target, want] of [['gov', traditional], ['tw', traditional], ['hk', traditional], ['s', simplified]] as const) {
			const { output, places } = both(target, text);
			assert.equal(output, want, `${target} ${text}`);
			assert.deepEqual(places.filter(p => /[坏壞坯]/.test(p)), [], `${target} ${text}`);
		}
	}
	// Short clauses that could be read either way.
	for (const [text, traditional] of [['破坏', '破壞'], ['好坏', '好壞']]) {
		assert.deepEqual(both('gov', text!), { output: traditional, places: [] });
		assert.deepEqual(both('s', text!), { output: text, places: [] });
	}
	// 坏 that is 坯: the word writes it; alone it is listed. Taiwan and Hong Kong write 坏 for it.
	assert.deepEqual(both('gov', '他們用土坏蓋房子'), { output: '他們用土坯蓋房子', places: [] });
	assert.equal(both('tw', '他們用土坏蓋房子').output, '他們用土坏蓋房子');
	assert.deepEqual(both('gov', '這塊坏還沒燒過').places, ['坏:坯/壞:multiple']);
});

test('a variant written only in some words appears in no other word, written or offered (decision 58 (3))', () => {
	assert.deepEqual(both('gov', '这个说法仿佛有理'), { output: '這個説法仿佛有理', places: ['仿佛:仿佛/彷彿:multiple:folded'] });
	assert.deepEqual(both('gov', '昆仑山'), { output: '昆侖山', places: ['昆仑:昆侖/崑崙:multiple:folded'] });
	assert.equal(both('gov', '互相抵触').output, '互相牴觸');
	assert.deepEqual(both('gov', '崑曲'), { output: '昆曲', places: [] });
	assert.deepEqual(both('gov', '崑崙山'), { output: '崑崙山', places: ['崑崙山:崑崙山/昆侖山:multiple:folded'] });
	assert.equal(both('gov', '彿').output, '佛');
	const only = rowsFor('s2gov').filter(r => r.action === 'only');
	const words = new Map(only.map(r => [r.source, r.result]));
	const outside = (text: string): string[] =>
		[...text].flatMap((c, i) => {
			const ws = words.get(c);
			if (!ws) return [];
			const chars = [...text];
			return ws.some(w => [...w].some((x, j) => x === c && [...w].every((y, k) => chars[i - j + k] === y))) ? [] : [`${c}@${i}`];
		});
	const texts = ['这个说法仿佛有理', '仿佛', '昆仑山上', '昆曲', '互相抵触', '大抵相同', '佛教', '這個說法彷彿有理', '崑崙山脈', '崑曲', '這是崐山', '髣髴', '牴觸', '觝觸', '抵牾'];
	for (const text of texts) {
		for (const p of converter.convertText('gov', text)) {
			assert.deepEqual(outside(p.output), [], `${text} → ${p.output}`);
			// Each choice in the written text, as the user would get it.
			const chars = [...p.output];
			for (const place of p.places) {
				for (const choice of place.choices) {
					const chosen = [...chars.slice(0, place.start), ...choice, ...chars.slice(place.end)].join('');
					assert.deepEqual(outside(chosen), [], `${text}: ${chosen}`);
				}
			}
		}
	}
});

test('words of philology in Traditional and Japanese text (decision 86)', () => {
	const from = (script: 't' | 'j', target: 's' | 'jp', text: string): string => converter.convertText(target, text, 0, script).map(p => p.output).join('');
	// A name, 著 and who edited the book; a verb and its 着 beside it stays.
	assert.equal(from('t', 's', '李文著，張平校注'), '李文著，张平校注');
	assert.equal(from('t', 's', '他沿著，主編跟著'), '他沿着，主编跟着');
	assert.equal(from('t', 's', '《乾》《坤》兩卦，又說乾、坤二卦'), '《乾》《坤》两卦，又说乾、坤二卦');
	assert.equal(from('t', 's', '餅乾、坤包'), '饼干、坤包');
	// 冢 is great in 冢宰 and a tomb in 荒冢, for which Japanese writes 塚.
	assert.equal(from('t', 'jp', '冢宰過荒冢'), '冢宰過荒塚');
	assert.equal(from('j', 'jp', '冢宰'), '冢宰');
	// Forms Japanese fonts and codes do not have.
	assert.equal(from('t', 'jp', '拋棄、偷盜、弒君、篡位、花朵、俞樾'), '抛棄、偸盗、弑君、簒位、花朶、兪樾');
});

test('two words side by side are not read as a third in the middle (decision 106)', () => {
	const cases: Array<readonly [string, string]> = [
		['庄园制作为一种制度，户籍制为例外。', '莊園制作為一種制度，戶籍制為例外。'],
		['养老金发给老人，押金发还。', '養老金發給老人，押金發還。'],
		['赵王后来投降。', '趙王後來投降。'],
		['附录有地名表和人名表。', '附錄有地名表和人名表。'],
		['规范围绕权利展开。', '規範圍繞權利展開。'],
		['第一步是特征收集。', '第一步是特徵收集。'],
		['她对音乐的钟爱', '她對音樂的鍾愛'],
		['印度的种姓制度', '印度的種姓制度'],
		['他养了50只，又买3只（白的）。', '他養了50隻，又買3隻（白的）。'],
		// Where the third is meant, it is read.
		['制作精美的手表', '製作精美的手錶'],
		['制作为期三天，金发女郎', '製作為期三天，金髮女郎'],
	];
	for (const [text, want] of cases) assert.equal(converter.convertText('tw', text).map(p => p.output).join(''), want, text);
});
