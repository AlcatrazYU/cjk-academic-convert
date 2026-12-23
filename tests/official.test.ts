// Words written as each target's own official text writes them, and the six words Japan officially respelled
// (decision 72). Sentences are invented.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Converter } from '../src/core/convert.ts';
import { Tables } from '../src/core/tables.ts';
import type { Target } from '../src/core/tables.ts';
import { readData } from './support/data.ts';

const converter = new Converter(new Tables(readData));
const check = (from: 's' | 't' | 'j', cases: ReadonlyArray<readonly [Target, string, string]>): void => {
	for (const [target, text, want] of cases) assert.equal(converter.convertText(target, text, 0, from).map(p => p.output).join(''), want, `${from} to ${target}`);
};

test('a word is written as the official text of the target writes it', () => {
	check('s', [
		['tw', '他了解这份县志', '他了解這份縣志'],
		['hk', '委员会复核了申请，请尽快公布结果', '委員會覆核了申請，請盡快公布結果'],
		['jp', '会议预约和预算', '会議予約和予算'],
		['jp', '反复说明劳动合同', '反復説明労働合同'],
		// Only where 预 means beforehand; and Traditional text has already chosen its character.
		['jp', '他干预了杜预的注', '他干預了杜預的注'],
	]);
	check('t', [['jp', '他反覆說明', '他反覆説明']]);
});

test('the six words Japan respelled are written its way, and come back', () => {
	check('s', [
		['jp', '企划部的计划', '企画部的計画'],
		['jp', '行政区划图', '行政区画図'],
		['jp', '步伐整齐划一', '歩伐整斉画一'],
		['jp', '双方疏通意见', '双方疎通意見'],
		['jp', '提交疏明材料', '提交疎明材料'],
	]);
	check('t', [['jp', '企劃部的計劃', '企画部的計画'], ['jp', '行政區劃圖', '行政区画図']]);
	check('j', [
		['s', 'この計画は企画部が担当する', 'この计划は企划部が担当する'],
		['gov', '土地の区画を決める計画', '土地の區劃を決める計劃'],
		['tw', '計画と意思の疎通', '計畫と意思の疏通'],
		['hk', '画一的な計画', '劃一的な計劃'],
	]);
	// Japanese text too, so that what was converted to Chinese comes back.
	check('j', [['jp', 'この計劃は企劃部が担当する', 'この計画は企画部が担当する'], ['jp', 'この计划は企划部が担当する', 'この計画は企画部が担当する'], ['jp', '町を地区劃分する', '町を地区劃分する']]);
	// No other respelled word follows them.
	check('s', [['jp', '联合编辑', '聯合編輯']]);
});

test('not where two other words meet, nor in old texts', () => {
	check('s', [
		['jp', '按地区划分', '按地区劃分'],
		['jp', '重新设计划分标准', '重新設計劃分標準'],
		['tw', '重新设计划分标准', '重新設計劃分標準'],
		['jp', '建设计划分三期', '建設計画分三期'],
		['tw', '建设计划分三期', '建設計畫分三期'],
		['jp', '他划一条船', '他划一条船'],
		['jp', '疏通知远', '疏通知遠'],
		['jp', '甲氏疏明乙氏撰', '甲氏疏明乙氏撰'],
	]);
	check('t', [['jp', '按地區劃分', '按地区劃分'], ['jp', '疏通知遠', '疏通知遠']]);
	check('j', [['s', '画一枚を描く', '画一枚を描く']]);
});

// Decision 73: a character standing alone between words had only its default, and the default was wrong.
test('a character standing alone is written by the word it belongs to', () => {
	check('s', [
		['tw', '药材要曝干', '藥材要曝乾'],
		['hk', '药材要曝干', '藥材要曝乾'],
		['tw', '花冠钟状', '花冠鐘狀'],
		['tw', '他刚干完活', '他剛幹完活'],
		['tw', '该系带队参加比赛', '該系帶隊參加比賽'],
		['tw', '船队驶至洋面', '船隊駛至洋面'],
		['tw', '他侄女怕消息外泄', '他姪女怕消息外洩'],
		// Hong Kong law writes both, and 泄 stays as it is (decision 39).
		['hk', '他侄女怕消息外泄', '他姪女怕消息外泄'],
		['jp', '回复原状', '回復原状'],
	]);
	check('t', [['gov', '面向未來', '面向未來'], ['tw', '他的侄女', '他的姪女']]);
});

test('and not where the same characters belong to two words', () => {
	check('s', [
		['tw', '用来制止谣言', '用來制止謠言'],
		['tw', '立刻制定方案', '立刻制定方案'],
		['tw', '西洋面包', '西洋麵包'],
		['tw', '第二十出版社', '第二十出版社'],
		['tw', '虽云层很厚', '雖雲層很厚'],
		['jp', '来回复制', '来回複製'],
		['jp', '历史系长期招生', '歴史系長期招生'],
	]);
});

test('the Japanese word for labour is written the Chinese way, and no other word with its last character (decision 77)', () => {
	const written = (target: Target, text: string): string => converter.convertText(target, text).map(p => p.output).join('');
	for (const [target, text, want] of [
		['s', '労働時間を短縮する', '劳动时间を短缩する'],
		['tw', '労働時間を短縮する', '勞動時間を短縮する'],
		['hk', '勞働者有假期', '勞動者有假期'],
		['gov', '劳働者有假期', '勞動者有假期'],
		// Inside a Chinese sentence.
		['s', '这个労働组合成立了', '这个劳动组合成立了'],
		['gov', '這個労働組合成立了', '這個勞動組合成立了'],
		['jp', '这个劳动组合成立了', '這個労働組合成立了'],
		// The character by itself stays: it was made in Japan.
		['s', '休日も働く人', '休日も働く人'],
		['tw', '設備の稼働率', '設備の稼働率'],
		// Overwork, and the day after 过.
		['jp', '过劳动作要避免', '過労動作要避免'],
		['jp', '一起过劳动节', '一起過労働節'],
	] as const) assert.equal(written(target, text), want, `${target}: ${text}`);
});

test('an emperor\'s name, 后 and a comma or full stop are asked about: empress or after (decision 75)', () => {
	const ask = (text: string): string[] => converter.convertText('tw', text).flatMap(p => p.places.filter(q => !q.folded).map(q => q.choices.join(' ')));
	assert.deepEqual(ask('他拜见汉武帝后，回到家乡。'), ['漢武帝後， 漢武帝后，']);
	assert.deepEqual(ask('她是光武帝后，出身名门。'), ['光武帝后， 光武帝後，']);
	assert.deepEqual(ask('那位才女是文帝后。'), ['文帝后。 文帝後。']);
	// What stands beside it settles these.
	for (const text of ['刘备称帝后，封赏群臣。', '他拜见皇帝后，回到家乡。', '汉武帝后期国力下降。', '晋惠帝后（史书有传）。', '帝后，一同出席。']) assert.deepEqual(ask(text), [], text);
});
