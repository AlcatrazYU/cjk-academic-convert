// Records the syntax nodes Obsidian gives the test notes, into tests/fixtures/markdown-nodes.json.
//
//   node scripts/record-nodes.ts export    writes the notes to the cache (record/in.json)
//   obsidian eval of scripts/obsidian/record-nodes.js, in the Sandbox (read-only)
//   node scripts/record-nodes.ts import    merges record/out.json into the fixture
//
// The first round records the notes; a second round also records the notes after a stand-in
// conversion (tests/support/mock-convert.ts), for invariant 2.

import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { segment } from '../src/core/segment.ts';
import type { SyntaxNode } from '../src/core/segment.ts';
import { readMarkdownCorpus } from '../tests/support/corpus.ts';
import { mockConvert } from '../tests/support/mock-convert.ts';
import { RANDOM_COUNT, RANDOM_SEED, randomNotes } from '../tests/support/random-notes.ts';

interface Recorded {
	text: string;
	nodes: SyntaxNode[];
}

interface FixtureNote extends Recorded {
	id: string;
	converted?: Recorded;
}

interface Fixture {
	obsidian: string;
	notes: FixtureNote[];
}

const CACHE = join(homedir(), 'Library', 'Caches', 'cjk-academic-convert', 'record');
const FIXTURE = join(import.meta.dirname, '..', 'tests', 'fixtures', 'markdown-nodes.json');
const CONVERTED = '#converted';

function notes(): { id: string; text: string }[] {
	return [
		...readMarkdownCorpus().map(c => ({ id: `corpus:${c.id}`, text: c.text })),
		...randomNotes(RANDOM_SEED, RANDOM_COUNT).map((text, i) => ({ id: `random:${i}`, text })),
	];
}

function readFixture(): Fixture {
	return existsSync(FIXTURE) ? JSON.parse(readFileSync(FIXTURE, 'utf8')) : { obsidian: '', notes: [] };
}

function exportNotes(): void {
	const recorded = new Map(readFixture().notes.map(n => [n.id, n]));
	const list: { id: string; text: string }[] = [];
	for (const note of notes()) {
		list.push(note);
		const known = recorded.get(note.id);
		if (!known || known.text !== note.text) continue;
		const whole = segment(note.text, known.nodes, [{ from: 0, to: note.text.length }]);
		list.push({ id: note.id + CONVERTED, text: mockConvert(note.text, whole) });
	}
	mkdirSync(CACHE, { recursive: true });
	writeFileSync(join(CACHE, 'in.json'), JSON.stringify(list));
	console.log(`${list.length} notes written to ${join(CACHE, 'in.json')}`);
}

function importNotes(): void {
	const out = JSON.parse(readFileSync(join(CACHE, 'out.json'), 'utf8'));
	if (out.error) throw new Error(out.error);
	if (out.untouched !== true) throw new Error('the open editor changed during recording');
	const results = new Map<string, Recorded>(out.results.map((r: FixtureNote) => [r.id, { text: r.text, nodes: r.nodes }]));
	const old = new Map(readFixture().notes.map(n => [n.id, n]));
	const fixture: Fixture = { obsidian: out.obsidian, notes: [] };
	for (const { id, text } of notes()) {
		const fresh = results.get(id);
		const known = old.get(id);
		const base = fresh ?? (known && known.text === text ? known : undefined);
		if (!base) continue;
		const note: FixtureNote = { id, text, nodes: base.nodes };
		const converted = results.get(id + CONVERTED) ?? (base === known ? known?.converted : undefined);
		if (converted) note.converted = converted;
		fixture.notes.push(note);
	}
	writeFileSync(FIXTURE, serialize(fixture));
	const withConverted = fixture.notes.filter(n => n.converted).length;
	console.log(`${fixture.notes.length} notes (${withConverted} with a converted version), Obsidian ${fixture.obsidian}`);
}

// One node per line keeps the fixture readable in a diff.
function serialize(fixture: Fixture): string {
	const recorded = (r: Recorded, indent: string) =>
		`${indent}"text": ${JSON.stringify(r.text)},\n${indent}"nodes": [\n${r.nodes.map(n => `${indent}\t${JSON.stringify(n)}`).join(',\n')}\n${indent}]`;
	const notes = fixture.notes.map(n => {
		let s = `\t\t{\n\t\t\t"id": ${JSON.stringify(n.id)},\n${recorded(n, '\t\t\t')}`;
		if (n.converted) s += `,\n\t\t\t"converted": {\n${recorded(n.converted, '\t\t\t\t')}\n\t\t\t}`;
		return s + '\n\t\t}';
	});
	return `{\n\t"obsidian": ${JSON.stringify(fixture.obsidian)},\n\t"notes": [\n${notes.join(',\n')}\n\t]\n}\n`;
}

const command = process.argv[2];
if (command === 'export') exportNotes();
else if (command === 'import') importNotes();
else throw new Error('usage: node scripts/record-nodes.ts export|import');
