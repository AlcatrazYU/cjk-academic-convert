import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { classesOf, roleOf } from '../src/core/markdown-nodes.ts';
import type { NodeRole } from '../src/core/markdown-nodes.ts';
import { segment, tally } from '../src/core/segment.ts';
import type { Range, Segment, Segmentation, SyntaxNode } from '../src/core/segment.ts';
import { readMarkdownCorpus } from './support/corpus.ts';
import { random, RANDOM_COUNT, RANDOM_SEED, randomNotes } from './support/random-notes.ts';
import { render } from './support/render.ts';

interface Recorded {
	text: string;
	nodes: SyntaxNode[];
}
interface FixtureNote extends Recorded {
	id: string;
	converted?: Recorded;
}
const fixture: { obsidian: string; notes: FixtureNote[] } = JSON.parse(
	readFileSync(join(import.meta.dirname, 'fixtures', 'markdown-nodes.json'), 'utf8'),
);
const recorded = new Map(fixture.notes.map(n => [n.id, n]));
const corpus = readMarkdownCorpus();

const kinds = (s: Segmentation) => s.ranges.map(r => r.segments.map(x => [x.kind, x.from, x.to]));

// Hand-made nodes

test('a note without nodes is one text segment', () => {
	const s = segment('普通的汉字', [], [{ from: 0, to: 5 }]);
	assert.deepEqual(kinds(s), [[['text', 0, 5]]]);
});

test('a kept node splits the text around it', () => {
	const s = segment('前`代码`后', [[1, 2, 'formatting_formatting-code_inline-code'], [2, 4, 'inline-code'], [4, 5, 'formatting_formatting-code_formatting-code-end_inline-code']], [{ from: 0, to: 6 }]);
	assert.deepEqual(kinds(s), [[['text', 0, 1], ['keep', 1, 5], ['text', 5, 6]]]);
});

test('a wikilink target without alias is one segment when all of it is selected', () => {
	const text = '前[[目标]]后';
	const nodes: SyntaxNode[] = [[1, 3, 'formatting-link_formatting-link-start'], [3, 5, 'hmd-internal-link'], [5, 7, 'formatting-link_formatting-link-end']];
	const whole = segment(text, nodes, [{ from: 0, to: 8 }]);
	assert.deepEqual(whole.ranges[0].segments[2], { kind: 'wikilink', from: 3, to: 5, inTable: false });
	const exact = segment(text, nodes, [{ from: 3, to: 5 }]);
	assert.deepEqual(exact.ranges[0].segments, [{ kind: 'wikilink', from: 3, to: 5, inTable: false }]);
	const part = segment(text, nodes, [{ from: 4, to: 8 }]);
	assert.deepEqual(part.ranges[0].segments[0], { kind: 'keep', from: 4, to: 5, reason: 'partial-wikilink' });
});

test('a wikilink target in a table row is marked, so its alias pipe can be escaped', () => {
	const text = '| [[目标]] |';
	const nodes: SyntaxNode[] = [[0, 10, 'HyperMD-table-2_HyperMD-table-row_HyperMD-table-row-2'], [4, 6, 'hmd-internal-link']];
	const s = segment(text, nodes, [{ from: 0, to: 10 }]);
	assert.deepEqual(s.ranges[0].segments.find(x => x.kind === 'wikilink'), { kind: 'wikilink', from: 4, to: 6, inTable: true });
});

test('an unknown node keeps its text and is named', () => {
	const s = segment('前新结构后', [[1, 4, 'some-future-class']], [{ from: 0, to: 5 }]);
	assert.deepEqual(s.ranges[0].segments[1], { kind: 'keep', from: 1, to: 4, reason: 'unknown' });
	assert.deepEqual(s.unknownNames, ['some-future-class']);
});

test('properties win over every other role', () => {
	const s = segment('标题', [[0, 2, 'hmd-frontmatter'], [0, 2, 'strong']], [{ from: 0, to: 2 }]);
	assert.deepEqual(s.ranges[0].segments, [{ kind: 'keep', from: 0, to: 2, reason: 'properties' }]);
});

test('ranges are sorted, empty ones dropped, overlapping ones refused', () => {
	const s = segment('甲乙丙丁', [], [{ from: 2, to: 4 }, { from: 1, to: 1 }, { from: 0, to: 1 }]);
	assert.deepEqual(s.ranges.map(r => [r.from, r.to]), [[0, 1], [2, 4]]);
	assert.throws(() => segment('甲乙丙丁', [], [{ from: 0, to: 2 }, { from: 1, to: 3 }]));
	assert.throws(() => segment('甲乙', [], [{ from: 0, to: 3 }]));
});

test('the tally counts Han code points, extension characters included', () => {
	const text = '𠀀字`码`';
	const s = segment(text, [[3, 6, 'inline-code']], [{ from: 0, to: text.length }]);
	assert.deepEqual(tally(text, s), { han: 3, toConvert: 2, kept: { structure: 1, properties: 0, unknown: 0, 'partial-wikilink': 0 } });
});

test('node names split into classes with level numbers folded', () => {
	assert.deepEqual(classesOf('HyperMD-table-2_HyperMD-table-row_HyperMD-table-row-0'), ['HyperMD-table-N', 'HyperMD-table-row', 'HyperMD-table-row-N']);
	assert.equal(roleOf('header_header-3'), 'text');
	assert.equal(roleOf('formatting_formatting-quote_formatting-quote-1_hmd-callout_quote_quote-1'), 'keep');
	assert.equal(roleOf('hmd-internal-link'), 'wikilink-target');
	assert.equal(roleOf('hmd-internal-link_link-has-alias'), 'keep');
	assert.equal(roleOf('hmd-internal-link_link-alias'), 'text');
	assert.equal(roleOf('hmd-embed_hmd-internal-link'), 'keep');
	assert.equal(roleOf('footref_inline-footnote'), 'text');
	assert.equal(roleOf('footref_hmd-barelink'), 'keep');
	assert.equal(roleOf('atom_hmd-frontmatter'), 'properties');
	assert.equal(roleOf('hmd-internal-link_something-new'), 'unknown');
});

// Reference corpus, with the nodes Obsidian gave it

test('the recorded nodes are those of the current corpus and random notes', () => {
	for (const c of corpus) assert.equal(recorded.get(`corpus:${c.id}`)?.text, c.text, `re-record nodes for corpus case ${c.id}`);
	randomNotes(RANDOM_SEED, RANDOM_COUNT).forEach((text, i) => assert.equal(recorded.get(`random:${i}`)?.text, text, `re-record random note ${i}`));
});

for (const c of corpus) {
	test(`corpus: ${c.id}`, () => {
		const note = recorded.get(`corpus:${c.id}`)!;
		const s = segment(c.text, note.nodes, c.ranges);
		assert.equal(render(c.text, s), c.expect, c.why);
		assert.deepEqual(s.unknownNames, []);
	});
}

test('every node name Obsidian gave the test notes is in the role table', () => {
	const unknown = new Set<string>();
	for (const n of fixture.notes) for (const [, , name] of [...n.nodes, ...(n.converted?.nodes ?? [])]) if (roleOf(name) === 'unknown') unknown.add(name);
	assert.deepEqual([...unknown], []);
});

// Invariants (quality-plan.md §2.1) on the corpus and the random notes, with random selections

const RANK: Record<NodeRole, number> = { text: 0, label: 0, 'wikilink-target': 1, keep: 2, unknown: 3, properties: 4 };

// Whether text in square brackets is a name: a footnote, the type of a callout, or a label the note gives an address.
function isName(text: string, p: number): boolean {
	const label = text.slice(text.lastIndexOf('[', p) + 1, text.indexOf(']', p));
	return /^[!^]/.test(label) || text.split('\n').some(line => line.trim().startsWith(`[${label}]:`));
}

// What one position should be, decided position by position without the segmenter's sweep.
function expectedKind(text: string, p: number, nodes: SyntaxNode[], range: Range): Segment['kind'] {
	let top: SyntaxNode | undefined;
	for (const n of nodes) if (n[0] <= p && p < n[1] && (!top || RANK[roleOf(n[2])] > RANK[roleOf(top[2])])) top = n;
	if (nodes.some(n => n[0] <= p && p < n[1] && roleOf(n[2]) === 'label') && isName(text, p)) return 'keep';
	if (!top || roleOf(top[2]) === 'text' || roleOf(top[2]) === 'label') return 'text';
	if (roleOf(top[2]) !== 'wikilink-target') return 'keep';
	const [from, to] = top;
	if (from < range.from || to > range.to) return 'keep';
	for (let q = from; q < to; q++) {
		for (const n of nodes) if (n !== top && n[0] <= q && q < n[1] && RANK[roleOf(n[2])] > RANK.text && n[2] !== top[2]) return 'keep';
	}
	return 'wikilink';
}

function randomRanges(length: number, next: () => number): Range[] {
	const count = 1 + Math.floor(next() * 3);
	const points = Array.from({ length: count * 2 }, () => Math.floor(next() * (length + 1))).sort((a, b) => a - b);
	const ranges: Range[] = [];
	for (let i = 0; i < points.length; i += 2) if (points[i + 1] > points[i]) ranges.push({ from: points[i], to: points[i + 1] });
	return ranges;
}

test('invariants 1 and 4: segments cover each selection exactly, and every Han character is accounted for', () => {
	const next = random(7);
	let checked = 0;
	for (const note of fixture.notes) {
		// The names for programs are not in the tree: the case of the corpus says what is kept.
		const byTree = note.id !== 'corpus:names-for-programs';
		const selections = [[{ from: 0, to: note.text.length }], ...Array.from({ length: 20 }, () => randomRanges(note.text.length, next))];
		for (const ranges of selections) {
			const s = segment(note.text, note.nodes, ranges);
			for (const r of s.ranges) {
				let at = r.from;
				for (const x of r.segments) {
					assert.ok(x.from === at && x.to > x.from, `${note.id}: gap or overlap at ${at}`);
					for (let p = x.from; byTree && p < x.to; p++) assert.equal(x.kind, expectedKind(note.text, p, note.nodes, r), `${note.id}: position ${p}`);
					at = x.to;
				}
				assert.equal(at, r.to, `${note.id}: selection not covered`);
			}
			const t = tally(note.text, s);
			assert.equal(t.toConvert + Object.values(t.kept).reduce((a, b) => a + b, 0), t.han, `${note.id}: tally`);
			checked++;
		}
	}
	assert.ok(checked > 1000);
});

test('invariant 2: after converting the text segments, Obsidian finds the same structure', () => {
	const notes = fixture.notes.filter(n => n.converted);
	assert.equal(notes.length, fixture.notes.length, 'record the converted notes (second round of scripts/record-nodes.ts)');
	for (const note of notes) {
		const after = note.converted!;
		assert.notEqual(after.text, note.text, `${note.id}: the stand-in conversion changed nothing`);
		assert.deepEqual(after.nodes, note.nodes, `${note.id}: structure changed`);
		const whole = [{ from: 0, to: note.text.length }];
		const before = segment(note.text, note.nodes, whole);
		const again = segment(after.text, after.nodes, whole);
		assert.deepEqual(again, before, `${note.id}: segments changed`);
		for (const s of before.ranges[0].segments) {
			if (s.kind !== 'text') assert.equal(after.text.slice(s.from, s.to), note.text.slice(s.from, s.to), `${note.id}: kept text changed`);
		}
	}
});

test('a wikilink target split into touching nodes is one target', () => {
	const text = '[[目标笔记]]';
	const nodes: SyntaxNode[] = [[2, 4, 'hmd-internal-link'], [4, 6, 'hmd-internal-link_strong']];
	assert.deepEqual(segment(text, nodes, [{ from: 0, to: 8 }]).ranges[0].segments[1], { kind: 'wikilink', from: 2, to: 6, inTable: false });
	assert.deepEqual(kinds(segment(text, nodes, [{ from: 3, to: 8 }])), [[['keep', 3, 6], ['text', 6, 8]]]);
});

const wikilinks = (text: string): Segment[] => {
	const nodes = [...text.matchAll(/(?<=\[\[)[^\]|]+(?=\]\])/g)].map((m): SyntaxNode => [m.index, m.index + m[0].length, 'hmd-internal-link']);
	return segment(text, nodes, [{ from: 0, to: text.length }]).ranges[0].segments.filter(s => s.kind === 'wikilink');
};

test('a wikilink in a table Obsidian does not name is in a table: its alias pipe is escaped (decision 111)', () => {
	for (const text of [
		'> [!note] 表\n> | 甲 | 乙 |\n> |---|---|\n> | [[丙]] | 丁 |',
		'> | [[甲]] | 乙 |\n> | :-- | --: |\n> | 丙 | 丁 |',
		'  | 甲 | 乙 |\n  |---|---|\n  | [[丙]] | 丁 |',
		'- 项\n  | 甲 | 乙 |\n  |---|---|\n  | [[丙]] | 丁 |',
		'甲 | 乙\n--- | ---\n丙 | 丁\n[[戊]] | 己',
	]) assert.deepEqual(wikilinks(text).map(s => s.kind === 'wikilink' && s.inTable), [true], text);
	for (const text of [
		'[[甲]]\n\n---\n\n[[乙]]',
		'| 甲 | 乙 |\n|---|---|\n| 丙 | 丁 |\n\n[[戊]]',
		'> | 甲 | 乙 |\n> |---|---|\n> | 丙 | 丁 |\n[[戊]]',
		'| 甲 | 乙 |\n|---|---|\n# [[戊]]',
		'甲 | [[乙]]\n丙',
		'- [[甲]]\n- 乙',
	]) assert.ok(wikilinks(text).every(s => s.kind === 'wikilink' && !s.inTable), text);
});

const converted = (text: string, nodes: SyntaxNode[] = []): string => segment(text, nodes, [{ from: 0, to: text.length }]).ranges[0].segments.filter(s => s.kind === 'text').map(s => text.slice(s.from, s.to)).join('·');

test('text in square brackets is converted, but for the names in them (decision 111)', () => {
	const at = (text: string, label: string): SyntaxNode[] => [[text.indexOf(label), text.indexOf(label) + label.length, 'hmd-barelink_link']];
	assert.equal(converted('[苏]某人：《书》', at('[苏]某人：《书》', '苏')), '[苏]某人：《书》');
	for (const text of ['见[文献]。\n\n[文献]: https://example.com', '见[ 文献 ]。\n> [文献]: https://example.com']) assert.ok(!converted(text, at(text, '文献')).startsWith('见[文献]'), text);
	for (const label of ['^注一', '!注意']) assert.equal(converted(`前[${label}]后`, at(`前[${label}]后`, label)), '前[·]后');
});

test('the names of Dataview fields and the keys of citations stay as they are (decision 111)', () => {
	assert.equal(converted('状态:: 已读'), ':: 已读');
	assert.equal(converted('- **状态**:: 已读'), '- ·:: 已读');
	assert.equal(converted('> - [ ] 阅读状态::已读'), '> - [ ] ·::已读');
	assert.equal(converted('一本书[评分:: 九分]和(作者:: 某人)'), '一本书[·:: 九分]和(·:: 某人)');
	assert.equal(converted('见 @张三2020，第二页'), '见 ·，第二页');
	assert.equal(converted('见 [@张三2020a, 第二页; 参看 @李四]。'), '见 [·, 第二页; 参看 ·]。');
	for (const text of ['使用std::vector处理数据', '他说：：好', '写信给 @张三说明情况', '比例是2:1', '邮箱是某人@例子2020']) assert.equal(converted(text), text);
});

test('segmenting a long note takes linear time', () => {
	const unit = '前[[目标]]中`码`后\n';
	const text = unit.repeat(20000);
	const nodes: SyntaxNode[] = [];
	for (let at = 0; at < text.length; at += unit.length) {
		nodes.push([at + 1, at + 3, 'formatting-link_formatting-link-start'], [at + 3, at + 5, 'hmd-internal-link'], [at + 5, at + 7, 'formatting-link_formatting-link-end'], [at + 8, at + 11, 'inline-code']);
	}
	const start = performance.now();
	const s = segment(text, nodes, [{ from: 0, to: text.length }]);
	const ms = performance.now() - start;
	assert.equal(s.ranges[0].segments.filter(x => x.kind === 'wikilink').length, 20000);
	assert.ok(ms < 1000, `${Math.round(ms)} ms`);
});
