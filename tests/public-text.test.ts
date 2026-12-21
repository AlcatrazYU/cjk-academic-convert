// Rules for everything that is published with the repository.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');

// Text files under a folder, skipping dependencies; an absent folder gives none.
function textFiles(dir: string): string[] {
	if (!existsSync(dir)) return [];
	return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : textFiles(path);
		return /\.(ts|mjs|js|json|md|css|txt|tsv|corpus)$/.test(entry.name) ? [path] : [];
	});
}

function publicFiles(): string[] {
	const rootFiles = readdirSync(ROOT, { withFileTypes: true })
		.filter(entry => entry.isFile() && (/\.(md|json|mjs|css)$/.test(entry.name) || entry.name === 'LICENSE'))
		.filter(entry => entry.name !== 'CLAUDE.md')
		.map(entry => join(ROOT, entry.name));
	return [...rootFiles, ...['src', 'tests', 'docs', 'scripts', '.github'].flatMap(dir => textFiles(join(ROOT, dir)))];
}

// Public content uses no dashes (U+2013, U+2014, U+2015); commas, colons or brackets instead.
test('public files contain no dash characters', () => {
	const files = publicFiles();
	assert.ok(files.some(file => file.endsWith('README.md')), 'the scan finds the README');
	const offenders = files.filter(file => /[\u2013\u2014\u2015]/.test(readFileSync(file, 'utf8')));
	assert.deepEqual(offenders, []);
});
