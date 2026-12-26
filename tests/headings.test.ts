// Links to a heading go with it when it is converted (decision 98).

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aliasAt, aliasOf, Converter, edits } from '../src/core/convert.ts';
import { canvasLinks, followHeadings, joinLinks, withLinks } from '../src/core/headings.ts';
import { segment } from '../src/core/segment.ts';
import type { Range, SyntaxNode } from '../src/core/segment.ts';
import { Tables } from '../src/core/tables.ts';
import type { Target } from '../src/core/tables.ts';
import { readData } from './support/data.ts';
import { apply } from './support/segments.ts';

const converter = new Converter(new Tables(readData));

// The nodes Obsidian gives for headings, wikilinks, embeds, Markdown links and code, as recorded from it.
function nodesOf(text: string): SyntaxNode[] {
	const out: SyntaxNode[] = [];
	let at = 0;
	for (const line of text.split('\n')) {
		const head = /^(#{1,6}) /.exec(line);
		const setext = !head && line && /\n=+$/.test(text.slice(0, text.indexOf('\n', at + line.length + 1)));
		const n = head?.[1]!.length ?? 1;
		if (head || setext) out.push([at, at + line.length, `HyperMD-header_HyperMD-header-${n}`]);
		if (head) out.push([at, at + n + 1, `formatting_formatting-header_formatting-header-${n}_header_header-${n}`]);
		if (/^\|/.test(line)) out.push([at, at + line.length, 'HyperMD-table-2_HyperMD-table-row_HyperMD-table-row-2']);
		for (const m of line.matchAll(/`[^`]*`|(!?\[\[)([^\]|\\]*)(?:(\\?\|)([^\]]*))?\]\]|\[([^\]]*)\]\(([^)]*)\)/g)) {
			let i = at + m.index;
			const node = (s: string, name: string): void => {
				if (s) out.push([i, i + s.length, name]);
				i += s.length;
			};
			if (m[1]) {
				node(m[1], 'formatting-link_formatting-link-start');
				node(m[2]!, m[1] === '![[' ? 'hmd-embed_hmd-internal-link' : m[3] ? 'hmd-internal-link_link-has-alias' : 'hmd-internal-link');
				node(m[3] ?? '', 'hmd-internal-link_link-alias-pipe');
				node(m[4] ?? '', 'hmd-internal-link_link-alias');
				node(']]', 'formatting-link_formatting-link-end');
			}
			else if (m[6] !== undefined) {
				node('[', 'formatting_formatting-link_link');
				node(m[5]!, 'link');
				node(']', 'formatting_formatting-link_link');
				node('(', 'formatting_formatting-link-string_string_url');
				node(m[6], 'string_url');
				node(')', 'formatting_formatting-link-string_string_url');
			}
			else node(m[0], 'inline-code');
		}
		at += line.length + 1;
	}
	return out.filter(([from, to]) => to > from).sort((x, y) => x[0] - y[0] || y[1] - x[1]);
}

// What src/plugin/main.ts does, in a note called 笔记.
function convert(text: string, target: Target = 'tw', part = text): { text: string; lost: number; loses: (sub: string) => boolean } {
	const from = text.indexOf(part);
	const range: Range = { from, to: from + part.length };
	const nodes = nodesOf(text);
	const conversion = converter.convert(target, text, segment(text, nodes, [range]));
	const followed = followHeadings(text, nodes, edits(conversion.pieces), path => path === '笔记' || path === '笔记.md', l => range.from <= l.from && l.to <= range.to);
	const { pieces, rest } = withLinks(conversion.pieces, followed.links);
	return { ...followed, text: apply(text, [...edits(pieces), ...rest].sort((x, y) => x.from - y.from)) };
}

test('a link to a heading that is converted with it goes on pointing to it, and needs no alias', () => {
	const { text, lost } = convert('# 历史\n\n见[[#历史]]。');
	assert.equal(text, '# 歷史\n\n見[[#歷史]]。');
	assert.equal(lost, 0);
});

test('every kind of link to a heading of the note goes with it; the path of the note stays', () => {
	const cases: Array<[string, string]> = [
		['[[#历史|这里]]', '[[#歷史|這裡]]'],
		['![[#历史]]', '![[#歷史]]'],
		['[[笔记#历史]]', '[[笔记#歷史|筆記 > 歷史]]'],
		['[[笔记#历史|这里]]', '[[笔记#歷史|這裡]]'],
		['[[#历史#发展]]', '[[#歷史#發展]]'],
		['[[#发展]]', '[[#發展]]'],
		['[这里](#历史)', '[這裡](#歷史)'],
		['[这里](笔记.md#历史)', '[這裡](笔记.md#歷史)'],
		['[这里](<笔记.md#历史>)', '[這裡](<笔记.md#歷史>)'],
		['[这里](#%E5%8E%86%E5%8F%B2)', `[這裡](#${encodeURIComponent('歷史')})`],
	];
	for (const [was, now] of cases) {
		const { text, lost } = convert(`# 历史\n\n## **发展** #\n\n${was}\n`);
		assert.equal(text, `# 歷史\n\n## **發展** #\n\n${now}\n`);
		assert.equal(lost, 0, was);
	}
	assert.equal(convert('历史\n===\n\n[[#历史]]\n').text, '歷史\n===\n\n[[#歷史]]\n');
	assert.equal(convert('# 历史\n\n| [[#历史]] | [[#历史\\|这里]] |\n').text, '# 歷史\n\n| [[#歷史]] | [[#歷史\\|這裡]] |\n');
});

test('links to another note, to a heading that stays, and code are as before', () => {
	assert.equal(convert('# 历史\n\n[[别处#历史]]').text, '# 歷史\n\n[[别处#历史|別處 > 歷史]]');
	assert.equal(convert('# 历史\n\n[站点](https://example.com/#历史)').text, '# 歷史\n\n[站點](https://example.com/#历史)');
	assert.equal(convert('# 历史\n\n`[[#历史]]`').text, '# 歷史\n\n`[[#历史]]`');
	assert.equal(convert('# 历史\n\n[[#发展]]').text, '# 歷史\n\n[[#发展|發展]]');
	assert.equal(convert('# 历史\n\n见[[#历史]]。', 'tw', '见[[#历史]]。').text, '# 历史\n\n見[[#历史|歷史]]。');
});

test('a link outside the selection is not written: it is counted', () => {
	const { text, lost, loses } = convert('# 历史\n\n见[[#历史]]和[[#历史|这里]]。', 'tw', '# 历史');
	assert.equal(text, '# 歷史\n\n见[[#历史]]和[[#历史|这里]]。');
	assert.equal(lost, 2);
	assert.ok(loses('#历史'));
	assert.ok(!loses('#歷史'));
	assert.ok(!loses('#^abc'));
	assert.ok(!loses(''));
});

test('two headings that come to be written alike: the link that now finds the other one is counted', () => {
	const { text, lost } = convert('# 前后\n\n# 前後\n\n[[#前後]] [[#前后]]', 's');
	assert.equal(text, '# 前后\n\n# 前后\n\n[[#前后]] [[#前后]]');
	assert.equal(lost, 1);
});

test('a heading that holds a link: its link is written as Obsidian writes it', () => {
	const { text, lost } = convert('## 见[[历史]]\n\n[[#见历史]] [[#见 历史]]');
	assert.equal(text, '## 見[[历史|歷史]]\n\n[[#见历史|見歷史]] [[#見 历史 歷史]]');
	assert.equal(lost, 0);
});

test('the alias of a link to a heading is what Obsidian shows for one without: no “#”', () => {
	for (const [link, shown] of [['笔记', '笔记'], ['笔记#历史', '笔记 > 历史'], ['笔记#历史#发展', '笔记 > 历史 > 发展'], ['#历史', '历史'], ['##历史', '历史'], ['笔记#历史#', '笔记 > 历史'], ['笔记#^abc', '笔记 > ^abc']] as const) {
		assert.equal(aliasOf(link), shown);
		[...link].forEach((c, i) => c === '#' || assert.equal(shown.slice(aliasAt(link, i), aliasAt(link, i + 1)), c, `${link} ${i}`));
	}
});

test('another form chosen for the heading: its links follow, without the alias that would say the same', () => {
	const text = '# 周末\n\n[[#周末]] [[#周末|看]]';
	const nodes = nodesOf(text);
	const heading = { from: 2, to: 3, insert: '週' };
	const { links } = followHeadings(text, nodes, [heading], () => false, () => true);
	assert.equal(apply(text, joinLinks([heading], links)), '# 週末\n\n[[#週末]] [[#週末|看]]');
	const alias = { from: 11, to: 11, insert: '|週末' };
	assert.equal(text.slice(8, 11), '#周末');
	assert.equal(apply(text, joinLinks([heading, alias], links)), '# 週末\n\n[[#週末]] [[#週末|看]]');
});

test('the links of a canvas: on its cards, and of a note shown by a heading; not of code, and none of what is no canvas', () => {
	const nodes = [
		{ type: 'text', text: '看[[古代史#历史]]和[[古代史#发展|这里]]，[文](古代史.md#%E5%8E%86%E5%8F%B2)，[文](<古代史.md#近代 史>)，`[[古代史#历史]]`' },
		{ type: 'file', file: '讲义/古代史.md', subpath: '#历史' }, { type: 'file', file: '图.png' }, { type: 'link', url: 'https://example.com' }, { type: 'group' },
	];
	assert.deepEqual(canvasLinks(JSON.stringify({ nodes, edges: [] })), ['古代史#历史', '古代史#发展', '古代史.md#历史', '古代史.md#近代 史', '讲义/古代史.md#历史']);
	for (const text of ['', '{}', 'null', '[]', '{"nodes":{}}', '{"nodes":[null,1]}']) assert.deepEqual(canvasLinks(text), []);
});
