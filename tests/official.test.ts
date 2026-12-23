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
		['jp', '他划一条船', '他劃一条船'],
		['jp', '疏通知远', '疏通知遠'],
		['jp', '甲氏疏明乙氏撰', '甲氏疏明乙氏撰'],
	]);
	check('t', [['jp', '按地區劃分', '按地区劃分'], ['jp', '疏通知遠', '疏通知遠']]);
	check('j', [['s', '画一枚を描く', '画一枚を描く']]);
});
