// The dictionary format, the layers our corrections are laid over, the tables' own text and how they are
// read, and OpenCC's matching rules, on small invented dictionaries.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cellText, parseCell, Table } from '../src/core/table.ts';
import { read } from '../src/core/read.ts';
import type { Column } from '../src/core/read.ts';
import { Cues } from '../src/core/cues.ts';
import { Evidence } from '../src/core/evidence.ts';
import { CUES } from '../src/core/tables.ts';
import { Layers } from '../scripts/tables/layers.ts';
import { parseDictionary, rareForms, reverseDictionary } from '../scripts/tables/opencc.ts';
import { parseRows, sharedRows } from '../scripts/tables/rows.ts';
import { cellOf } from '../scripts/tables/words.ts';
import { OpenCC } from '../scripts/opencc.ts';
import { readData } from './support/data.ts';

test('dictionary lines: key, tab, candidates; comments and stray whitespace skipped; the first entry wins', () => {
	assert.deepEqual([...parseDictionary('# comment\n甲\t乙 丙\n丁\t戊\t\n\n甲\t己\n')], [['甲', ['乙', '丙']], ['丁', ['戊']]]);
	assert.throws(() => parseDictionary('甲 乙'), /no tab/);
});

test('reversed dictionary puts the reverse-prefer value first', () => {
	assert.deepEqual([...reverseDictionary('# @reverse-prefer: 乙 甲\n丙\t乙\n甲\t乙\n')], [['乙', ['甲', '丙']]]);
});

test('rare forms drop the key from their candidates', () => {
	assert.deepEqual([...rareForms('# @tofu-risk: rare\n甲\t甲 𠀀\n乙\t丙\n')], [['甲', ['𠀀']]]);
});

test('a row of a table reads back as it was written', () => {
	for (const [word, cell] of [['甲', '乙'], ['甲乙', '='], ['甲乙', '丙丁-'], ['甲乙', '=<'], ['甲', '乙|0-1:乙/丙?乙：一；丙：二'], ['甲乙', '=|0-2:甲乙/丙乙.|1-2:乙/丁?|#丙：三']] as const) assert.equal(cellText(word, parseCell(word, cell)), cell);
});

test('a table takes the longest word from the left, astral characters included', () => {
	const t = new Table([['甲', '一'], ['甲乙', '二三'], ['𠀀', '四']]);
	assert.equal(t.write('甲乙丙甲丙𠀀'), '二三丙一丙四');
	assert.equal(t.get('乙'), null);
});

test('a word only the target\'s own list has gives way to a word that crosses its end', () => {
	const t = new Table([['甲乙丙', '一乙丙<'], ['丙丁', '丙二'], ['丁戊', '丁戊-']]);
	assert.equal(t.write('甲乙丙'), '一乙丙');
	assert.equal(t.write('甲乙丙丁'), '甲乙丙二');
});

test('a character description stays together', () => {
	assert.equal(new Table([['木', '林']]).write('⿰木木木'), '⿰木木林');
});

const column = (...tables: [Table, Table?]): Column => ({ id: 'x', target: 'tw', tables, vocabulary: null, strays: null, pinned: new Set(), evidence: new Evidence(''), certain: new Set(), zhu: null, cues: new Cues(readData(CUES)), rare: new Map(), agreed: new Set() });

test('two words that share a character are listed where they write it differently, not where they agree', () => {
	const t = new Table([['甲乙', '甲一'], ['乙丙', '二丙'], ['丙丁', '丙丁']]);
	assert.deepEqual(read(column(t), '甲乙丙').places.map(p => [p.source, p.choices, p.kind]), [['甲乙', ['甲一', '甲二'], 'overlap']]);
	assert.deepEqual(read(column(t), '乙丙丁').places, []);
});

test('the second table reads what the first wrote; its places are of the text', () => {
	const r = read(column(new Table([['甲乙', '丙丁']]), new Table([['丁', '戊|0-1:戊/丁?']])), 'x甲乙');
	assert.equal(r.out.join(''), 'x丙戊');
	assert.deepEqual(r.places.map(p => [p.source, p.start, p.end, p.choices]), [['甲乙', 1, 3, ['丙戊', '丙丁']]]);
});

const HEADER = 'scheme\tlayer\taction\tsource\tresult\tdoubt\tbasis\tlevel\tgloss\tdecision\tcorpus\n';
const layered = (rows: string, chars: string, words = '') => {
	const layers = new Layers(path => (path === 'chars' ? chars : words), parseRows(HEADER + rows));
	return layers.route([{ words: ['words'], chars: 'chars', rows: 'x' }]);
};

test('corrections: default, remove, add and map on characters, map on words', () => {
	const { layers } = layered(
		'x\tchar\tdefault\t甲\t丙\tyes\t\t\t\t\t\n' +
			'x\tchar\tremove\t乙\t丁\tno\t\t\t\t\t\n' +
			'x\tchar\tadd\t戊\t己\tyes\t\t\t\t\t\n' +
			'x\tchar\tmap\t庚\t辛 壬\tno\t\t\t\t\t\n' +
			'x\tword\tmap\t甲乙\t丙丁\tno\t\t\t\t\t\n',
		'甲\t乙 丙\n乙\t丁 戊\n戊\t戊\n庚\t庚\n',
	);
	assert.deepEqual(Object.fromEntries(layers[0]!.forms), { 甲: ['丙', '乙'], 乙: ['戊'], 戊: ['戊', '己'], 庚: ['辛', '壬'], 甲乙: ['丙丁'] });
});

test('what is asked: the doubt column decides, a fold row folds, remove rows decide nothing', () => {
	const route = layered(
		'x\tchar\tdefault\t甲\t丙\tno\t\t\t\t\t\n' +
			'x\tchar\tremove\t甲\t丁\tyes\t\t\t\t\t\n' +
			'x\tchar\tfold\t乙\t戊\tno\t\t\t注\t\t\n' +
			'x\tchar\tdefault\t乙\t乙\tno\t\t\t\t\t\n' +
			'x\tchar\tdefault\t己\t己\tyes\t\t\t\t\t\n',
		'甲\t乙 丙 丁\n乙\t乙 戊\n己\t庚\n',
	);
	assert.deepEqual(cellOf(route, '甲').places, []);
	assert.deepEqual(cellOf(route, '乙').places, [{ start: 0, end: 1, forms: ['乙', '戊'], asked: false, gloss: '注' }]);
	assert.deepEqual(cellOf(route, '己').places, [{ start: 0, end: 1, forms: ['己', '庚'], asked: true, gloss: '' }]);
});

test('corrections: a malformed row is refused', () => {
	assert.throws(() => parseRows(HEADER + 'x\tchar\tswap\t甲\t乙\tno\n'), /swap/);
	assert.throws(() => parseRows('a\tb\n'), /header/);
});

test('shared words: a word row for each target that has a form, and a malformed line is refused', () => {
	assert.deepEqual(sharedRows('# note\nword\ttw\thk\n甲乙\t丙丁\n戊己\t\t庚辛\n').map(r => [r.scheme, r.layer, r.action, r.source, ...r.result, r.doubt]), [
		['s2tw', 'word', 'map', '甲乙', '丙丁', false],
		['s2hk', 'word', 'map', '戊己', '庚辛', false],
	]);
	assert.throws(() => sharedRows('甲乙\t丙丁\n'), /header/);
	assert.throws(() => sharedRows('word\ttw\n甲乙\t丙\n'), /甲乙/);
	assert.throws(() => sharedRows('word\ttw\n甲乙\n'), /甲乙/);
});

// OpenCC's own rules, for the comparison with it.
const theirs = (config: object, files: Record<string, string>): OpenCC => new OpenCC(path => (path.endsWith('.json') ? JSON.stringify(config) : (files[path.replace(/^.*\/|\.txt$/g, '')] ?? '')));
const file = (name: string) => ({ type: 'text', file: `${name}.txt` });

test('OpenCC: a short-circuit group takes the first dictionary that matches, a union the longest', () => {
	const files = { a: '甲\t一\n', b: '甲乙\t二三\n' };
	const group = (match_policy: string) => ({ conversion_chain: [{ dict: { type: 'group', match_policy, dicts: [file('a'), file('b')] } }] });
	assert.equal(theirs(group('short_circuit'), files).convert('x', '甲乙'), '一乙');
	assert.equal(theirs(group('union'), files).convert('x', '甲乙'), '二三');
});

test('OpenCC: stages in order; words never cross the pieces of the segmentation dictionary', () => {
	const files = { seg: '甲乙\t甲乙\n', one: '乙丙\t一二\n乙\t三\n', two: '三\t四\n' };
	const chain = [{ dict: file('one') }, { dict: file('two') }];
	assert.equal(theirs({ segmentation: { dict: file('seg') }, conversion_chain: chain }, files).convert('x', '甲乙丙'), '甲四丙');
	assert.equal(theirs({ conversion_chain: chain }, files).convert('x', '甲乙丙'), '甲一二');
	assert.equal(theirs({ conversion_chain: chain }, files).convert('x', '⿰乙丙乙'), '⿰乙丙四');
});
