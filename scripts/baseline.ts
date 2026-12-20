// Runs the reference corpus and compares the output with the latest baseline (quality-plan.md §6.3, §8).
//
//   node scripts/baseline.ts           writes the output to the cache and lists every difference
//   node scripts/baseline.ts save NAME also saves the output as a new baseline in .baselines/NAME
//
// Two parts: the segmentation of the Markdown corpus (which Han characters a conversion may change),
// and the conversion of every pitfall corpus line in each direction it names, with the places listed
// for confirmation.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { segment, tally } from '../src/core/segment.ts';
import { readMarkdownCorpus } from '../tests/support/corpus.ts';
import { render } from '../tests/support/render.ts';
import { SchemeLibrary } from '../src/core/schemes.ts';
import { readData } from '../tests/support/data.ts';
import { Converter } from '../src/core/convert.ts';
import { expandDirection, runDirection } from '../tests/support/pitfalls.ts';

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

// file, direction, source, output, places; keyed by the first three.
function conversion(): Map<string, string> {
	const lib = new SchemeLibrary(readData);
	const converter = new Converter(lib);
	const dir = join(ROOT, 'tests', 'corpus', 'pitfalls');
	const rows = new Map<string, string>();
	for (const file of readdirSync(dir).filter(f => f.endsWith('.corpus')).sort()) {
		for (const line of readFileSync(join(dir, file), 'utf8').split('\n')) {
			if (!line.trim() || line.startsWith('#')) continue;
			const [raw = '', answers = ''] = line.split('\t');
			const source = raw.replace(/[〔〕]/g, '');
			const named = answers.split(' | ').flatMap(g => (g.split('=')[0] ?? '').split('+')).flatMap(expandDirection);
			for (const direction of new Set(named)) {
				const r = runDirection(lib, converter, direction, source);
				const places = r.places.map(p => `${p.source}:${p.choices.join('/')}:${p.kind}${p.folded ? ':folded' : ''}`).join(' ');
				rows.set(`${file}\t${direction}\t${source}`, `${r.output}\t${places}`);
			}
		}
	}
	return rows;
}

const tsv = (rows: Map<string, string>): string => ['file\tdirection\tsource\toutput\tplaces', ...[...rows].map(([k, v]) => `${k}\t${v}`)].join('\n') + '\n';

function parseTsv(text: string): Map<string, string> {
	const rows = new Map<string, string>();
	for (const line of text.trim().split('\n').slice(1)) {
		const f = line.split('\t');
		rows.set(f.slice(0, 3).join('\t'), `${f[3] ?? ''}\t${f[4] ?? ''}`);
	}
	return rows;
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

// The most recently saved baseline that has this file (names sort by date only, not within a day).
function latest(file: string): string | undefined {
	if (!existsSync(BASELINES)) return undefined;
	const names = readdirSync(BASELINES).filter(n => existsSync(join(BASELINES, n, file)));
	return names.sort((a, b) => statSync(join(BASELINES, a, file)).mtimeMs - statSync(join(BASELINES, b, file)).mtimeMs).at(-1);
}

const current = output();
mkdirSync(CACHE, { recursive: true });
writeFileSync(join(CACHE, 'markdown.txt'), serialize(current));

const base = latest('markdown.txt');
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

// Conversion: outputs compared exactly; places compared exactly when the baseline lists them in the
// same form, otherwise only whether a line has any.
const converted = conversion();
writeFileSync(join(CACHE, 'conversion.tsv'), tsv(converted));
const convBase = latest('conversion.tsv');
if (convBase) {
	const old = parseTsv(readFileSync(join(BASELINES, convBase, 'conversion.tsv'), 'utf8'));
	const sameForm = [...old.values()].some(v => /:(multiple|overlap|rare)/.test(v));
	let outputs = 0;
	let places = 0;
	let compared = 0;
	for (const [key, now] of converted) {
		const was = old.get(key);
		if (was === undefined) continue;
		compared++;
		const [a = '', pa = ''] = was.split('\t');
		const [b = '', pb = ''] = now.split('\t');
		if (a !== b) {
			outputs++;
			console.log(`--- output ${key.replace(/\t/g, ' ')}\n  baseline: ${a}\n  now:      ${b}`);
		}
		if (sameForm ? pa !== pb : (pa === '') !== (pb === '')) {
			places++;
			console.log(`--- places ${key.replace(/\t/g, ' ')}\n  baseline: ${pa || '(none)'}\n  now:      ${pb || '(none)'}`);
		}
	}
	console.log(`${converted.size} conversions, ${compared} in baseline ${convBase}; ${outputs} outputs and ${places} place lists differ${sameForm ? '' : ' (baseline lists places in another form: only presence compared)'}`);
} else console.log(`${converted.size} conversions; no baseline yet`);

if (process.argv[2] === 'save') {
	const name = process.argv[3];
	if (!name || !/^[\w.-]+$/.test(name)) throw new Error('usage: node scripts/baseline.ts save NAME');
	const dir = join(BASELINES, name);
	if (existsSync(dir)) throw new Error(`${dir} exists`);
	mkdirSync(dir, { recursive: true });
	writeFileSync(join(dir, 'markdown.txt'), serialize(current));
	writeFileSync(join(dir, 'conversion.tsv'), tsv(converted));
	const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
	const dirty = execFileSync('git', ['status', '--porcelain'], { cwd: ROOT, encoding: 'utf8' }).trim() !== '';
	const about = [
		`baseline ${name}`,
		`date: ${new Date().toISOString().slice(0, 10)}`,
		`commit: ${commit}${dirty ? ' plus uncommitted changes' : ''}`,
		`Obsidian (recorded nodes): ${fixture.obsidian}`,
		`entries: ${current.size} (Markdown part of the corpus), ${converted.size} conversions (pitfall corpus)`,
		'output: segmentation (markdown.txt); conversion by the plugin core with the places listed for confirmation (conversion.tsv)',
	];
	writeFileSync(join(dir, 'README.txt'), about.join('\n') + '\n');
	console.log(`saved ${dir}`);
}
