// One word has one sense, and each target writes that sense in its own forms (decisions 82, 83). senses.tsv gives
// the senses of a character and the forms of each target; this test converts every word that holds such a character
// into all of them and asks whether the forms share a sense. Where they do not, sense-exceptions.tsv must say why.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Converter } from '../src/core/convert.ts';
import { Tables } from '../src/core/tables.ts';
import { disagreements, parseSenses, SENSES } from '../scripts/check/senses.ts';
import { readData } from './support/data.ts';

const converter = new Converter(new Tables(readData));
const senses = parseSenses(readData(SENSES));
const rows = (path: string): string[][] => readData(path).split('\n').filter(l => l && !l.startsWith('#')).slice(1).map(l => l.split('\t'));

test('every sense has a form for every target, and no two senses of a character are the same', () => {
	assert.ok(senses.of.size > 100, `${senses.of.size} characters`);
	const wrong: string[] = [];
	for (const [char, list] of senses.of) {
		if (new Set(list.map(s => JSON.stringify(s.forms))).size !== list.length) wrong.push(`${char}: two senses alike`);
		for (const s of list) if (s.forms.length !== senses.targets.length || s.forms.some(f => !f.length || f.some(x => [...x].length !== 1))) wrong.push(`${char}: ${s.gloss}`);
	}
	assert.deepEqual(wrong, []);
});

test('the targets write a word in one sense, or a reason says why not (decision 83)', () => {
	const words = readData('src/data/tables/simplified.tsv').split('\n').filter(l => l && !l.startsWith('#')).map(l => l.split('\t')[0]!);
	const { checked, found } = disagreements(converter, senses, words);
	assert.ok(checked > 40000, `${checked} words`);
	const reasons = new Map<string, string>();
	const wrong: string[] = [];
	for (const [char = '', forms = '', reason = '', list = ''] of rows('src/data/sense-exceptions.tsv')) {
		if (!reason) wrong.push(`${char} ${forms}: no reason`);
		for (const word of list.split(' ')) reasons.set(`${char} ${forms} ${word}`, reason);
	}
	const now = new Set(found.map(d => `${d.char} ${d.forms.join('')} ${d.word}`));
	assert.deepEqual(wrong, []);
	assert.deepEqual([...now].filter(k => !reasons.has(k)), [], 'an error, or a reason to write down');
	assert.deepEqual([...reasons.keys()].filter(k => !now.has(k)), [], 'no longer so: take the word out');
});
