// How the core is put together (Internal-8, step 2), as rules a change cannot quietly break: each kind
// of knowledge is read in one place, no rule names a Chinese character itself, converting to one
// target reads nothing of another, and the tables worked out beforehand are up to date.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { ACTIONS, Corrections } from '../src/core/corrections.ts';
import { Converter } from '../src/core/convert.ts';
import type { Target } from '../src/core/convert.ts';
import { CORRECTIONS_PATH, CUES_PATH, SchemeLibrary } from '../src/core/schemes.ts';
import { derived } from '../scripts/gen/derived.ts';
import { readData } from './support/data.ts';

const ROOT = join(import.meta.dirname, '..');
const under = (dir: string, end: RegExp): string[] =>
	readdirSync(join(ROOT, dir), { withFileTypes: true, recursive: true })
		.filter(e => e.isFile() && end.test(e.name))
		.map(e => relative(ROOT, join(e.parentPath, e.name)))
		.sort();

// Source files without their comments.
const code = new Map(
	under('src', /\.ts$/).map(path => [
		path,
		readFileSync(join(ROOT, path), 'utf8').replace(/("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\/\/.*|\/\*[\s\S]*?\*\//g, (_, text: string | undefined) => text ?? ''),
	]),
);
const core = [...code].filter(([path]) => path.startsWith('src/core/'));
const calls = (pattern: string): number => core.reduce((n, [, text]) => n + [...text.matchAll(new RegExp(pattern, 'g'))].length, 0);

test('the kinds of correction row are closed: new knowledge is a row, not a new kind', () => {
	assert.deepEqual([...ACTIONS], ['default', 'add', 'remove', 'fold', 'map', 'keep', 'common', 'surname', 'general', 'oldform', 'only', 'near']);
});

test('the corrections are read by kind, each kind in one place', () => {
	const outside = core.filter(([path]) => path !== 'src/core/corrections.ts');
	assert.deepEqual(outside.filter(([, text]) => /\.action\b|\bparseCorrections\b|\browsOf\b/.test(text)).map(([path]) => path), [], 'rows seen outside corrections.ts');
	const methods = Object.getOwnPropertyNames(Corrections.prototype).filter(name => name !== 'constructor' && name !== 'chars');
	assert.ok(methods.length > 10);
	const read = (name: string): [string, number] => [name, calls(`\\bcorrections(?:\\(\\))?\\.${name}\\(`)];
	assert.deepEqual(methods.map(read), methods.map(name => [name, 1]));
	// The other tables likewise.
	for (const name of ['jpVariants', 'jpCommon', 'regions']) assert.equal(calls(`\\blibrary\\.${name}\\(`), 1, name);
});

test('the core names no Chinese character: they are data', () => {
	const interfaceText = 'src/plugin/i18n.ts';
	const found = [...code].filter(([path]) => path !== interfaceText).flatMap(([path, text]) => text.split('\n').filter(line => /[\p{Script=Han}\u3400-\u9fff]|\\u(?:[4-9][0-9a-f]{3}|3[4-9a-f][0-9a-f]{2})/iu.test(line)).map(line => `${path}: ${line.trim()}`));
	assert.deepEqual(found, []);
});

test('every list of cues is asked for', () => {
	const lists = new Set(readData(CUES_PATH).split('\n').filter(line => line && !line.startsWith('#')).slice(1).map(line => line.split('\t')[0]!));
	const text = core.map(([, t]) => t).join('\n');
	assert.deepEqual([...lists].filter(name => !text.includes(`'${name}'`)), []);
});

// What each target may read: its own rows and dictionaries. The OpenCC character and phrase tables
// between Simplified, Traditional and Japanese are the same for every target.
const OWN: Record<Target, { rows: string[]; files: RegExp }> = {
	s: { rows: ['t2s', 'jp2t', 'jp2s'], files: /terrytian\/t2gov\/(t2s\.json|TS|CJK)/ },
	gov: { rows: ['s2gov', 't2gov', 't2gov.direct', 'jp2t', 'jp2gov'], files: /terrytian\/t2gov\/(s2t|t2gov|ST|TG|CJK)|src\/data\/regions/ },
	tw: { rows: ['s2tw', 't2tw', 't2tw.direct', 'jp2t'], files: /opencc\/(config\/\w+tw|dictionary\/TW)/ },
	hk: { rows: ['s2hk', 't2hk', 't2hk.direct', 'jp2t', 'jp2hk'], files: /opencc\/(config\/\w+hk|dictionary\/HK)/ },
	jp: { rows: ['s2jp', 't2jp', 't2jp.direct', 'jp2t', 'jp2jp'], files: /opencc\/config\/\w+2jp|src\/data\/jp-/ },
};
const SHARED = /src\/data\/(corrections|cues|scripts|regional-phrases)|opencc\/(config\/(s2t|jp2t)\.json|dictionary\/(ST|TS|JP|CJK))/;

test('converting to one target reads nothing of another, and gives the same without it', () => {
	const lines = under('tests/corpus', /\.(corpus|txt|md)$/).flatMap(path => readFileSync(join(ROOT, path), 'utf8').split('\n')).filter(line => line && !line.startsWith('#')).map(line => line.split('\t')[0]!.replace(/[〔〕]/g, ''));
	assert.ok(lines.length > 2000);
	const whole = new Converter(new SchemeLibrary(readData));
	for (const target of Object.keys(OWN) as Target[]) {
		const { rows, files } = OWN[target];
		const alone = new Converter(
			new SchemeLibrary(path => {
				assert.ok(SHARED.test(path) || files.test(path), `${target} reads ${path}`);
				const text = readData(path);
				return path === CORRECTIONS_PATH ? text.split('\n').filter((line, i) => i === 0 || line.startsWith('#') || line.startsWith('scheme\t') || rows.includes(line.split('\t')[0]!)).join('\n') : text;
			}),
		);
		const differ = lines.filter(line => JSON.stringify(alone.convertText(target, line)) !== JSON.stringify(whole.convertText(target, line)));
		assert.deepEqual(differ.slice(0, 5), [], `${target}: ${differ.length} lines`);
	}
});

test('the tables worked out beforehand are what the dictionaries and corrections give now', () => {
	for (const [path, text] of derived(readData)) assert.ok(readData(path) === text, `${path} is out of date: node scripts/gen/derived.ts`);
});
