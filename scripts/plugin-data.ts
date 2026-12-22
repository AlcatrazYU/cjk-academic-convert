// The converter's data as the plugin carries it: which files the converter reads, and those files
// packed into one string for main.js (JSON { path: text }, raw deflate, base64; src/plugin/data.ts
// unpacks it). Only what the converter reads is packed (Internal-6 §5).

import { deflateRawSync } from 'node:zlib';
import { SchemeLibrary } from '../src/core/schemes.ts';
import type { ReadData } from '../src/core/schemes.ts';
import { TargetTables } from '../src/core/target.ts';
import type { Target } from '../src/core/target.ts';

const TARGETS: readonly Target[] = ['s', 'gov', 'tw', 'hk', 'jp'];

/** The data files the converter reads, in order. */
export function dataFiles(read: ReadData): string[] {
	const used = new Set<string>();
	const library = new SchemeLibrary(path => {
		used.add(path);
		return read(path);
	});
	for (const target of TARGETS) new TargetTables(target, library).build();
	return [...used].sort();
}

/** The files, packed for main.js. */
export function packData(read: ReadData, files: readonly string[]): string {
	const json = JSON.stringify(Object.fromEntries(files.map(path => [path, read(path)])));
	return deflateRawSync(Buffer.from(json, 'utf8'), { level: 9 }).toString('base64');
}
