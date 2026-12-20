// Runs the reference corpus and compares the output with the latest baseline (quality-plan.md §6.3, §8).
//
//   node scripts/baseline.ts           writes the output to the cache and lists every difference
//   node scripts/baseline.ts save NAME also saves the output as a new baseline in .baselines/NAME
//
// For now the output is the segmentation: which Han characters a conversion may change.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { segment, tally } from '../src/core/segment.ts';
import { readMarkdownCorpus } from '../tests/support/corpus.ts';
import { render } from '../tests/support/render.ts';

const ROOT = join(import.meta.dirname, '..');
const BASELINES = join(ROOT, '.baselines');
const CACHE = join(homedir(), 'Library', 'Caches', 'cjk-academic-convert', 'baseline');
const fixture = JSON.parse(readFileSync(join(ROOT, 'tests', 'fixtures', 'markdown-nodes.json'), 'utf8'));
const nodes = new Map(fixture.notes.map((n: { id: string; nodes: unknown }) => [n.id, n.nodes]));

function output(): Map<string, string> {
	const entries = new Map<string, string>();
	for (const c of readMarkdownCorpus()) {
		const recorded = nodes.get(`corpus:${c.id}`);
		if (!recorded) throw new Error(`no recorded nodes for ${c.id}`);
		const s = segment(c.text, recorded as never, c.ranges);
		const t = tally(c.text, s);
		const kept = Object.entries(t.kept).filter(([, n]) => n > 0).map(([k, n]) => `${k} ${n}`).join(', ');
		entries.set(c.id, `${render(c.text, s)}\n[Han ${t.han}, to convert ${t.toConvert}${kept ? `, kept: ${kept}` : ''}]`);
	}
	return entries;
}

function serialize(entries: Map<string, string>): string {
	return [...entries].map(([id, body]) => `=== ${id}\n${body}\n`).join('\n');
}

function parse(text: string): Map<string, string> {
	const entries = new Map<string, string>();
	for (const block of text.split(/^=== /m).slice(1)) {
		const at = block.indexOf('\n');
		entries.set(block.slice(0, at), block.slice(at + 1).replace(/\n+$/, ''));
	}
	return entries;
}

function latest(): string | undefined {
	if (!existsSync(BASELINES)) return undefined;
	const names = readdirSync(BASELINES).filter(n => existsSync(join(BASELINES, n, 'markdown.txt'))).sort();
	return names.at(-1);
}

const current = output();
mkdirSync(CACHE, { recursive: true });
writeFileSync(join(CACHE, 'markdown.txt'), serialize(current));

const base = latest();
if (base) {
	const old = parse(readFileSync(join(BASELINES, base, 'markdown.txt'), 'utf8'));
	let differences = 0;
	for (const id of new Set([...old.keys(), ...current.keys()])) {
		const a = old.get(id);
		const b = current.get(id);
		if (a === b) continue;
		differences++;
		console.log(`--- ${id}\n  baseline: ${a ?? '(none)'}\n  now:      ${b ?? '(none)'}`);
	}
	console.log(`${current.size} entries; ${differences} differ from baseline ${base}`);
} else console.log(`${current.size} entries; no baseline yet`);

if (process.argv[2] === 'save') {
	const name = process.argv[3];
	if (!name || !/^[\w.-]+$/.test(name)) throw new Error('usage: node scripts/baseline.ts save NAME');
	const dir = join(BASELINES, name);
	if (existsSync(dir)) throw new Error(`${dir} exists`);
	mkdirSync(dir, { recursive: true });
	writeFileSync(join(dir, 'markdown.txt'), serialize(current));
	const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
	const dirty = execFileSync('git', ['status', '--porcelain'], { cwd: ROOT, encoding: 'utf8' }).trim() !== '';
	const about = [
		`baseline ${name}`,
		`date: ${new Date().toISOString().slice(0, 10)}`,
		`commit: ${commit}${dirty ? ' plus uncommitted changes' : ''}`,
		`Obsidian (recorded nodes): ${fixture.obsidian}`,
		`entries: ${current.size} (Markdown part of the corpus)`,
		'output: segmentation only (no converter yet)',
	];
	writeFileSync(join(dir, 'README.txt'), about.join('\n') + '\n');
	console.log(`saved ${dir}`);
}
