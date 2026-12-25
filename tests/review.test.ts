// The list to look over after a conversion (src/core/review.ts, decision 87): what is listed and what is not,
// and that it stands where the note has it once the conversion is written. Sentences invented.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Converter, edits } from '../src/core/convert.ts';
import type { Piece } from '../src/core/convert.ts';
import { isHan } from '../src/core/han.ts';
import type { OwnWord } from '../src/core/own.ts';
import { Review } from '../src/core/review.ts';
import { REVIEW, Tables } from '../src/core/tables.ts';
import type { Target } from '../src/core/tables.ts';
import { fromSimplified, rowsOf, toLookOver } from '../src/plugin/logic.ts';
import type { Question, Written } from '../src/plugin/logic.ts';
import { readData } from './support/data.ts';
import { apply, segmentOf } from './support/segments.ts';

const converter = new Converter(new Tables(readData));

interface After {
	text: string;
	pieces: Piece[];
	rows: Question[];
	// Per row, the form written and the others, then how many places, and ? where it could not be settled.
	listed: string[];
}

// Convert, write, and list, as the plugin does (src/plugin/main.ts).
function after(target: Target, note: string, { own = [], parts = [note] }: { own?: OwnWord[]; parts?: string[] } = {}): After {
	converter.useOwnWords(own);
	const ranges = parts.map(p => ({ from: note.indexOf(p), to: note.indexOf(p) + p.length }));
	const { pieces } = converter.convert(target, note, segmentOf(note, ranges));
	const changes = edits(pieces);
	const moved = (at: number): number => at + changes.filter(c => c.to <= at && c.from < at).reduce((n, c) => n + c.insert.length - (c.to - c.from), 0);
	const written: Written = { pieces, moved, ranges: ranges.map(r => ({ from: moved(r.from), to: moved(r.to) })) };
	const text = apply(note, changes);
	const looked = converter.review(target, text, segmentOf(text, fromSimplified(written)));
	const list = toLookOver(looked, written);
	for (const p of list) assert.equal(text.slice(p.from, p.to), p.source, 'a piece stands where the note has it');
	const spans = list.flatMap(p => p.places.map(q => [p.from + [...p.source].slice(0, q.start).join('').length, p.from + [...p.source].slice(0, q.end).join('').length] as const)).sort((x, y) => x[0] - y[0]);
	spans.slice(1).forEach(([from], i) => assert.ok(from >= spans[i]![1], 'places do not overlap'));
	const rows = rowsOf(list);
	return { text, pieces: list, rows, listed: rows.map(r => `${r.choices.join('/')} ${r.places.length}${r.undecided ? ' ?' : ''}`) };
}

// The note after the user picked a form for the nth place of a row.
function picked({ text, pieces, rows }: After, now: string, form: string, nth = 0): string {
	const place = rows.find(r => r.choices[0] === now)!.places[nth]!;
	const piece = pieces.find(p => p.places.includes(place))!;
	return apply(text, edits(pieces, new Map([[piece, new Map([[piece.places.indexOf(place), form]])]])));
}

test('the counted lists: forms as long as their word, each once, and another form wherever one is listed', () => {
	for (const [target, path] of Object.entries(REVIEW)) {
		const seen = new Set<string>();
		for (const line of readData(path).split('\n').filter(l => l && !l.startsWith('#')).slice(1)) {
			const [kind, source, form, rate, others] = line.split('\t') as [string, string, string, string, string];
			const where = `${target}: ${line}`;
			assert.ok(kind === 'w' || kind === 'c', where);
			assert.ok(!seen.has(`${kind}${source}\t${form}`), where);
			seen.add(`${kind}${source}\t${form}`);
			const forms = [form, ...others.split(' ').filter(Boolean)];
			assert.ok(forms.every(f => [...f].length === [...source].length), where);
			assert.equal(new Set(forms).size, forms.length, where);
			assert.ok(/^\d+$/.test(rate) && Number(rate) <= 1000, where);
			if (kind === 'w' && Number(rate)) assert.ok(forms.length > 1 && Number(rate) >= 10, where);
			assert.ok([...source].some(isHan), where);
		}
	}
});

test('a word is looked up whole; one the texts do not have, by its characters', () => {
	const list = new Review('kind\ttext\tform\trate\tothers\nw\t甲乙\t甲乙\t80\t甲丙\nw\t丁乙\t丁乙\t0\t\nc\t乙\t乙\t30\t丙 戊\nc\t丁\t丁\t5\t己\n');
	assert.deepEqual(list.of([...'甲乙'], [...'甲乙']), { rate: 80, others: ['甲丙'] });
	assert.equal(list.of([...'丁乙'], [...'丁乙']), null);
	assert.deepEqual(list.of([...'庚乙'], [...'庚乙']), { rate: 30, others: ['庚丙', '庚戊'] });
	assert.equal(list.of([...'丁庚'], [...'丁庚']), null);
});

test('words official texts write another way are listed, the likeliest to be wrong first; others are not', () => {
	const { rows, listed } = after('tw', '至于周末一代的器物，他托人去问。这个周末再看，关于标准，以后再说。');
	assert.ok(listed.includes('週末/周末 2'), listed.join(' '));
	for (const word of ['關於', '標準', '以後']) assert.ok(!listed.some(l => l.includes(word)), listed.join(' '));
	const rates = rows.map(r => Math.max(...r.places.map(p => (p as { rate?: number }).rate ?? 0)));
	assert.deepEqual(rates, [...rates].sort((a, b) => b - a));
});

test('one place is changed and nothing else, after characters of two units, marks and links', () => {
	const all = after('tw', '𠮷𠮷说：至于周末一代，**这个周末**再看。[[周末]]和`周末`。');
	assert.equal(all.text, '𠮷𠮷說：至於週末一代，**這個週末**再看。[[周末|週末]]和`周末`。');
	assert.ok(all.listed.includes('週末/周末 3'), all.listed.join(' '));
	assert.equal(picked(all, '週末', '周末'), '𠮷𠮷說：至於周末一代，**這個週末**再看。[[周末|週末]]和`周末`。');
	assert.equal(picked(all, '週末', '周末', 1), '𠮷𠮷說：至於週末一代，**這個周末**再看。[[周末|週末]]和`周末`。');
	assert.equal(picked(all, '週末', '周末', 2), '𠮷𠮷說：至於週末一代，**這個週末**再看。[[周末|周末]]和`周末`。');
});

test('what was not selected is not listed', () => {
	const { listed } = after('tw', '前面的周末。中间的周末。后面的周末。', { parts: ['前面的周末', '后面的周末'] });
	assert.ok(listed.includes('週末/周末 2'), listed.join(' '));
});

test('what could not be settled comes first, once, in the form written', () => {
	const all = after('tw', '这个周末，他一头乱发走进来。');
	assert.equal(all.listed[0], '亂髮/亂發 1 ?');
	assert.equal(all.rows.filter(r => r.undecided).length, 1);
	assert.ok(all.listed.includes('週末/周末 1'), all.listed.join(' '));
	assert.ok(!all.listed.slice(1).some(l => /[髮發]/.test(l)), all.listed.join(' '));
	assert.equal(picked(all, '亂髮', '亂發'), '這個週末，他一頭亂發走進來。');
});

test('a word of the user\'s own that they want to be asked about comes first, as they write it', () => {
	const own = [{ s: '周末', t: '周末', j: '周末', ask: true }];
	const all = after('tw', '他托人去问，周末一代，体制如此。', { own });
	assert.equal(all.listed[0], '周末/週末 1 ?');
	assert.equal(all.rows[0]!.places[0]!.kind, 'own');
});

test('text of another script has its author\'s characters: only what the converter knew another form of', () => {
	assert.deepEqual(after('tw', '這個週末把想法托給他，體制如此。').listed, []);
	assert.deepEqual(after('jp', '大學で學ぶ。經濟の話をする。').listed, []);
	const { text, listed } = after('s', '他記著這件事，於是走了。');
	assert.equal(text, '他记着这件事，于是走了。');
	assert.ok(listed.some(l => l.startsWith('着/著')), listed.join(' '));
	assert.deepEqual(after('s', '他记着这件事。').listed, []);
});

test('the user\'s own words are not listed, nor do their forms of a character bring in others', () => {
	const weekend: OwnWord = { s: '周末', t: '周末', j: '周末' };
	assert.ok(!after('tw', '周末一代，体制如此。', { own: [weekend] }).listed.some(l => l.includes('周末')));
	const plain = after('tw', '他在家里写字，心里高兴。').listed;
	const inside = after('tw', '他在家里写字，心里高兴。', { own: [{ s: '里', t: '裏', j: '裏' }] });
	assert.equal(inside.text, '他在家裏寫字，心裏高興。');
	assert.deepEqual(inside.listed, plain.map(l => l.replaceAll('裡', '裏')));
});

test('text written before is looked over as it stands, a link too; Simplified text has no list', () => {
	converter.useOwnWords([]);
	const note = '他把想法托給古人，[[週末]]再寫。';
	const pieces = converter.review('tw', note, segmentOf(note, [{ from: 0, to: note.length }]));
	const rows = rowsOf(pieces);
	assert.deepEqual(rows.map(r => r.choices[0]), ['托給', '週末']);
	const link = pieces.find(p => p.wikilink)!;
	assert.equal(apply(note, edits(pieces, new Map([[link, new Map([[0, '周末']])]]))), '他把想法托給古人，[[週末|周末]]再寫。');
	assert.equal(apply(note, edits(pieces)), note);
	assert.deepEqual(converter.review('s', '他记着这件事。', segmentOf('他记着这件事。', [{ from: 0, to: 7 }])), []);
	assert.equal(converter.scriptOf('他把想法托給古人'), 't');
	assert.equal(converter.scriptOf('他把想法托给古人'), 's');
	assert.equal(converter.scriptOf('これは会議の話です'), 'j');
});

test('a word the converter wrote with another form in mind is listed too, last; a single character only by its measured rate (decision 99)', () => {
	const gov = after('gov', '水把颜色冲淡了，误差小于零。');
	assert.equal(gov.text, '水把顔色沖淡了，誤差小於零。');
	assert.ok(gov.listed.includes('沖淡/衝淡 1'), gov.listed.join('，'));
	assert.ok(gov.listed.includes('小於/小于 1'), gov.listed.join('，'));
	// 藤 may be 籐 for the converter; official texts show it is not worth a line.
	assert.ok(!after('tw', '藤本植物很多。').listed.some(r => r.includes('籐')));
});

test('Macao: what its gazette writes in two ways is listed, the form written first (decision 104)', () => {
	const mo = after('mo', '雇员每周一开会，了解编制。');
	assert.equal(mo.text, '僱員每周一開會，了解編制。');
	assert.ok(mo.listed.includes('每周/每週 1'), mo.listed.join('，'));
	assert.equal(picked(mo, '每周', '每週'), '僱員每週一開會，了解編制。');
});

test('a word that holds a measured one goes by its measure (decision 114)', () => {
	for (const [note, row] of [['他克制自己。', '他剋制/他克制 1'], ['你克制一下。', '你剋制/你克制 1']] as const) assert.deepEqual(after('gov', note).listed, [row]);
});
