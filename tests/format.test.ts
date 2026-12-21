// Inline Markdown through the whole pipeline (decision 50 (2)): bold, highlight, strikethrough and
// italic over any span of an invented pitfall sentence, a link over a whole clause and inline code
// at a clause boundary (both end a word, decision 51), with the syntax nodes Obsidian gives them
// (names as in tests/fixtures/markdown-nodes.json). With the formatting taken out, the written text
// and the confirmation lines are the same as for the plain sentence, for every target.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Converter, edits } from '../src/core/convert.ts';
import type { Target } from '../src/core/convert.ts';
import { SchemeLibrary } from '../src/core/schemes.ts';
import { segment } from '../src/core/segment.ts';
import type { SyntaxNode } from '../src/core/segment.ts';
import { readData } from './support/data.ts';
import { random } from './support/random-notes.ts';

const DIR = join(import.meta.dirname, 'corpus', 'pitfalls');
const TARGETS: Target[] = ['s', 'gov', 'tw', 'hk', 'jp'];
const SEED = 20261222;
const PER_SENTENCE = 2;
const URL = 'https://example.com/p';
// Where a clause ends: a link or inline code placed between these cuts no word.
const BOUNDARY = /[。！？；，、：「」『』“”（）《》〈〉【】\s]/u;
const MARKS: Record<string, [mark: string, open: string, inner: string, close: string]> = {
	strong: ['**', 'formatting_formatting-strong_strong', 'strong', 'formatting_formatting-strong_formatting-strong-end_strong'],
	highlight: ['==', 'formatting_formatting-highlight_highlight', 'highlight', 'formatting_formatting-highlight_formatting-highlight-end_highlight'],
	strike: ['~~', 'formatting_formatting-strikethrough_strikethrough', 'strikethrough', 'formatting_formatting-strikethrough_formatting-strikethrough-end_strikethrough'],
	em: ['*', 'em_formatting_formatting-em', 'em', 'em_formatting_formatting-em_formatting-em-end'],
};

const converter = new Converter(new SchemeLibrary(readData));

// Obsidian's nodes for [inner](URL) with `before` ahead of it.
function link(before: string, inner: string, after: string): { text: string; nodes: SyntaxNode[] } {
	const p = before.length;
	const n = inner.length;
	const u = p + 3 + n;
	return {
		text: `${before}[${inner}](${URL})${after}`,
		nodes: [
			[p, p + 1, 'formatting_formatting-link_link'],
			[p + 1, p + 1 + n, 'link'],
			[p + 1 + n, p + 2 + n, 'formatting_formatting-link_link'],
			[p + 2 + n, u, 'formatting_formatting-link-string_string_url'],
			[u, u + URL.length, 'string_url'],
			[u + URL.length, u + URL.length + 1, 'formatting_formatting-link-string_string_url'],
		],
	};
}

// One formatted version of a sentence, or null where the span drawn cannot be formatted.
function format(plain: string, rand: () => number): { text: string; nodes: SyntaxNode[] } | null {
	const pick = <T>(a: readonly T[]): T => a[Math.floor(rand() * a.length)]!;
	const cps = [...plain];
	const kind = pick(['strong', 'highlight', 'strike', 'em', 'strong', 'highlight', 'link', 'code']);
	if (kind === 'code') {
		const at = pick([0, cps.length, ...cps.flatMap((c, i) => (BOUNDARY.test(c) ? [i + 1] : []))]);
		const before = cps.slice(0, at).join('');
		const p = before.length;
		return {
			text: `${before}\`x\`${cps.slice(at).join('')}`,
			nodes: [[p, p + 1, 'formatting_formatting-code_inline-code'], [p + 1, p + 2, 'inline-code'], [p + 2, p + 3, 'formatting_formatting-code_formatting-code-end_inline-code']],
		};
	}
	let a: number;
	let b: number;
	if (kind === 'link') {
		const cuts = [0, ...cps.flatMap((c, i) => (BOUNDARY.test(c) ? [i, i + 1] : [])), cps.length].sort((x, y) => x - y);
		const clauses: Array<[number, number]> = [];
		for (let i = 0; i + 1 < cuts.length; i++) if (cuts[i + 1]! > cuts[i]! && !cps.slice(cuts[i], cuts[i + 1]).some(c => BOUNDARY.test(c))) clauses.push([cuts[i]!, cuts[i + 1]!]);
		if (!clauses.length) return null;
		[a, b] = pick(clauses);
		return link(cps.slice(0, a).join(''), cps.slice(a, b).join(''), cps.slice(b).join(''));
	}
	a = Math.floor(rand() * cps.length);
	b = Math.min(cps.length, a + 1 + Math.floor(rand() * 4));
	if (/\s/.test(cps[a]!) || /\s/.test(cps[b - 1]!)) return null;
	const [mark, open, inner, close] = MARKS[kind]!;
	const before = cps.slice(0, a).join('');
	const p = before.length;
	const n = cps.slice(a, b).join('').length;
	const m = mark.length;
	return {
		text: `${before}${mark}${cps.slice(a, b).join('')}${mark}${cps.slice(b).join('')}`,
		nodes: [[p, p + m, open], [p + m, p + m + n, inner], [p + m + n, p + 2 * m + n, close]],
	};
}

const strip = (t: string): string => t.replaceAll(`](${URL})`, '').replaceAll('[', '').replaceAll('`x`', '').replace(/\*\*|==|~~|\*/g, '');

function written(target: Target, text: string, nodes: SyntaxNode[]): { out: string; rows: string } {
	const conversion = converter.convert(target, text, segment(text, nodes, [{ from: 0, to: text.length }]));
	let out = text;
	for (const e of [...edits(conversion.pieces)].reverse()) out = out.slice(0, e.from) + e.insert + out.slice(e.to);
	const rows = conversion.rows.map(r => `${strip(r.choices.join('/'))}${r.folded ? ' folded' : ''}`);
	return { out, rows: rows.sort().join(' | ') };
}

test('formatting in a sentence changes neither its conversion nor its confirmation lines', () => {
	const rand = random(SEED);
	const different: string[] = [];
	let checked = 0;
	for (const file of readdirSync(DIR).filter(f => f.endsWith('.corpus')).sort()) {
		for (const line of readFileSync(join(DIR, file), 'utf8').split('\n')) {
			if (!line || line.startsWith('#')) continue;
			const plain = line.split('\t')[0]!.replace(/[〔〕]/g, '');
			if (/[*=~`[\]]/.test(plain)) continue;
			for (let k = 0; k < PER_SENTENCE; k++) {
				const f = format(plain, rand);
				if (!f) continue;
				for (const target of TARGETS) {
					checked++;
					const a = written(target, f.text, f.nodes);
					const b = written(target, plain, []);
					if (strip(a.out) !== b.out || a.rows !== b.rows) different.push(`${target} ${f.text}`);
				}
			}
		}
	}
	assert.ok(checked > 15000, `${checked} conversions`);
	assert.deepEqual(different, []);
});

test('the context rules read past a link as a reader does', () => {
	// 著 before a publisher (decision 35) and a surname in a surname context (decision 44).
	const cases: Array<[Target, string, string, string, string]> = [
		['s', '', '陳五著', '，中華書局出版', '[陈五著](URL)，中华书局出版'],
		['gov', '姓', '涂', '的人来了。', '姓[涂](URL)的人來了。'],
		['gov', '', '涂', '先生来了。', '[涂](URL)先生來了。'],
	];
	for (const [target, before, inner, after, want] of cases) {
		const l = link(before, inner, after);
		assert.equal(written(target, l.text, l.nodes).out, want.replace('URL', URL));
	}
});
