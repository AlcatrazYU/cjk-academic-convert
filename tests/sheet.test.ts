// The list to look over, opened again (src/plugin/sheet.ts, decision 88): whatever happened to the note since, it
// shows the words that are still there as they are now. Sentences invented.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { segment } from '../src/core/segment.ts';
import type { Range } from '../src/core/segment.ts';
import { Follow, piecesOf, together, type Found, type Sheet } from '../src/plugin/sheet.ts';
import { Note } from './support/note.ts';

test('opened again, the list is the one the notice offered, as often as one likes', () => {
	const note = new Note('至于周末一代，他托人去问。');
	assert.equal(note.convert('tw'), false, 'nothing opens by itself');
	assert.equal(note.text, '至於週末一代，他託人去問。');
	const list = note.list();
	assert.ok(list.includes('週末/周末 1'), list.join(' '));
	assert.deepEqual(note.list(), list);
	assert.deepEqual(note.list('至於週末一代，他託人去問。'), list, 'the text just converted is still selected');
});

test('what could not be settled opens the list by itself, and stays first however often it is opened (decision 89)', () => {
	const note = new Note('这个周末，他一头乱发走进来，乱发又长。');
	assert.equal(note.convert('tw'), true);
	const list = note.list();
	assert.equal(list[0], '亂髮/亂發 2 ?');
	assert.ok(list.slice(1).every(l => !l.endsWith('?')) && list.includes('週末/周末 1'), list.join(' '));
	const written = note.text;
	note.pick('亂髮', '亂發', 1);
	assert.equal(note.text, '這個週末，他一頭亂髮走進來，亂發又長。');
	assert.deepEqual(note.list().slice(0, 2), ['亂髮/亂發 1 ?', '亂發/亂髮 1 ?'], 'a choice can be made again');
	note.undo();
	assert.equal(note.text, written);
	assert.deepEqual(note.list(), list);
	note.undo();
	assert.equal(note.text, '这个周末，他一头乱发走进来，乱发又长。');
	assert.deepEqual(note.list(), [], 'the conversion was undone');
	note.convert('tw', '乱发又长。');
	assert.deepEqual(note.list().filter(l => l.endsWith('?')), ['亂髮/亂發 1 ?'], 'only what was converted');
});

test('the note was edited: a word still there is listed where it is now, one that is gone is not', () => {
	const note = new Note('至于周末一代，形制已经变了。\n\n大家说好，这个周末再看，周末见。\n\n关于这件事，他托人去问。');
	note.convert('tw');
	note.write(`新的一段，另外写的。\n\n${note.text}`);
	note.replace('一代，', '那一代的器物，');
	note.replace('，週末見', '');
	assert.ok(note.list().includes('週末/周末 2'), note.list().join(' '));
	note.pick('週末', '周末');
	assert.equal(note.text, '新的一段，另外写的。\n\n至於周末那一代的器物，形制已經變了。\n\n大家說好，這個週末再看。\n\n關於這件事，他託人去問。');
	note.replace('託人', '請人');
	assert.ok(!note.list().some(l => l.includes('託')), note.list().join(' '));
	note.replace('這個週末', '`這個週末`');
	assert.ok(note.list().includes('周末/週末 1'), 'in code now: only the other is listed');
});

test('a paragraph was moved, split or joined: its words are found where they went', () => {
	const [a, b, c] = ['至于周末一代，形制已经变了，后来的人不知道。', '大家说好，下个月再看这一件。', '关于这件事，他托人去问，还没有回音。'];
	const note = new Note([a, b, c].join('\n\n'));
	note.convert('tw');
	const all = note.list().sort();
	const [x, y, z] = note.text.split('\n\n') as [string, string, string];
	for (const now of [[y, z, x], [z, x, y], [z, y, x], [x + y, z], [x.replace('，', '，\n\n'), y, z], [y, z.replace('去問', '去問一問'), '另外写的一段。', x.replace('一代', '那一代的器物')]]) {
		note.write(now.join('\n\n'));
		assert.deepEqual(note.list().sort(), all, note.text);
		note.undo();
	}
});

test('part of it was done, and undone: each word is in the form it has now', () => {
	const note = new Note('周末一代，这个周末，周末见，他托人去问。');
	note.convert('tw');
	const all = note.list();
	note.pick('週末', '周末');
	assert.deepEqual(note.list().filter(l => l.includes('末')).sort(), ['周末/週末 1', '週末/周末 2']);
	note.pick('週末', '周末', 1);
	assert.equal(note.text, '周末一代，這個週末，周末見，他託人去問。');
	note.undo();
	assert.equal(note.text, '周末一代，這個週末，週末見，他託人去問。');
	assert.deepEqual(note.list().filter(l => l.includes('末')).sort(), ['周末/週末 1', '週末/周末 2']);
	note.undo();
	assert.deepEqual(note.list(), all);
});

test('a form the user typed stays in the list as one more form', () => {
	const note = new Note('这个周末再看。');
	note.convert('tw');
	note.pick('週末', '週沫');
	assert.equal(note.text, '這個週沫再看。');
	assert.deepEqual(note.list(), ['週沫/週末/周末 1']);
});

test('a paragraph that begins alike is put before it: the word stays with its own', () => {
	const note = new Note('周末见面的人不多，后来都散了。\n\n另外一段。');
	note.convert('tw');
	note.write(`週末下雨，沒有出門，在家裡把舊書理了一遍。\n\n${note.text}`);
	note.pick('週末', '周末');
	assert.ok(note.text.includes('\n\n周末見面的人不多'), note.text);
	assert.deepEqual(note.list().filter(l => l.includes('末')), ['周末/週末 1']);
});

test('the conversion was undone: nothing to look over, until it is done again', () => {
	for (const source of ['周末一代的器物，这个周末再看。', '周末', '[[周末]]', '[[周末]] [[周末]]', '**周末**，见[[周末]]。']) {
		const note = new Note(source);
		note.convert('tw');
		const written = note.text;
		assert.ok(note.list().length);
		note.undo();
		assert.equal(note.text, source);
		assert.deepEqual(note.list(), [], source);
		note.write(written);
		assert.ok(note.list().length);
	}
	const note = new Note('周末');
	note.convert('tw');
	note.pick('週末', '周末');
	assert.deepEqual(note.list(), ['周末/週末 1'], 'chosen in the list, not undone');
});

test('several conversions of a note: all are listed, and what was converted twice by the last', () => {
	const note = new Note('他記著這件事。\n\n这个周末再看。');
	note.convert('s', '他記著這件事。');
	note.convert('tw', '这个周末再看。');
	assert.equal(note.text, '他记着这件事。\n\n這個週末再看。');
	assert.deepEqual(note.list().sort(), ['着/著 1', '週末/周末 1']);
	assert.deepEqual(note.list('這個週末再看。'), ['週末/周末 1']);
	note.convert('tw', '他记着这件事。');
	assert.ok(!note.list().some(l => l.startsWith('着')), note.list().join(' '));
	note.undo();
	assert.deepEqual(note.list().sort(), ['着/著 1', '週末/周末 1']);
});

test('a note converted a paragraph at a time keeps the list of each', () => {
	const count = 40;
	const note = new Note(Array.from({ length: count }, (_, i) => `第${'一二三四五六七八九十'[i % 10]!.repeat(1 + Math.floor(i / 10))}段，至于周末一代。`).join('\n\n'));
	for (let i = 0; i < count; i++) note.convert('tw', note.text.split('\n\n')[i]);
	assert.ok(note.list().includes(`週末/周末 ${count}`), note.list().join(' '));
});

test('text converted before, or written by hand: looked over when selected; Simplified text does not tell', () => {
	const note = new Note('他把想法托給古人。\n\n他记着这件事。\n\n这个周末再看。');
	assert.deepEqual(note.list(), []);
	assert.deepEqual(note.list('他记着这件事。'), []);
	assert.ok(note.simplified('他记着这件事。'));
	assert.ok(note.list('他把想法托給古人。')[0]!.startsWith('托給/'));
	note.pick('托給', '託給');
	assert.equal(note.text.split('\n')[0], '他把想法託給古人。');
	assert.ok(note.list()[0]!.startsWith('託給/托給'), note.list().join(' '));
	note.convert('tw', '这个周末再看。');
	note.write(`${note.text}想法托給古人。`);
	assert.equal(note.list('這個週末再看。想法托給古人。').length, 2, 'the new sentence beside what was converted');
	note.standard = 'hk';
	assert.ok(!note.list().some(l => l.startsWith('託給')), 'looked over by a standard no longer chosen');
	assert.ok(note.list().includes('週末/周末 1'));
});

test('a link without an alias gets one, and its word is found there after', () => {
	const note = new Note('见[[子云]]和[[周末]]，这个人。');
	note.convert('tw');
	assert.equal(note.text, '見[[子云]]和[[周末|週末]]，這個人。');
	assert.ok(note.list().some(l => l.startsWith('子云/子雲')), note.list().join(' '));
	note.pick('子云', '子雲');
	note.pick('週末', '周末');
	assert.equal(note.text, '見[[子云|子雲]]和[[周末|周末]]，這個人。');
	assert.ok(note.list().some(l => l.startsWith('子雲/子云')), note.list().join(' '));
	note.pick('子雲', '子云');
	assert.equal(note.text, '見[[子云|子云]]和[[周末|周末]]，這個人。');
});

test('a link to a heading of another note: the word is found in its alias, which has no “#”', () => {
	const note = new Note('见[[子云#周末]]和[[子云#周末#周末]]，这个人。');
	note.convert('tw');
	assert.equal(note.text, '見[[子云#周末|子云 > 週末]]和[[子云#周末#周末|子云 > 週末 > 週末]]，這個人。');
	assert.ok(note.list().includes('週末/周末 3'), note.list().join(' '));
	note.pick('週末', '周末', 2);
	assert.equal(note.text, '見[[子云#周末|子云 > 週末]]和[[子云#周末#周末|子云 > 週末 > 周末]]，這個人。');
	note.pick('子云', '子雲', 0);
	assert.equal(note.text, '見[[子云#周末|子雲 > 週末]]和[[子云#周末#周末|子云 > 週末 > 周末]]，這個人。');
	note.undo();
	note.undo();
	note.undo();
	assert.equal(note.text, '见[[子云#周末]]和[[子云#周末#周末]]，这个人。');
	assert.deepEqual(note.list(), [], 'the conversion was undone');
	const plain = new Note('見[[子雲#週末]]。');
	assert.ok(plain.list(plain.text).some(l => l.startsWith('週末/周末')), plain.list(plain.text).join(' '));
	plain.pick('週末', '周末');
	assert.equal(plain.text, '見[[子雲#週末|子雲 > 周末]]。');
	plain.pick('周末', '週末');
	assert.equal(plain.text, '見[[子雲#週末|子雲 > 週末]]。');
});

test('words over marks and characters of two units keep their place', () => {
	const note = new Note('𠮷說：这个**周**末再看，𠮷𠮷周末。');
	note.convert('tw');
	assert.equal(note.text, '𠮷說：這個**週**末再看，𠮷𠮷週末。');
	const places = note.list().filter(l => l.includes('末'));
	assert.equal(places.length, 2, note.list().join(' '));
	note.pick('週**末', '周**末');
	note.pick('週末', '周末');
	assert.equal(note.text, '𠮷說：這個**周**末再看，𠮷𠮷周末。');
	assert.equal(note.list().filter(l => l.includes('末')).length, 2);
});

test('a word is found by what stands around it, never in another word\'s place', () => {
	const follow = new Follow('甲乙丙。\n\n甲乙丙。', '新。\n\n甲乙新丙。\n\n甲丁丙。');
	assert.deepEqual(follow.word(0, 2, ['甲乙']), { from: 4, to: 6 });
	assert.equal(follow.word(6, 9, ['甲乙丙', '甲戊丙']), null);
	assert.deepEqual(follow.word(6, 9, ['甲乙丙', '甲丁丙']), { from: 11, to: 14 });
	assert.deepEqual(follow.left([{ from: 0, to: 3 }]), [{ from: 4, to: 6 }, { from: 7, to: 8 }]);
	assert.equal(new Follow('甲乙', '').word(0, 1, ['甲']), null);
	assert.equal(new Follow('甲乙', '完全不同的话').word(0, 1, ['甲']), null);
});

test('what was selected is found line by line, with what was written otherwise in it, and nothing beside it', () => {
	const before = '# 松\n\n見[[#松]]，再見[[#松]]。\n尾。';
	const now = '# 鬆\n\n先見[[#鬆]]，再見[[#松]]。\n尾。';
	const text = (note: string, ranges: readonly Range[]): string[] => ranges.map(r => note.slice(r.from, r.to));
	const selected = [{ from: 0, to: before.indexOf('，') }];
	assert.deepEqual(text(before, new Follow(before, before).lines(selected)), ['# 松\n\n見[[#松]]']);
	assert.deepEqual(text(now, new Follow(before, now).lines(selected)), ['# ', '見[[#鬆]]']);
	const sheet = { target: 'tw', text: before, selected, ranges: [], words: [], changes: [], picked: false } as Sheet;
	assert.deepEqual(text(now, together([sheet], now).selected), ['# ', '見[[#鬆]]']);
});

test('a very long note without any marks is listed in a moment (one piece holds it all)', () => {
	const text = '這個週末託人去看展覽，談到詩文的體制。'.repeat(16000);
	const word = (at: number, forms: string[]): Found => ({ from: at, to: at + 2, word: { forms, kind: 'word', rate: 0, undecided: false }, sheet: { target: 'tw' } }) as unknown as Found;
	const words = Array.from({ length: 16000 }, (_, i) => word(i * 19 + 2, ['週末', '周末']));
	const start = performance.now();
	const { pieces } = piecesOf(text, segment(text, [], [{ from: 0, to: text.length }]), words);
	assert.ok(performance.now() - start < 3000, `${Math.round(performance.now() - start)} ms`);
	assert.equal(pieces.length, 1);
	assert.equal(pieces[0]!.places.length, 16000);
	assert.equal(pieces[0]!.places.at(-1)!.start, 15999 * 19 + 2);
});
