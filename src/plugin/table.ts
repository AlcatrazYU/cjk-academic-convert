// The cells of a table that the user selected by dragging over them (click.ts), found in the text of the note by row
// and column.

import type { Text } from '@codemirror/state';
import type { Range } from '../core/segment.ts';

/** Where the text of each cell of a row is, without the spaces around it. A bar after a backslash is part of the cell. */
export function cellsOf(row: string): Range[] {
	const start = /^[\s>]*\|?/.exec(row)![0].length;
	const bars: number[] = [];
	for (let i = start; i < row.length; i++) {
		if (row[i] === '\\') i++;
		else if (row[i] === '|') bars.push(i);
	}
	// A row may end without a bar.
	if (row.slice((bars.at(-1) ?? start - 1) + 1).trim()) bars.push(row.length);
	return bars.map((to, k) => {
		const from = k ? bars[k - 1] + 1 : start;
		const cell = row.slice(from, to);
		const before = cell.length - cell.trimStart().length;
		return { from: from + before, to: from + Math.max(before, cell.trimEnd().length) };
	});
}

/**
 * The ranges of the marked cells of the table that begins at a line: `marked[row][column]`, the header first. Null if the
 * text there is not that table: nothing is to be converted by a guess.
 */
export function markedRanges(doc: Text, first: number, marked: ReadonlyArray<readonly boolean[]>): Range[] | null {
	const row = (k: number): { from: number; text: string } | null => (first + k <= doc.lines ? doc.line(first + k) : null);
	const [header, rule] = [row(0), row(1)];
	if (!header || !rule || !/^[\s>|:-]*-[\s|:-]*$/.test(rule.text) || cellsOf(header.text).length !== marked[0]?.length) return null;
	const out: Range[] = [];
	for (const [k, cells] of marked.entries()) {
		if (!cells.includes(true)) continue;
		// Between the header and the rows is the line of dashes.
		const line = row(k ? k + 1 : 0);
		if (!line?.text.includes('|')) return null;
		const places = cellsOf(line.text);
		// A row may have fewer cells than the header: the rest are empty.
		for (const [c, is] of cells.entries()) if (is && places[c] && places[c].to > places[c].from) out.push({ from: line.from + places[c].from, to: line.from + places[c].to });
	}
	return out;
}
