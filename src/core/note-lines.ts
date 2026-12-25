// What Obsidian's syntax tree does not tell about a note, read from its lines: the tables it does not name, the
// labels in square brackets that are names and not text, and the names other programs look for (decision 111).

import type { Range } from './segment.ts';

// What may stand before the text of a line: indentation, quote marks, and the marks of lists and tasks.
const BEFORE = String.raw`[ \t]*(?:(?:>|[-*+](?=[ \t])|\d+[.)](?=[ \t])|\[.\](?=[ \t]))[ \t]*)*`;
const START = new RegExp(`^${BEFORE}`, 'u');
// The line under the head of a table.
const DIVIDER = /^\|?[ \t]*:?-+:?[ \t]*(?:\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/;
// Lines that end a table: headings, fences and rules.
const OTHER = /^(?:#{1,6}[ \t]|```|~~~|(?:[-*_][ \t]*){3,}$)/;

const depth = (line: string): number => (START.exec(line)![0].match(/>/g) ?? []).length;
const body = (line: string): string => line.slice(START.exec(line)![0].length);
const divides = (line: string | undefined): boolean => line !== undefined && line.includes('|') && DIVIDER.test(line.replace(/^[ \t>]*/, ''));

// The rows of the note's tables: the head, and the lines after the divider with no break between. Read once, the
// first time it is asked.
export function tablesOf(text: string): (at: number) => boolean {
	let rows: Range[] | null = null;
	const read = (): Range[] => {
		const out: Range[] = [];
		const lines = text.split('\n');
		let from = 0;
		// The depth of quoting of the table the line before is in.
		let within: number | null = null;
		lines.forEach((line, i) => {
			const to = from + line.length;
			if (within !== null && (!body(line).trim() || OTHER.test(body(line)) || depth(line) !== within)) within = null;
			if (i > 0 && divides(line) && lines[i - 1]!.trim()) within = depth(line);
			if (within !== null || (line.includes('|') && divides(lines[i + 1]))) out.push({ from, to });
			from = to + 1;
		});
		return out;
	};
	return at => {
		rows ??= read();
		let low = 0;
		let high = rows.length;
		while (low < high) {
			const mid = (low + high) >> 1;
			if (rows[mid]!.to < at) low = mid + 1;
			else high = mid;
		}
		return low < rows.length && rows[low]!.from <= at;
	};
}

const normal = (label: string): string => label.trim().replace(/\s+/g, ' ').toLowerCase();

// The labels in square brackets that are names: those the note gives an address ("[label]: address"), and what
// begins as a footnote or the type of a callout does.
export function labelsOf(text: string): { isName(from: number, to: number): boolean } {
	let given: Set<string> | null = null;
	return {
		isName(from, to) {
			const open = text.lastIndexOf('[', from) + 1;
			const close = text.indexOf(']', Math.max(to - 1, from));
			const label = text.slice(open, close < 0 ? to : close);
			if (/^[!^]/.test(label)) return true;
			given ??= new Set([...text.matchAll(/^[ \t>]*\[([^\]\n]+)\]:[ \t]*\S/gm)].map(m => normal(m[1]!)));
			return given.has(normal(label));
		},
	};
}

// The names of Dataview's fields ("name:: value" at the start of a line, "[name:: value]" and "(name:: value)" in it)
// and the keys of citations (@name2020, and all of what follows @ in square brackets).
const FIELD = new RegExp(String.raw`^(${BEFORE})([^\s\[\]():：\n|][^\[\]():：\n|]{0,39})::(?=[\s\p{Script=Han}]|$)`, 'gmu');
const FIELD_INSIDE = /([[(])([^\s[\]():：\n|][^[\]():：\n|]{0,39})::(?=[\s\p{Script=Han}])/gu;
const KEY = /(?<![\p{L}\p{N}])@[\p{L}_-]{1,30}\d{4}[a-z]?(?!\d)/gu;
const KEYS_INSIDE = /\[[^[\]\n]*@[^[\]\n]*\]/gu;

export function identifiers(text: string, range: Range): Range[] {
	const from = text.lastIndexOf('\n', range.from - 1) + 1;
	const end = text.indexOf('\n', range.to);
	const lines = text.slice(from, end < 0 ? text.length : end);
	const out: Range[] = [];
	const add = (at: number, length: number): void => void out.push({ from: from + at, to: from + at + length });
	for (const m of lines.matchAll(FIELD)) add(m.index + m[1]!.length, m[2]!.length);
	for (const m of lines.matchAll(FIELD_INSIDE)) add(m.index + 1, m[2]!.length);
	for (const m of lines.matchAll(KEY)) add(m.index, m[0].length);
	for (const m of lines.matchAll(KEYS_INSIDE)) for (const k of m[0].matchAll(/(?<=[[\s;；-])@[^\s,;，；\]]+/gu)) add(m.index + k.index, k[0].length);
	return out;
}
