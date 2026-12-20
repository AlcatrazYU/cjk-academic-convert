// The dictionary format, the tries and the engine's matching rules, on small invented dictionaries.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DictionaryGroup, parseDictionary, reverseDictionary, tofuRiskEntries, Trie } from '../src/core/dictionary.ts';
import { Engine } from '../src/core/engine.ts';
import { applyCorrections, listingRules, parseCorrections, toMap } from '../src/core/corrections.ts';

const trie = (text: string, name = 'd'): Trie => new Trie(parseDictionary(text, name).entries, name);

test('dictionary lines: key, tab, candidates; comments and stray whitespace skipped', () => {
	const d = parseDictionary('# comment\n甲\t乙 丙\n丁\t戊\t\n\n', 'x');
	assert.deepEqual(d.entries, [['甲', ['乙', '丙']], ['丁', ['戊']]]);
	assert.throws(() => parseDictionary('甲 乙', 'x'), /without a tab/);
});

test('reversed dictionary puts the reverse-prefer value first', () => {
	const d = parseDictionary('# @reverse-prefer: 乙 甲\n丙\t乙\n甲\t乙\n', 'x');
	assert.deepEqual(reverseDictionary(d), [['乙', ['甲', '丙']]]);
});

test('tofu-risk entries drop the key from their candidates', () => {
	const text = '# @tofu-risk: rare\n甲\t甲 𠀀\n乙\t丙\n';
	assert.deepEqual(tofuRiskEntries(text), [['甲', ['𠀀']]]);
});

test('trie: longest match, first entry for a key wins, astral keys', () => {
	const t = trie('甲\t一\n甲乙\t二\n甲\t三\n𠀀\t四\n');
	assert.equal(t.match('甲乙丙', 0)?.values[0], '二');
	assert.equal(t.match('甲丙', 0)?.values[0], '一');
	assert.equal(t.match('丙', 0), null);
	assert.equal(t.match('x𠀀', 1)?.end, 3);
	assert.deepEqual(t.matchAll('甲乙', 0).map(m => m.key), ['甲', '甲乙']);
});

test('group: short_circuit takes the first dictionary that matches, union the longest', () => {
	const a = trie('甲\t一\n', 'a');
	const b = trie('甲乙\t二\n', 'b');
	assert.equal(new DictionaryGroup([a, b]).match('甲乙', 0)?.dict, 'a');
	assert.equal(new DictionaryGroup([a, b], 'union').match('甲乙', 0)?.dict, 'b');
});

test('engine: stages in order, spans of the original input, candidates kept', () => {
	const engine = new Engine({
		normalization: [],
		segmentation: null,
		chain: [trie('甲乙\t丙丁\n戊\t己 庚\n', 'first'), trie('丙\t辛\n', 'second')],
	});
	const r = engine.inspect('甲乙x戊');
	assert.equal(r.output, '辛丁x己');
	const amb = r.tokens.flatMap(t => t.amb);
	assert.deepEqual(amb.map(a => [a.key, a.from, a.to, a.next]), [['戊', 3, 4, 1]]);
	assert.equal(engine.convertFrom(1, '丙'), '辛');
	assert.deepEqual(r.first.map(t => [t.from, t.to, t.out]), [[0, 2, '丙丁'], [2, 3, 'x'], [3, 4, '己']]);
});

test('engine: candidates of a later stage inside an earlier word cover the whole word', () => {
	const engine = new Engine({
		normalization: [],
		segmentation: null,
		chain: [trie('甲乙\t丙丁\n', 'first'), trie('丁\t戊 丁\n', 'second')],
	});
	const r = engine.inspect('甲乙x');
	assert.equal(r.output, '丙戊x');
	const amb = r.tokens.flatMap(t => t.amb);
	assert.deepEqual(amb.map(a => [a.key, a.from, a.to, a.next, a.candidates]), [['丁', 0, 2, 2, ['丙戊', '丙丁']]]);
});

test('engine: phrases never cross segmentation pieces', () => {
	const seg = trie('甲乙\t甲乙\n');
	const chain = [trie('乙丙\t一二\n乙\t三\n')];
	assert.equal(new Engine({ normalization: [], segmentation: seg, chain }).convert('甲乙丙'), '甲三丙');
	assert.equal(new Engine({ normalization: [], segmentation: null, chain }).convert('甲乙丙'), '甲一二');
});

test('engine: an ideographic description sequence stays together', () => {
	const engine = new Engine({ normalization: [], segmentation: null, chain: [trie('木\t林\n')] });
	assert.equal(engine.convert('⿰木木木'), '⿰木木林');
});

const HEADER = 'scheme\tlayer\taction\tsource\tresult\tdoubt\tbasis\tlevel\tgloss\tdecision\tcorpus\n';

test('corrections: default, remove, add and map on characters, map on words', () => {
	const rows = parseCorrections(
		HEADER +
			'x\tchar\tdefault\t甲\t丙\tyes\t\t\t\t\t\n' +
			'x\tchar\tremove\t乙\t丁\tno\t\t\t\t\t\n' +
			'x\tchar\tadd\t戊\t己\tyes\t\t\t\t\t\n' +
			'x\tchar\tmap\t庚\t辛 壬\tno\t\t\t\t\t\n' +
			'x\tword\tmap\t甲乙\t丙丁\tno\t\t\t\t\t\n',
	);
	const chars = toMap([['甲', ['乙', '丙']], ['乙', ['丁', '戊']], ['戊', ['戊']], ['庚', ['庚']]]);
	const phrases = toMap([]);
	applyCorrections(rows, phrases, chars);
	assert.deepEqual(Object.fromEntries(chars), { 甲: ['丙', '乙'], 乙: ['戊'], 戊: ['戊', '己'], 庚: ['辛', '壬'] });
	assert.deepEqual(Object.fromEntries(phrases), { 甲乙: ['丙丁'] });
});

test('listing rules: doubt column decides, a fold row always lists, remove rows decide nothing', () => {
	const rules = listingRules(
		parseCorrections(
			HEADER +
				'x\tchar\tdefault\t甲\t丙\tno\t\t\t\t\t\n' +
				'x\tchar\tremove\t甲\t丁\tyes\t\t\t\t\t\n' +
				'x\tchar\tfold\t乙\t戊\tno\t\t\t注\t\t\n' +
				'x\tchar\tdefault\t乙\t乙\tno\t\t\t\t\t\n',
		),
	);
	assert.deepEqual(rules.get('甲'), { listed: false, fold: null, gloss: '' });
	assert.deepEqual(rules.get('乙'), { listed: true, fold: '戊', gloss: '注' });
});

test('corrections: a malformed row is refused', () => {
	assert.throws(() => parseCorrections(HEADER + 'x\tchar\tswap\t甲\t乙\tno\n'), /row 2/);
	assert.throws(() => parseCorrections('a\tb\n'), /header/);
});
