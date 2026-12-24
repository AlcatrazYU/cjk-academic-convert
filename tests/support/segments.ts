// For the tests of the lists to look over: notes with a few marks and links, cut without Obsidian's parser, and
// replacements made in them.

import type { Range, Segment, Segmentation } from '../../src/core/segment.ts';

// The marks and links of these notes: [[target]], [[target|alias]], `code` and **bold**.
export function segmentOf(text: string, ranges: readonly Range[]): Segmentation {
	const kept: Segment[] = [];
	for (const m of text.matchAll(/\[\[([^\]|\n]*)(?:(\|)|(?=\]\]))|\]\]|`[^`\n]*`|\*\*/g)) {
		const from = m.index;
		const to = from + m[0].length;
		if (m[1] && !m[2]) kept.push({ kind: 'keep', from, to: from + 2, reason: 'structure' }, { kind: 'wikilink', from: from + 2, to, inTable: false });
		else kept.push({ kind: 'keep', from, to, reason: 'structure' });
	}
	return {
		ranges: ranges.map(({ from, to }) => {
			const segments: Segment[] = [];
			let at = from;
			for (const s of kept.filter(s => s.from >= from && s.to <= to)) {
				if (s.from > at) segments.push({ kind: 'text', from: at, to: s.from });
				segments.push(s);
				at = s.to;
			}
			if (to > at) segments.push({ kind: 'text', from: at, to });
			return { from, to, segments };
		}),
		unknownNames: [],
	};
}

export const apply = (text: string, changes: ReadonlyArray<{ from: number; to: number; insert: string }>): string =>
	[...changes].reverse().reduce((t, c) => t.slice(0, c.from) + c.insert + t.slice(c.to), text);
