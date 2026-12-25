// The user dictionary (decision 85). Names and sentences invented.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Converter } from '../src/core/convert.ts';
import { ownWordFits, ownWordShown } from '../src/core/own.ts';
import type { OwnWord } from '../src/core/own.ts';
import type { Script } from '../src/core/detect.ts';
import { Tables, TARGETS } from '../src/core/tables.ts';
import type { Target } from '../src/core/tables.ts';
import { followed, ownWordsOf } from '../src/plugin/logic.ts';
import { readData } from './support/data.ts';

const converter = new Converter(new Tables(readData));
const own = (s: string, t: string, j: string): OwnWord => ({ s, t, j });
const write = (words: OwnWord[], target: Target, text: string, from?: Script): string => {
	converter.useOwnWords(words);
	return converter.convertText(target, text, 0, from).map(p => p.output).join('');
};

const YU = own('于国强', '于國強', '于国強');
const LI = own('里', '裏', '裏');

test('a word is written as the user has it, for each target and from each script', () => {
	assert.equal(write([], 'tw', '作者于国强'), '作者於國強');
	assert.equal(write([YU], 'tw', '作者于国强'), '作者于國強');
	assert.equal(write([YU], 'gov', '作者于国强'), '作者于國強');
	assert.equal(write([YU], 'jp', '作者于国强'), '作者于国強');
	assert.equal(write([YU], 's', '作者于國強寫道'), '作者于国强写道');
	assert.equal(write([YU], 'tw', '于国強さんは本を読んだ'), '于國強さんは本を讀んだ');
});

test('a word gives way to the ordinary words of the sentence', () => {
	const qian = own('于谦', '于謙', '于謙');
	assert.equal(write([qian], 'tw', '名臣于谦的诗'), '名臣于謙的詩');
	assert.equal(write([qian], 'tw', '对于谦虚的人'), '對於謙虛的人');
	assert.equal(write([qian], 'tw', '这个词用于谦称'), '這個詞用於謙稱');
	assert.equal(write([YU], 'tw', '由于国强撰写'), '由于國強撰寫');
	const zhu = own('李著', '李著', '李著');
	assert.equal(write([zhu], 's', '小李著急了', 't'), '小李着急了');
	assert.equal(write([zhu], 's', '見李著，頁九', 't'), '见李著，页九');
});

test('a character is written so where it is in no word, and in another form than the standard everywhere', () => {
	assert.equal(write([], 'tw', '这里有五公里'), '這裡有五公里');
	assert.equal(write([LI], 'tw', '这里有五公里'), '這裏有五公里');
	assert.equal(write([LI], 'tw', '邻里和里程'), '鄰里和里程');
	const yun = own('云', '云', '云');
	assert.equal(write([yun], 'tw', '老师云你太懒'), '老師云你太懶');
	assert.equal(write([yun], 'tw', '白云和云南'), '白雲和雲南');
});

test('Traditional text has the Traditional form of a word, not the Simplified one', () => {
	const leaf = own('丁里', '丁裏', '丁裏');
	assert.equal(write([leaf], 'tw', '第九丁里'), '第九丁裏');
	assert.equal(write([leaf], 'tw', '見第九丁裡', 't'), '見第九丁裏');
	assert.equal(write([leaf], 'tw', '見第九丁里', 't'), '見第九丁里');
	assert.equal(write([leaf], 's', '見第九丁裡', 't'), '见第九丁里');
});

test('what the user wrote is not asked about, and the rest of the text is as without it', () => {
	const text = '余以为不然，一头乱发，发卡丢了。';
	converter.useOwnWords([]);
	const before = converter.convertText('tw', text);
	assert.ok(before.some(p => p.places.some(q => !q.folded && q.source === '发卡')));
	converter.useOwnWords([own('发卡', '髮卡', '髪卡')]);
	const after = converter.convertText('tw', text);
	assert.ok(!after.some(p => p.places.some(q => q.source === '发卡')));
	assert.deepEqual(after.map(p => p.output), before.map(p => p.output.replace(/.卡/u, '髮卡')));
	assert.equal(after.flatMap(p => p.places).length, before.flatMap(p => p.places).length - 1);
	for (const p of after) for (const q of p.places) assert.equal([...p.output].slice(q.start, q.end).join(''), q.choices[0]);
	for (const target of TARGETS) {
		converter.useOwnWords([YU, LI]);
		const with_ = converter.convertText(target, text);
		converter.useOwnWords([]);
		assert.deepEqual(with_, converter.convertText(target, text), target);
	}
});

test('a word of forms that do not line up is not used', () => {
	assert.ok(ownWordFits(YU));
	assert.ok(ownWordFits(own('佐々木', '佐々木', '佐々木')));
	for (const w of [own('', '', ''), own('于国强', '于國', '于国強'), own('abc', 'abc', 'abc'), own('于-强', '于强強', '于-強'), own('于国强', '', '')]) assert.ok(!ownWordFits(w), JSON.stringify(w));
	assert.equal(write([own('于国强', '于國', '于国強')], 'tw', '作者于国强'), '作者於國強');
});

test('the forms not given are what the plugin writes, and a character its script lacks is put right', () => {
	converter.useOwnWords([]);
	// On its own a surname and one or two characters are taken for a name, unless they are a word.
	assert.deepEqual(converter.ownWord('s', '于国强', 'tw'), YU);
	assert.deepEqual(converter.ownWord('s', '钟启群', 'tw'), own('钟启群', '鍾啟群', '鍾啓群'));
	for (const [s, t] of [['余数', '餘數'], ['于是', '於是'], ['钟表店', '鐘錶店'], ['涂料厂', '塗料廠'], ['郁金香', '鬱金香'], ['范围内', '範圍內'], ['云计算', '雲計算']] as const) assert.equal(converter.ownWord('s', s, 'tw').t, t);
	assert.deepEqual(converter.ownWord('t', '于国强', 'tw'), YU);
	assert.deepEqual(converter.ownWord('t', '丁裏', 'tw'), own('丁里', '丁裏', '丁裏'));
	assert.deepEqual(converter.ownWord('j', '沢田', 'tw'), own('泽田', '澤田', '沢田'));
	assert.deepEqual(converter.ownWord('t', '', 'tw'), own('', '', ''));
});

test('a form follows the one being typed until the user types it', () => {
	const type = (word: OwnWord, form: Script, value: string, typed: Script[]): OwnWord => followed(word, form, converter.ownWord(form, word[form], 'tw'), converter.ownWord(form, value, 'tw'), new Set([...typed, form]));
	let word = own('', '', '');
	for (const s of ['于', '于国', '于国强']) word = type(word, 's', s, []);
	assert.deepEqual(word, YU);
	for (const t of ['國強', '于國強']) word = type(word, 't', t, ['s']);
	assert.deepEqual(word, YU);
});

test('saved words are read whatever was saved', () => {
	assert.deepEqual(ownWordsOf([{ s: ' 里 ', t: '裏', j: '裏' }, { s: '', t: ' ', j: '' }, null, 3, { t: '于省吾' }, { s: 5, t: '云', j: null }]), [LI, own('', '于省吾', ''), own('', '云', '')]);
	for (const saved of [undefined, null, 'x', {}]) assert.deepEqual(ownWordsOf(saved), []);
});

test('a word the user wants to be asked about is a question at each place, their form first', () => {
	const weekend = (ask: boolean): OwnWord => ({ ...own('周末', '周末', '周末'), ask });
	const places = (words: OwnWord[], target: Target, text: string) => {
		converter.useOwnWords(words);
		return converter.convertText(target, text).flatMap(p => p.places.filter(q => !q.folded)).map(q => `${q.source}>${q.choices.join('/')}${q.kind === 'own' ? '' : `(${q.kind})`}`);
	};
	assert.deepEqual(places([weekend(true)], 'tw', '到了周末一代，这个周末再看。'), ['周末>周末/週末', '周末>周末/週末']);
	assert.equal(write([weekend(true)], 'tw', '到了周末一代，这个周末再看。'), '到了周末一代，這個周末再看。');
	assert.deepEqual(places([weekend(false)], 'tw', '到了周末一代。'), []);
	// Left out by what was saved before the choice was there: written so everywhere.
	assert.deepEqual(places([own('周末', '周末', '周末')], 'tw', '到了周末一代。'), []);
	// Nothing to ask where the plugin writes it so itself, or where the word is not this one.
	assert.deepEqual(places([weekend(true)], 's', '到了周末一代。'), []);
	assert.deepEqual(places([weekend(true)], 'tw', '西周末年的器物。'), []);
	// What the plugin would ask there gives way, and stays elsewhere.
	const hair: OwnWord = { ...own('乱发', '亂髮', '乱髪'), ask: true };
	const both = places([hair], 'tw', '他一头乱发。');
	assert.deepEqual(both.filter(p => p.startsWith('乱发')).length, both.length);
});

test('a word everyone uses that the plugin writes as another word had better be asked about', () => {
	const better = (...forms: [string, string, string]): boolean => converter.betterAsked(own(...forms), ['tw', 'jp']);
	assert.ok(better('周末', '周末', '周末'));
	assert.ok(better('制作', '制作', '制作'));
	assert.ok(!better('于国强', '于國強', '于国強'));
	assert.ok(!better('里', '裏', '裏'));
	assert.ok(!better('里面', '裏面', '裏面'));
	assert.ok(!better('学校', '學校', '学校'));
});

test('the choice to be asked is saved with the word; anything else saved there is not', () => {
	assert.deepEqual(ownWordsOf([{ s: '周末', t: '周末', j: '周末', ask: true }, { s: '里', t: '裏', j: '裏', ask: 'yes' }]), [{ s: '周末', t: '周末', j: '周末', ask: true }, { s: '里', t: '裏', j: '裏' }]);
	const given = { ...own('教育', '教育', '教育'), kr: '教育', standard: 'tw' } as const;
	assert.deepEqual(ownWordsOf([{ ...given, old: ' ', jp: 'x' }, { ...given, kr: 5, standard: 'sg' }]), [given, own('教育', '教育', '教育')]);
});

test('a word is written in the forms of kyujitai and hanja, unless the user gives it others', () => {
	const words = (extra: Partial<OwnWord>): OwnWord[] => [{ ...own('教育', '教育', '教育'), ...extra }];
	assert.equal(write(words({}), 'kr', '教育与宗教'), '敎育與宗敎');
	assert.equal(write(words({ kr: '教育' }), 'kr', '教育与宗教'), '教育與宗敎');
	assert.equal(write(words({ kr: '教育' }), 'old', '教育与宗教'), '敎育與宗敎');
	assert.equal(write([{ ...own('教', '教', '教'), kr: '教' }], 'kr', '教育与宗教'), '教育與宗教');
	const fight = { ...own('战斗', '戰鬥', '戦闘'), old: '戰鬭' };
	assert.equal(write([fight], 'old', '战斗与斗争'), '戰鬭與鬪爭');
	// Text that has these forms already is known too, and stays.
	assert.equal(write([fight], 'old', '戰鬭與鬪爭', 't'), '戰鬭與鬪爭');
	assert.equal(write([{ ...own('于谦', '于謙', '于謙') }], 's', '于謙과 宗敎', 't'), '于谦과 宗教');
	// Forms that do not line up: the word is not used.
	assert.ok(!ownWordFits({ ...fight, old: '鬭' }));
	assert.equal(write([{ ...fight, old: '鬭' }], 'old', '战斗'), '戰鬪');
});

test('a form whose field is not shown does not keep the word from being used, and is not lost', () => {
	const word: OwnWord = { ...own('教育部', '教育部', '教育部'), kr: '教育' };
	const hidden = ownWordShown(word, { old: false, kr: false });
	assert.ok(!ownWordFits(word) && ownWordFits(hidden));
	assert.deepEqual([word.kr, hidden.kr], ['教育', undefined]);
	assert.equal(ownWordShown(word, { old: false, kr: true }).kr, '教育');
	assert.equal(ownWordShown({ ...word, kr: '敎育部' }, { old: false, kr: false }).kr, '敎育部');
});

test('a Traditional form follows the standard chosen, unless it is the user’s own', () => {
	const given = (t: string, standard: OwnWord['standard'] & string): OwnWord => ({ ...converter.ownWord('t', t, standard), standard });
	const min = given('于爲民', 'gov');
	assert.deepEqual((['gov', 'tw', 'hk', 'mo'] as const).map(target => write([min], target, '作者于为民来了')), ['作者于爲民來了', '作者于為民來了', '作者于為民來了', '作者于為民來了']);
	assert.equal(converter.ownForm('tw', min), '于為民');
	assert.deepEqual((['gov', 'tw', 'hk'] as const).map(target => converter.ownForm(target, given('鍾啟羣', 'hk'))), ['鍾啓群', '鍾啟群', '鍾啟羣']);
	// 裏 is the usual form in Hong Kong: for Taiwan 裡. Given for Taiwan it is a choice, and stays.
	assert.equal(write([given('裏', 'hk')], 'tw', '这里'), '這裡');
	assert.equal(write([given('裏', 'tw')], 'tw', '这里'), '這裏');
	assert.equal(write([given('裏', 'tw')], 'hk', '这里'), '這裏');
	// Saved before the standard was: as it is.
	assert.equal(write([own('于为民', '于爲民', '于為民')], 'tw', '作者于为民来了'), '作者于爲民來了');
});
