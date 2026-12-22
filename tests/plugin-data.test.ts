// The data main.js carries (scripts/plugin-data.ts): every file the converter reads is there, and
// what is packed unpacks to the same text.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inflateRawSync } from 'node:zlib';
import { SchemeLibrary } from '../src/core/schemes.ts';
import { dataFiles, packData } from '../scripts/plugin-data.ts';
import { readData } from './support/data.ts';
import { scoreCorpus } from './support/pitfalls.ts';

const files = dataFiles(readData);

test('the plugin carries every data file the converter reads, over the whole pitfall corpus', () => {
	const missing = new Set<string>();
	const library = new SchemeLibrary(path => {
		if (!files.includes(path)) missing.add(path);
		return readData(path);
	});
	scoreCorpus(library);
	assert.deepEqual([...missing], []);
});

test('packed data unpacks to the same files', () => {
	const back = JSON.parse(inflateRawSync(Buffer.from(packData(readData, files), 'base64')).toString('utf8')) as Record<string, string>;
	assert.deepEqual(Object.keys(back).sort(), files);
	for (const path of files) assert.equal(back[path], readData(path), path);
});
