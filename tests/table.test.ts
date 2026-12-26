// The cells of a table selected by dragging over them (P211), found in the text of the note.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EditorState } from '@codemirror/state';
import { cellsOf, markedRanges } from '../src/plugin/table.ts';

const cut = (row: string): string[] => cellsOf(row).map(c => row.slice(c.from, c.to));

test('the cells of a row', () => {
	assert.deepEqual(cut('| 头发 | 发展 |'), ['头发', '发展']);
	assert.deepEqual(cut('头发 | 发展'), ['头发', '发展']);
	assert.deepEqual(cut('|头发||  |'), ['头发', '', '']);
	assert.deepEqual(cut('| [[后记\\|后面]] | 里 \\\\| 面 |'), ['[[后记\\|后面]]', '里 \\\\', '面']);
	assert.deepEqual(cut('> | 引 | 用 |'), ['引', '用']);
	assert.deepEqual(cut('  | 缩 | 进 |  '), ['缩', '进']);
});

test('the marked cells of a table are where they stand in the note', () => {
	const doc = EditorState.create({ doc: '前文\n\n| 头发 | 发展 | 后面 |\n| --- | :-: | ---: |\n| 里面 |  | 台风 |\n| 只有 |\n\n后文' }).doc;
	const text = (marked: boolean[][], first = 3): string[] | null => markedRanges(doc, first, marked)?.map(r => doc.sliceString(r.from, r.to)) ?? null;
	const [y, n] = [true, false];
	assert.deepEqual(text([[n, y, y], [n, y, y], [n, n, n]]), ['发展', '后面', '台风']);
	assert.deepEqual(text([[n, n, n], [y, n, n], [y, n, n]]), ['里面', '只有']);
	assert.deepEqual(text([[y, y, y], [y, y, y], [y, y, y]]), ['头发', '发展', '后面', '里面', '台风', '只有']);
	// Not that table: nothing is guessed.
	assert.equal(text([[y, y], [y, y]]), null);
	assert.equal(text([[y, y, y]], 1), null);
	assert.equal(text([[n, n, n], [n, n, n], [n, n, n], [y, n, n]]), null);
	assert.equal(text([[y, y, y]], 8), null);
});
