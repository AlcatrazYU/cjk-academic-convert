// Reads tests/corpus/markdown.corpus (format described at the top of that file).

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Range } from '../../src/core/segment.ts';

export interface MarkdownCase {
	id: string;
	why: string;
	// The note, selection marks removed.
	text: string;
	// The selections; the whole note when the case marks none.
	ranges: Range[];
	expect: string;
}

const OPEN = '⦃';
const CLOSE = '⦄';

export function readMarkdownCorpus(): MarkdownCase[] {
	const source = readFileSync(join(import.meta.dirname, '..', 'corpus', 'markdown.corpus'), 'utf8');
	const cases: MarkdownCase[] = [];
	for (const block of source.split(/^=== /m).slice(1)) {
		const lines = block.split('\n');
		const id = lines[0].trim();
		const why = (lines.find(l => l.startsWith('why: ')) ?? '').slice(5);
		const mdAt = lines.indexOf('--- md');
		const expectAt = lines.indexOf('--- expect');
		if (mdAt < 0) throw new Error(`corpus case ${id} has no note`);
		const md = trimEnd(lines.slice(mdAt + 1, expectAt < 0 ? undefined : expectAt)).join('\n');
		const { text, ranges } = unmark(md);
		const expect = expectAt < 0 ? null : trimEnd(lines.slice(expectAt + 1)).join('\n');
		cases.push({ id, why, text, ranges, expect: expect ?? md });
	}
	return cases;
}

// Drops the blank lines that separate cases.
function trimEnd(lines: string[]): string[] {
	let end = lines.length;
	while (end > 0 && lines[end - 1] === '') end--;
	return lines.slice(0, end);
}

function unmark(md: string): { text: string; ranges: Range[] } {
	let text = '';
	const ranges: Range[] = [];
	let start = -1;
	for (const char of md) {
		if (char === OPEN) start = text.length;
		else if (char === CLOSE) {
			ranges.push({ from: start, to: text.length });
			start = -1;
		} else text += char;
	}
	if (ranges.length === 0) ranges.push({ from: 0, to: text.length });
	return { text, ranges };
}
