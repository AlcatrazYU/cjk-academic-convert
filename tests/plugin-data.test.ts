// The data main.js carries (scripts/plugin-data.ts): every file the converter reads is there, and
// what is packed unpacks to the same text.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inflateRawSync } from 'node:zlib';
import { Converter } from '../src/core/convert.ts';
import { STANDARDS, Tables } from '../src/core/tables.ts';
import type { Target } from '../src/core/tables.ts';
import { fromSimplified, rowsOf, toLookOver } from '../src/plugin/logic.ts';
import { dataFiles, packData } from '../scripts/plugin-data.ts';
import { readData } from './support/data.ts';
import { scoreCorpus } from './support/pitfalls.ts';
import { segmentOf } from './support/segments.ts';

const files = dataFiles(readData);

test('the plugin carries every data file the converter reads, over the whole pitfall corpus', () => {
	const missing = new Set<string>();
	const tables = new Tables(path => {
		if (!files.includes(path)) missing.add(path);
		return readData(path);
	});
	scoreCorpus(tables);
	assert.deepEqual([...missing], []);
});

test('with the packed files alone every target converts, lists and explains', () => {
	const back = JSON.parse(inflateRawSync(Buffer.from(packData(readData, files), 'base64')).toString('utf8')) as Record<string, string>;
	const converter = new Converter(new Tables(path => back[path] ?? assert.fail(`${path} is not packed`)));
	for (const target of ['s', ...STANDARDS, 'jp', 'old', 'kr'] as Target[]) {
		let rows = 0;
		for (const text of ['洪昇写了一出戏，他理发后去了山谷。', '洪昇於清初寫了長生殿，他看著鐘。', '欠席の理由を弁護士が述べた。障害がある。']) {
			const { pieces } = converter.convert(target, text, segmentOf(text, [{ from: 0, to: text.length }]));
			const written = { pieces, moved: (at: number) => at, ranges: [{ from: 0, to: text.length }] };
			const out = pieces.map(p => p.output).join('');
			for (const q of rowsOf(toLookOver(converter.review(target, out, segmentOf(out, fromSimplified(written))), written, converter.settled(target)))) {
				rows++;
				assert.deepEqual([...converter.meaningsOf(target, q.choices).keys()], q.choices);
			}
		}
		assert.ok(rows, `${target} lists something`);
	}
});

test('packed data unpacks to the same files', () => {
	const back = JSON.parse(inflateRawSync(Buffer.from(packData(readData, files), 'base64')).toString('utf8')) as Record<string, string>;
	assert.deepEqual(Object.keys(back).sort(), files);
	for (const path of files) assert.equal(back[path], readData(path), path);
});
