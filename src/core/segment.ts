// Splits the selected parts of a note into text the converter may change and structure it must
// keep, from the nodes of Obsidian's Markdown syntax tree for the whole note.
//
// Positions are UTF-16 offsets into the note, as in the editor and the syntax tree.

import { countHan } from './han.ts';
import { isTableRow, roleOf } from './markdown-nodes.ts';
import type { NodeRole } from './markdown-nodes.ts';
import { identifiers, labelsOf, tablesOf } from './note-lines.ts';

// One node of the syntax tree: [from, to, name], from < to.
export type SyntaxNode = readonly [from: number, to: number, name: string];

export interface Range {
	from: number;
	to: number;
}

// Why kept text is not converted. 'structure' is expected and not reported; the others are
// reported to the user (PROJECT.md decision 24; hard rule 13).
export type KeepReason = 'structure' | 'properties' | 'unknown' | 'partial-wikilink';

export type Segment =
	| { kind: 'text'; from: number; to: number }
	| { kind: 'keep'; from: number; to: number; reason: KeepReason }
	// The whole target of a wikilink without an alias, inside the selection (decision 23).
	| { kind: 'wikilink'; from: number; to: number; inTable: boolean };

export interface RangeSegments {
	from: number;
	to: number;
	segments: Segment[];
}

export interface Segmentation {
	ranges: RangeSegments[];
	// Node names the role table does not know, met inside the ranges.
	unknownNames: string[];
}

type Role = Exclude<NodeRole, 'label'>;

const PRECEDENCE: Record<Role, number> = {
	text: 0,
	'wikilink-target': 1,
	keep: 2,
	unknown: 3,
	properties: 4,
};

interface Node {
	from: number;
	to: number;
	name: string;
	role: Role;
}

// Segments for each range. Ranges must not overlap; empty ranges give no entry. Within a range the
// segments are in order, contiguous, non-empty and cover the range exactly.
export function segment(text: string, nodes: readonly SyntaxNode[], ranges: readonly Range[]): Segmentation {
	const sorted = [...ranges].filter(r => r.to > r.from).sort((a, b) => a.from - b.from);
	for (const r of sorted) {
		if (r.from < 0 || r.to > text.length) throw new Error(`range ${r.from}..${r.to} outside the note`);
	}
	for (let i = 1; i < sorted.length; i++) {
		if (sorted[i].from < sorted[i - 1].to) throw new Error('ranges overlap');
	}
	const labels = labelsOf(text);
	const all: Node[] = nodes.map(([from, to, name]) => {
		const role = roleOf(name);
		return { from, to, name, role: role === 'label' ? (labels.isName(from, to) ? 'keep' : 'text') : role };
	});
	const named = all.filter(n => isTableRow(n.name));
	const read = tablesOf(text);
	const inTable = (n: Node): boolean => named.some(row => row.from <= n.from && row.to >= n.to) || read(n.from);
	const unknown = new Set<string>();
	const result: RangeSegments[] = [];
	for (const range of sorted) {
		const names = identifiers(text, range).map(r => ({ ...r, name: 'identifier', role: 'keep' as const }));
		const inside = [...all, ...names].filter(n => n.from < range.to && n.to > range.from);
		for (const n of inside) if (n.role === 'unknown') unknown.add(n.name);
		result.push({ from: range.from, to: range.to, segments: segmentRange(range, inside, inTable) });
	}
	return { ranges: result, unknownNames: [...unknown].sort() };
}

interface Piece {
	from: number;
	to: number;
	role: Role | 'none';
	node?: Node;
}

function segmentRange(range: Range, nodes: Node[], inTable: (node: Node) => boolean): Segment[] {
	// Cut the range at every node edge; each piece is then covered by the same nodes throughout.
	const cuts = new Set([range.from, range.to]);
	for (const n of nodes) {
		if (n.from > range.from) cuts.add(n.from);
		if (n.to < range.to) cuts.add(n.to);
	}
	const points = [...cuts].sort((a, b) => a - b);
	const starts = [...nodes].sort((a, b) => a.from - b.from);
	let next = 0;
	let active: Node[] = [];
	const pieces: Piece[] = [];
	const covered = new Map<Node, number>();
	for (let i = 0; i + 1 < points.length; i++) {
		const from = points[i];
		const to = points[i + 1];
		active = active.filter(n => n.to > from);
		while (next < starts.length && starts[next].from <= from) {
			if (starts[next].to > from) active.push(starts[next]);
			next++;
		}
		let top: Node | undefined;
		for (const n of active) if (!top || PRECEDENCE[n.role] > PRECEDENCE[top.role]) top = n;
		pieces.push({ from, to, role: top ? top.role : 'none', node: top });
		if (top && top.role === 'wikilink-target') covered.set(top, (covered.get(top) ?? 0) + to - from);
	}
	// A wikilink target gets an alias only when all of it is selected and nothing else covers part of
	// it. Target nodes that touch are taken as one target, should Obsidian ever split one.
	const whole = new Set<Node>();
	const targets = starts.filter(n => n.role === 'wikilink-target');
	for (let i = 0; i < targets.length; ) {
		let j = i + 1;
		while (j < targets.length && targets[j].from <= targets[j - 1].to) j++;
		const group = targets.slice(i, j);
		if (group.every(n => n.from >= range.from && n.to <= range.to && covered.get(n) === n.to - n.from)) {
			for (const n of group) whole.add(n);
		}
		i = j;
	}
	const segments: Segment[] = [];
	for (const p of pieces) push(segments, segmentOf(p, whole, inTable));
	return segments;
}

function segmentOf(p: Piece, whole: Set<Node>, inTable: (node: Node) => boolean): Segment {
	const { from, to, role, node } = p;
	if (role === 'none' || role === 'text') return { kind: 'text', from, to };
	if (role === 'wikilink-target') {
		if (!node || !whole.has(node)) return { kind: 'keep', from, to, reason: 'partial-wikilink' };
		return { kind: 'wikilink', from, to, inTable: inTable(node) };
	}
	return { kind: 'keep', from, to, reason: role === 'keep' ? 'structure' : role };
}

// Appends a piece, merging it with the previous segment when both are the same kind of thing. Two
// wikilink pieces merge only when they touch: separate wikilinks always have brackets between them.
function push(segments: Segment[], piece: Segment): void {
	const last = segments.at(-1);
	if (last && last.kind === piece.kind && last.to === piece.from) {
		if (last.kind !== 'keep' || (piece.kind === 'keep' && last.reason === piece.reason)) {
			last.to = piece.to;
			return;
		}
	}
	segments.push(piece);
}

export interface Tally {
	// Han characters in the ranges.
	han: number;
	// Han characters passed to the converter: text segments and wikilink targets.
	toConvert: number;
	// Han characters kept, by reason.
	kept: Record<KeepReason, number>;
}

// Accounts for every Han character in the ranges (quality-plan.md §2.1, invariant 4).
export function tally(text: string, segmentation: Segmentation): Tally {
	const result: Tally = { han: 0, toConvert: 0, kept: { structure: 0, properties: 0, unknown: 0, 'partial-wikilink': 0 } };
	for (const range of segmentation.ranges) {
		result.han += countHan(text, range.from, range.to);
		for (const s of range.segments) {
			const n = countHan(text, s.from, s.to);
			if (s.kind === 'keep') result.kept[s.reason] += n;
			else result.toConvert += n;
		}
	}
	return result;
}
