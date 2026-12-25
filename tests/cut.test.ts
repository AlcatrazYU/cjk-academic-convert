// Two words claiming one character in Simplified text: the ordinary words of the sentence decide which
// stands (src/core/cut.ts, decision 71). Sentences are invented.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Converter } from '../src/core/convert.ts';
import { Cues } from '../src/core/cues.ts';
import { Vocabulary } from '../src/core/cut.ts';
import { parseCell, Table } from '../src/core/table.ts';
import { CUES, ORDINARY, Tables } from '../src/core/tables.ts';
import type { Target } from '../src/core/tables.ts';
import { ICU, ordinaryWords } from '../scripts/tables/ordinary.ts';
import { readData } from './support/data.ts';

const converter = new Converter(new Tables(readData));
const written = (target: Target, text: string): string => converter.convertText(target, text, 0, 's').map(p => p.output).join('');

// 乙丙 is written 乙三, 丙 alone 丙; 辛壬癸 is written 辛九癸. How a text is read, its words apart.
const table = new Table(([['丙', '丙'], ['乙丙', '乙三'], ['丁', '四'], ['乙丁', '乙丁'], ['辛壬癸', '辛九癸']] as const).map(([w, out]) => [w, parseCell(w, out)]));
const reads = (words: string, text: string, alone = '', two: readonly string[] = []): string => {
	const chars = [...text];
	return table.take(chars, new Vocabulary(words, new Set(alone), new Set(two)).yielding(chars, table)).map(t => t.row?.out.join('') ?? chars[t.start]).join('|');
};

test('a word gives way where an ordinary word that crosses its edge has the character', () => {
	const singles = '80\t甲 乙 丙 丁 戊\n';
	assert.equal(reads(singles, '甲乙丙戊'), '甲|乙三|戊');
	assert.equal(reads(`${singles}90\t甲乙 丙戊\n`, '甲乙丙戊'), '甲|乙|丙|戊');
	// Not where both cuts are about as good, or no word crosses.
	assert.equal(reads(`${singles}90\t乙丙\n155\t甲乙 丙戊\n`, '甲乙丙戊'), '甲|乙三|戊');
	assert.equal(reads(`${singles}60\t甲 乙 丙\n`, '甲乙丙'), '甲|乙三');
});

test('where the character is left alone the word stays, unless the character is safe alone', () => {
	const words = '80\t甲 乙 丙 丁 戊\n70\t甲乙\n';
	assert.equal(reads(words, '甲乙丙'), '甲|乙三');
	assert.equal(reads(words, '甲乙丙', '丙'), '甲|乙|丙');
	// A word that keeps a character gives way as well: 丁 alone is 四.
	assert.equal(reads(words, '甲乙丁'), '甲|乙丁');
	assert.equal(reads(words, '甲乙丁', '丁'), '甲|乙|四');
});

test('a word far more often two gives way as soon as the cut that keeps it costs more (decision 114)', () => {
	const words = '80\t甲 乙 丙 丁 戊\n70\t甲乙\n60\t乙丙\n';
	// 甲乙|丙 150, 甲|乙丙 140: the word is in the cheaper cut.
	assert.equal(reads(words, '甲乙丙', '丙', ['乙丙']), '甲|乙三');
	const close = '80\t甲 乙 丙 丁 戊\n70\t甲乙\n75\t乙丙\n';
	assert.equal(reads(close, '甲乙丙', '丙'), '甲|乙三');
	assert.equal(reads(close, '甲乙丙', '丙', ['乙丙']), '甲|乙|丙');
});

test('a longer word gives way too where the character has a word of its own inside it', () => {
	// As 体制成 does in 体制|成为: 制 stands in 体制, though the word across the edge is 成为.
	const words = '80\t辛 壬 癸 子\n60\t癸子\n';
	assert.equal(reads(`${words}70\t辛壬\n`, '辛壬癸子'), '辛|壬|癸|子');
	assert.equal(reads(words, '辛壬癸子'), '辛九癸|子');
});

test('the words of the sentence decide between two words with a character in common (decision 71)', () => {
	const cases: ReadonlyArray<readonly [Target, string, string]> = [
		['tw', '一块石头发出闷响', '一塊石頭發出悶響'],
		['tw', '那国王后来不见了', '那國王後來不見了'],
		['tw', '大家在公司里长期共事', '大家在公司裡長期共事'],
		['tw', '这门生意面临困难', '這門生意面臨困難'],
		['tw', '我在一家私人公司做事', '我在一家私人公司做事'],
		['tw', '选拔须公开举行', '選拔須公開舉行'],
		['tw', '这台机器采用全新制造方法', '這臺機器採用全新製造方法'],
		['hk', '欧洲的文明复兴', '歐洲的文明復興'],
		['gov', '他收购并重组了工厂', '他收購並重組了工廠'],
		['jp', '石头发出声音', '石頭発出声音'],
	];
	for (const [target, text, want] of cases) assert.equal(written(target, text), want, text);
});

test('what was right stays right: the word is kept where the sentence does not tell against it', () => {
	const cases: ReadonlyArray<readonly [Target, string, string]> = [
		['tw', '营养能促进头发生长', '營養能促進頭髮生長'],
		['tw', '院子里有一只可爱的小猫', '院子裡有一隻可愛的小貓'],
		['tw', '双方签订书面条约', '雙方簽訂書面條約'],
		['tw', '结果将在下周公布', '結果將在下週公布'],
		['tw', '这是一件青铜制的器物', '這是一件青銅製的器物'],
		['tw', '离城三十里', '離城三十里'],
		['tw', '他中签了', '他中籤了'],
		['tw', '老师让他把四行并成了两行', '老師讓他把四行併成了兩行'],
		['tw', '弹簧立刻回复原状', '彈簧立刻回復原狀'],
		['tw', '农民种稻谷', '農民種稻穀'],
		['tw', '可怜白发生', '可憐白髮生'],
		['tw', '我对此并不明了', '我對此並不明瞭'],
		['tw', '交上周总结和周计划', '交上週總結和週計畫'],
		['tw', '周总结了前人的说法', '周總結了前人的說法'],
		['tw', '那艘船下落不明了', '那艘船下落不明了'],
		['tw', '县城以北四十里', '縣城以北四十里'],
		['hk', '两个文件应一并发给对方', '兩個文件應一併發給對方'],
	];
	for (const [target, text, want] of cases) assert.equal(written(target, text), want, text);
});

test('the ordinary words: Simplified, short and common, no number and no verb with its particle', () => {
	const cues = new Cues(readData(CUES));
	const list = ordinaryWords(path => (path === ICU ? ' # 注释\t1\n石头\t88\n石頭\t88\n做了\t70\n为了\t70\n三十\t60\nかな\t50\n鬼头鬼脑的\t60\n罕词\t136\n石\t75\n砳\t240\n' : ''), cues, w => !w.includes('頭'));
	const rows = new Map(list.trim().split('\n').map(line => line.split('\t') as [string, string]));
	const added = [...cues.set('also-a-word')].sort().join(' ');
	assert.deepEqual([...rows], [['70', '为了'], ['75', '石'], ['88', '石头'], ['90', added]]);
	// And the table itself: every word is there once.
	const all = readData(ORDINARY).split('\n').filter(line => /^\d/.test(line)).flatMap(line => line.split('\t')[1]!.split(' '));
	assert.equal(new Set(all).size, all.length);
	assert.ok(all.length > 80_000);
});
