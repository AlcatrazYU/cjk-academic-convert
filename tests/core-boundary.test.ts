// Invariant 7 (quality-plan §2.1): the core runs the same in Node and in Obsidian, so it never reaches
// for Obsidian, the disk, the process or the network itself; data comes in through ReadData and text
// goes out through the editor (as onenote-ferry tests/core-boundary.test.ts).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const CORE = join(import.meta.dirname, '..', 'src', 'core');

function sources(dir: string): string[] {
	return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) return sources(path);
		return entry.name.endsWith('.ts') ? [path] : [];
	});
}

test('core files import only other core files and touch no disk, process or network', () => {
	const offenders: string[] = [];
	for (const file of sources(CORE)) {
		// Code only: comments may name what is not done.
		const text = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
		for (const match of text.matchAll(/(?:^|\n)\s*(?:import|export)\s[^;]*?from\s+['"]([^'"]+)['"]/g)) {
			if (!match[1]!.startsWith('.')) offenders.push(`${file}: ${match[1]}`);
		}
		for (const word of ['process.', 'require(', 'fetch(', 'XMLHttpRequest', 'WebSocket', 'import(']) {
			if (text.includes(word)) offenders.push(`${file}: ${word}`);
		}
	}
	assert.deepEqual(offenders, []);
});
