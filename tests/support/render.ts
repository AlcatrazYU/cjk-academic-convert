// Shows a segmentation as text, in the notation of tests/corpus/markdown.corpus: only the selected
// text, selections joined by ⦙; kept Han characters in ⟨⟩ (structure) or ⟪⟫ (reported); a whole
// wikilink target that gets an alias in ⟦⟧.

import { isHan } from '../../src/core/han.ts';
import type { Segmentation } from '../../src/core/segment.ts';

export function render(text: string, segmentation: Segmentation): string {
	return segmentation.ranges
		.map(range =>
			range.segments
				.map(s => {
					const part = text.slice(s.from, s.to);
					if (s.kind === 'text') return part;
					if (s.kind === 'wikilink') return `⟦${part}⟧`;
					return s.reason === 'structure' ? wrapHan(part, '⟨', '⟩') : wrapHan(part, '⟪', '⟫');
				})
				.join(''),
		)
		.join('⦙');
}

// Wraps each run of Han characters.
function wrapHan(part: string, open: string, close: string): string {
	let out = '';
	let inRun = false;
	for (const char of part) {
		const han = isHan(char);
		if (han && !inRun) out += open;
		if (!han && inRun) out += close;
		out += char;
		inRun = han;
	}
	return inRun ? out + close : out;
}
