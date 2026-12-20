// A stand-in for conversion, for invariant 2 (structure unchanged): every Han character in the text
// segments becomes a neighbouring Han character of the same UTF-16 length. Obsidian then parses
// the result, and its syntax nodes must be the same as before.

import { isHan } from '../../src/core/han.ts';
import type { Segmentation } from '../../src/core/segment.ts';

export function shiftHan(char: string): string {
	const code = char.codePointAt(0)!;
	for (const candidate of [code + 1, code - 1]) {
		const next = String.fromCodePoint(candidate);
		if (isHan(next) && next.length === char.length) return next;
	}
	return char;
}

export function mockConvert(text: string, segmentation: Segmentation): string {
	let out = '';
	let at = 0;
	for (const range of segmentation.ranges) {
		for (const s of range.segments) {
			if (s.kind !== 'text') continue;
			out += text.slice(at, s.from);
			for (const char of text.slice(s.from, s.to)) out += isHan(char) ? shiftHan(char) : char;
			at = s.to;
		}
	}
	return out + text.slice(at);
}
