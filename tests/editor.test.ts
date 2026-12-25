// Writing back to the note, on CodeMirror's own editor state: one transaction, which changes the
// selected characters and nothing else, whatever the editor's transaction filters would add.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EditorSelection, EditorState } from '@codemirror/state';
import { Converter, edits } from '../src/core/convert.ts';
import { segment } from '../src/core/segment.ts';
import { Tables } from '../src/core/tables.ts';
import { selectedRanges, writing } from '../src/plugin/editor.ts';
import { readData } from './support/data.ts';

const converter = new Converter(new Tables(readData));

// As Obsidian's do for lists and tables: a filter that adds a change of its own to every other one.
const meddling = EditorState.transactionFilter.of(tr => (tr.docChanged ? [tr, { changes: { from: 0, insert: '1. ' }, sequential: true }] : tr));

const NOTE = '3. 这是第一条，他的头发很长。\n5. 第二条，石头发烫。\n\n没有选中的头发。\n|表|头|\n|-|-|\n|干杯|后面|\n';

function written(state: EditorState): string {
	const text = state.doc.toString();
	const ranges = selectedRanges(state);
	const changes = edits(converter.convert('tw', text, segment(text, [], ranges)).pieces, new Map());
	return state.update(writing(changes)).state.doc.toString();
}

const select = (...parts: string[]): EditorState =>
	EditorState.create({
		doc: NOTE,
		selection: EditorSelection.create(parts.map(p => EditorSelection.range(NOTE.indexOf(p), NOTE.indexOf(p) + p.length))),
		extensions: [EditorState.allowMultipleSelections.of(true), meddling],
	});

test('only the characters selected change; filters of the editor add nothing', () => {
	// The filter does meddle with an ordinary change.
	const plain = select('石头').update({ changes: { from: 3, to: 4, insert: '這' } }).state.doc.toString();
	assert.ok(plain.startsWith('1. 3. '));
	assert.equal(written(select('他的头发很长', '石头发烫', '|干杯|后面|')), NOTE.replace('他的头发很长', '他的頭髮很長').replace('石头发烫', '石頭發燙').replace('|干杯|后面|', '|乾杯|後面|'));
});

test('one undo restores the note', () => {
	const before = select(NOTE.trimEnd());
	const text = before.doc.toString();
	const tr = before.update(writing(edits(converter.convert('tw', text, segment(text, [], selectedRanges(before))).pieces, new Map())));
	assert.notEqual(tr.state.doc.toString(), text);
	assert.equal(tr.changes.invert(before.doc).apply(tr.state.doc).toString(), text);
	// Every change writes as many characters as it takes out, so the selection still covers the same text.
	tr.changes.iterChanges((from, to, _from, _to, inserted) => assert.equal([...before.doc.sliceString(from, to)].length, [...inserted.toString()].length));
});

test('only the characters that differ are replaced, so what lies between them (a folded section, the cursor) stays', () => {
	const text = '# 历史\n\n大家说好，见[[图书馆]]，𠮷野家。';
	const changes = edits(converter.convert('tw', text, segment(text, [], [{ from: 0, to: text.length }])).pieces);
	assert.deepEqual(changes.map(c => [text.slice(c.from, c.to), c.insert]), [['历', '歷'], ['说', '說'], ['见', '見'], ['图书馆', '圖書館']]);
});
