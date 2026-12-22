// The converter's data as the plugin carries it: which files the converter reads, and those files
// packed into one string for main.js (JSON { path: text }, raw deflate, base64; src/plugin/data.ts
// unpacks it). Only what the converter reads is packed (Internal-6 §5).

import { deflateRawSync } from 'node:zlib';
import { Converter } from '../src/core/convert.ts';
import type { Target } from '../src/core/convert.ts';
import { SCHEMES, SchemeLibrary } from '../src/core/schemes.ts';
import type { ReadData, SchemeId } from '../src/core/schemes.ts';

const TARGETS: readonly Target[] = ['s', 'gov', 'tw', 'hk', 'jp'];

// Invented text in each script the converter tells apart, so that every rule builds its tables.
const SAMPLES = [
	'我们的发展和头发都在后面，台风过后，皇后看了一下表。',
	'我們的發展和頭髮都在後面，颱風過後，皇后看了一下錶。',
	'私たちの発展と髪は後ろにある。台風の後、皇后は表を見た。',
];

/** The data files the converter reads, in order. */
export function dataFiles(read: ReadData): string[] {
	const used = new Set<string>();
	const library = new SchemeLibrary(path => {
		used.add(path);
		return read(path);
	});
	for (const id of Object.keys(SCHEMES) as SchemeId[]) library.get(id);
	library.jpVariants();
	library.jpCommon();
	library.jpJoyo();
	const converter = new Converter(library);
	for (const target of TARGETS) for (const text of SAMPLES) converter.convertText(target, text);
	return [...used].sort();
}

/** The files, packed for main.js. */
export function packData(read: ReadData, files: readonly string[]): string {
	const json = JSON.stringify(Object.fromEntries(files.map(path => [path, read(path)])));
	return deflateRawSync(Buffer.from(json, 'utf8'), { level: 9 }).toString('base64');
}
