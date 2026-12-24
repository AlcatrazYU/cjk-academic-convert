// The converter's data as the plugin carries it: which files the converter reads, and those files
// packed into one string for main.js (JSON { path: text }, raw deflate, base64; src/plugin/data.ts
// unpacks it). Only what the converter reads is packed (Internal-6 §5).

import { deflateRawSync } from 'node:zlib';
import { Tables, TARGETS } from '../src/core/tables.ts';
import type { ReadData } from '../src/core/tables.ts';

/** The data files the converter reads, in order. */
export function dataFiles(read: ReadData): string[] {
	const used = new Set<string>();
	const tables = new Tables(path => {
		used.add(path);
		return read(path);
	});
	tables.cues();
	tables.scripts();
	for (const target of TARGETS) for (const script of ['s', 't', 'j'] as const) tables.column(target, script);
	for (const target of TARGETS) tables.review(target);
	return [...used].sort();
}

/** The files, packed for main.js. */
export function packData(read: ReadData, files: readonly string[]): string {
	const json = JSON.stringify(Object.fromEntries(files.map(path => [path, read(path)])));
	return deflateRawSync(Buffer.from(json, 'utf8'), { level: 9 }).toString('base64');
}
