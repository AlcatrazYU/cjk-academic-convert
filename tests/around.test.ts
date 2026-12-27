// What stands around a character tells how it is written (src/data/around.tsv, decision 136): each row is about one
// character, changes nothing else, and what it writes or doubts is listed after the conversion.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Converter, edits } from '../src/core/convert.ts';
import { KEPT } from '../src/core/detect.ts';
import { segment } from '../src/core/segment.ts';
import { AROUND, Tables, TARGETS } from '../src/core/tables.ts';
import type { Target } from '../src/core/tables.ts';
import { fromSimplified, toLookOver } from '../src/plugin/logic.ts';
import { readData } from './support/data.ts';
import { apply, segmentOf } from './support/segments.ts';

const converter = new Converter(new Tables(readData));
const without = new Converter(new Tables(path => (path === AROUND ? '' : readData(path))));
const lines = readData(AROUND).split('\n').filter(line => line && !line.startsWith('#')).map(line => line.split('\t'));
const lists = lines.filter(([kind]) => kind === 'let');
const rows = lines.filter(([kind]) => /^[stj]$/.test(kind!));

const write = (with_: Converter, target: Target, text: string): string => with_.convertText(target, text).map(p => p.output).join('');

// The characters the window lists after a conversion, with the forms it has for each.
function listed(target: Target, text: string): Map<string, string[]> {
	const { pieces } = converter.convert(target, text, segmentOf(text, [{ from: 0, to: text.length }]));
	const written = { pieces, moved: (at: number) => at, ranges: [{ from: 0, to: text.length }] };
	const out = pieces.map(p => p.output).join('');
	return new Map(toLookOver(converter.review(target, out, segmentOf(out, fromSimplified(written))), written, converter.settled(target)).flatMap(piece => piece.places.map(p => [p.source, p.choices] as const)));
}

test('the rows are whole: a script, targets, one character, one form, what to do and why', () => {
	const wrong = rows.filter(cells => cells.length < 10 || cells.length > 11 || !cells[1]!.split(',').every(t => (TARGETS as readonly string[]).includes(t)) || [...cells[2]!].length !== 1 || [...cells[3]!].length !== 1 || !['write', 'list', 'keep'].includes(cells[4]!) || !(cells[5] || cells[7] || cells[4] === 'list') || !/^\d+$/.test(cells[9]!));
	assert.deepEqual(wrong, []);
	assert.equal(lists.length + rows.length + 1, lines.length);
});

test('every list is used, and stands before the rows that use it', () => {
	for (const [, name] of lists) {
		const at = lines.findIndex(line => line[0] === 'let' && line[1] === name);
		assert.ok(lines.slice(at + 1).some(line => line.join('\t').includes(`{${name}}`)), name);
	}
});

test('no word is written twice in one cell', () => {
	const twice = lines.flatMap(line => line.slice(2, 9).flatMap(cell => { const words = cell.split(' '); return words.length > 2 ? words.filter((word, i) => word && words.indexOf(word) !== i).map(word => `${line.slice(0, 5).join(' ').slice(0, 40)}: ${word}`) : []; }));
	assert.deepEqual(twice, []);
});

const RIGHT: Array<[text: string, target: Target, out: string]> = [
	['他走進帳篷休息。', 's', '他走进帐篷休息。'],
	['貨款先入帳，再發貨。', 's', '货款先入账，再发货。'],
	['請標出座標的位置。', 's', '请标出坐标的位置。'],
	['講座標題寫錯了。', 's', '讲座标题写错了。'],
	['電腦螢幕壞了。', 's', '电脑荧幕坏了。'],
	['派出所著手調查。', 's', '派出所着手调查。'],
	['這支球隊以防守著稱。', 'hk', '這支球隊以防守著稱。'],
	['于国强来了。', 'tw', '于國強來了。'],
	// The end of the text is an edge as a mark is: a selection need not end in one.
	['于国强来了', 'tw', '于國強來了'],
	['张冲来了', 'tw', '張沖來了'],
	['他在診所著急', 's', '他在诊所着急'],
	['我家廁所著火', 'hk', '我家廁所着火'],
	['于是他来了。', 'tw', '於是他來了。'],
	['由于国强盛，百姓安居。', 'tw', '由於國強盛，百姓安居。'],
	['张冲来了。', 'tw', '張沖來了。'],
	['我方冲来了三个人。', 'tw', '我方衝來了三個人。'],
	['墨水还没干，别碰。', 'tw', '墨水還沒乾，別碰。'],
	['这件工作还没干，先等等。', 'tw', '這件工作還沒幹，先等等。'],
	['手机荧幕碎了。', 'tw', '手機螢幕碎了。'],
	// What the first version of the rows wrote wrong, by words that must not follow: there is always one more.
	['他铺地板干了二十年。', 'tw', '他鋪地板幹了二十年。'],
	['姜要去北京参加颁奖礼。', 'tw', '姜要去北京參加頒獎禮。'],
	['涂完药去了学校。', 'tw', '塗完藥去了學校。'],
	['余票都来了几张。', 'tw', '餘票都來了幾張。'],
	['于股民是个好消息。', 'tw', '於股民是個好消息。'],
	['陆冲是个新兴运动。', 'tw', '陸衝是個新興運動。'],
	['公司進帳子公司的分紅。', 's', '公司进账子公司的分红。'],
	['安全座標配在每輛車上。', 'gov', '安全座標配在每輛車上。'],
	['池塘邊的螢光顯得格外明亮。', 's', '池塘边的萤光显得格外明亮。'],
	['兩人合著眼動研究的論文。', 's', '两人合著眼动研究的论文。'],
];

test('the everyday sentences and those made to mislead are written right', () => {
	assert.deepEqual(RIGHT.map(([text, target]) => write(converter, target, text)), RIGHT.map(([, , out]) => out));
});

test('a character it writes otherwise is listed, with the form it would have had', () => {
	for (const [text, target] of RIGHT) {
		const [now, was] = [converter, without].map(with_ => [...write(with_, target, text)]);
		for (const [i, c] of now!.entries()) if (c !== was![i]) assert.ok([...listed(target, text)].some(([, choices]) => choices.some(choice => choice.includes(c)) && choices.some(choice => choice.includes(was![i]!))), `${target} ${text} ${c}`);
	}
});

test('what it cannot tell stays as it was, and is listed', () => {
	for (const [text, target, forms] of [['我认识于国强。', 'tw', ['於', '于']], ['店裡賣著名產。', 's', ['著', '着']], ['點點螢光在草叢裡飛。', 's', ['萤', '荧']]] as const) {
		assert.equal(write(converter, target, text), write(without, target, text));
		assert.deepEqual([...listed(target, text).values()].filter(choices => forms.every(f => choices.includes(f))).length, 1, text);
	}
});

test('a text without its characters is written and listed as without it', () => {
	const chars = new Set(rows.map(cells => cells[2]));
	const text = '他昨天說，關於這件事的標準，已經發布了。这个周末再看，发票要先复印。学校の図書館で借りた本。';
	assert.ok(![...text].some(c => chars.has(c)));
	for (const target of TARGETS) assert.deepEqual(converter.convertText(target, text), without.convertText(target, text));
});

test('kept text beside a character may be anything: nothing is written over it, and what reads on behind it is listed', () => {
	assert.equal(write(converter, 'tw', `${KEPT}涂完药走了。`), `${KEPT}塗完藥走了。`);
	assert.equal(write(converter, 'tw', `班长于${KEPT}国强来了。`), `班長於${KEPT}國強來了。`);
	const places = converter.convertText('tw', `班长于${KEPT}国强来了。`).flatMap(p => p.places);
	assert.deepEqual(places.filter(p => p.shown).map(p => [p.source, p.choices]), [['于', ['於', '于']]]);
});

test('a list, a quotation, a heading and a cell of a table begin a text; a link and code do not', () => {
	// The marks, a link and code, as Obsidian names them.
	const note = (text: string): string => {
		const nodes = [...text.matchAll(/^(?:> |- |# |\|)+|\|/gm)].map(m => [m.index, m.index + m[0].length, 'formatting_formatting-list_formatting-list-ul_list-1'] as [number, number, string]);
		for (const m of text.matchAll(/(\[\[)([^\]]*)\]\]/g)) nodes.push([m.index, m.index + 2, 'formatting-link_formatting-link-start'], [m.index + 2, m.index + 2 + m[2]!.length, 'hmd-internal-link'], [m.index + 2 + m[2]!.length, m.index + m[0].length, 'formatting-link_formatting-link-end']);
		for (const m of text.matchAll(/`[^`]*`/g)) nodes.push([m.index, m.index + m[0].length, 'inline-code']);
		nodes.sort((a, b) => a[0] - b[0]);
		return apply(text, edits(converter.convert('tw', text, segment(text, nodes, [{ from: 0, to: text.length }])).pieces));
	};
	for (const mark of ['', '- ', '> ', '# ', '> - ', '|']) {
		assert.equal(note(`甲。\n${mark}于国强来了。`), `甲。\n${mark}于國強來了。`);
		assert.equal(note(`甲。\n${mark}墨水还没干，别碰。`), `甲。\n${mark}墨水還沒乾，別碰。`);
	}
	assert.equal(note('甲|姜要切碎。|乙'), '甲|薑要切碎。|乙');
	// What the link or the code says may belong to the sentence, so 于 is not known to begin it.
	assert.equal(note('甲。\n[[会议]]于国强来了。'), '甲。\n[[会议|會議]]於國強來了。');
	assert.equal(note('甲。\n`会议`于国强来了。'), '甲。\n`会议`於國強來了。');
});
