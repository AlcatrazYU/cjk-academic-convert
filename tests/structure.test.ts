// How the converter is put together (Internal-8, step 3), as rules a change cannot quietly break: the
// core reads tables and nothing else, no rule names a Chinese character itself, one target's columns do
// nothing to another's, and the tables are what the dictionaries and our corrections now give.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { Converter } from '../src/core/convert.ts';
import { AFTER_JAPANESE, AROUND, CUES, EVIDENCE, MEANINGS, ORDINARY, REVIEW, RULES, SCRIPTS, SETTLED, Tables, TARGETS, WORDS } from '../src/core/tables.ts';
import { dataFiles } from '../scripts/plugin-data.ts';
import { make } from '../scripts/tables/make.ts';
import { ACTIONS } from '../scripts/tables/rows.ts';
import { DERIVED } from '../src/core/forms.ts';
import { readData } from './support/data.ts';

const ROOT = join(import.meta.dirname, '..');
const under = (dir: string, end: RegExp): string[] =>
	readdirSync(join(ROOT, dir), { withFileTypes: true, recursive: true })
		.filter(e => e.isFile() && end.test(e.name))
		.map(e => relative(ROOT, join(e.parentPath, e.name)))
		.sort();

// Source files without their comments.
const code = new Map(
	['src', 'scripts/tables'].flatMap(dir => under(dir, /\.ts$/)).map(path => [
		path,
		readFileSync(join(ROOT, path), 'utf8').replace(/("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\/\/.*|\/\*[\s\S]*?\*\//g, (_, text: string | undefined) => text ?? ''),
	]),
);
const core = [...code].filter(([path]) => path.startsWith('src/core/'));

test('the kinds of correction row are closed: new knowledge is a row, not a new kind', () => {
	assert.deepEqual([...ACTIONS], ['default', 'add', 'remove', 'fold', 'map', 'keep', 'common', 'surname', 'general', 'oldform', 'only', 'near']);
});

test('the plugin reads the tables and the cues, no dictionary and no correction', () => {
	assert.deepEqual(dataFiles(readData), [...Object.values(WORDS), ...Object.values(EVIDENCE), ...Object.values(REVIEW), ...Object.values(DERIVED).map(({ path }) => path), ORDINARY, RULES, SCRIPTS, CUES, AROUND, MEANINGS, SETTLED].sort());
	assert.deepEqual([...code].filter(([path, text]) => path.startsWith('src/') && /third_party|corrections|scripts\/tables/.test(text)).map(([path]) => path), []);
	// The paths are named where the tables are, and with the targets that have forms of their own; all are read in one place.
	assert.deepEqual(core.filter(([, text]) => /src\/data/.test(text)).map(([path]) => path).sort(), ['src/core/forms.ts', 'src/core/tables.ts']);
	assert.deepEqual(core.filter(([, text]) => /\bthis\.read\(/.test(text)).map(([path]) => path), ['src/core/tables.ts']);
});

test('no program names a Chinese character: they are data', () => {
	const interfaceText = 'src/plugin/i18n.ts';
	const found = [...code].filter(([path]) => path !== interfaceText).flatMap(([path, text]) => text.split('\n').filter(line => /[\p{Script=Han}\u3400-\u9fff]|\\u(?:[4-9][0-9a-f]{3}|3[4-9a-f][0-9a-f]{2})/iu.test(line)).map(line => `${path}: ${line.trim()}`));
	assert.deepEqual(found, []);
});

test('converting never reads the lists to look over nor what is said of a form: they only say what to show afterwards (decisions 87 and 90)', () => {
	const lists = new Set<string>([...Object.values(REVIEW), MEANINGS]);
	const converter = new Converter(new Tables(path => {
		assert.ok(!lists.has(path), path);
		return readData(path);
	}));
	converter.useOwnWords([{ s: '周末', t: '周末', j: '周末', ask: true }]);
	for (const target of [...TARGETS, 'old', 'kr', 'mo'] as const) for (const text of ['至于周末一代，他托人去问。', '他記著這件事。', '大学で学ぶ。']) converter.convertText(target, text);
	assert.throws(() => converter.tables.review('tw'));
	assert.throws(() => converter.meaningsOf('tw', ['製', '制']));
});

test('every list of cues is asked for', () => {
	const lists = new Set(readData(CUES).split('\n').filter(line => line && !line.startsWith('#')).slice(1).map(line => line.split('\t')[0]!));
	const text = [...code.values()].join('\n');
	assert.deepEqual([...lists].filter(name => !text.includes(`'${name}'`)), []);
});

test('converting to one target takes nothing from another', () => {
	const lines = under('tests/corpus', /\.(corpus|txt|md)$/).flatMap(path => readFileSync(join(ROOT, path), 'utf8').split('\n')).filter(line => line && !line.startsWith('#')).map(line => line.split('\t')[0]!.replace(/[〔〕]/g, ''));
	assert.ok(lines.length > 2000);
	const whole = new Converter(new Tables(readData));
	const data = new Map([...Object.values(WORDS), ...Object.values(EVIDENCE), ORDINARY, RULES, SCRIPTS, CUES, AROUND].map(path => [path, readData(path)]));
	for (const target of TARGETS) {
		// Every other target's column writes nonsense, and its rules and evidence are gone.
		const alone = new Map(data);
		for (const path of Object.values(WORDS)) {
			const text = data.get(path)!.split('\n').filter(line => line && !line.startsWith('#'));
			const names = text[0]!.split('\t');
			const mine = names.map((name, i) => i === 0 || name === target || name === AFTER_JAPANESE + target);
			alone.set(path, [text[0]!, ...text.slice(1).map(line => { const cells = line.split('\t'); return names.map((_, i) => (mine[i] ? (cells[i] ?? '') : 'x'.repeat([...cells[0]!].length))).join('\t'); })].join('\n'));
		}
		for (const [of, path] of Object.entries(EVIDENCE)) if (of !== target) alone.set(path, '');
		alone.set(RULES, data.get(RULES)!.split('\n').filter(line => line.startsWith('#') || line.startsWith('whose\t') || !TARGETS.some(t => t !== target && new RegExp(`^(?:.>)?${t}\t`).test(line))).join('\n'));
		alone.set(AROUND, data.get(AROUND)!.split('\n').filter(line => !/^[stj]\t/.test(line) || line.split('\t')[1].split(',').includes(target)).join('\n'));
		const converter = new Converter(new Tables(path => alone.get(path)!));
		const differ = lines.filter(line => JSON.stringify(converter.convertText(target, line)) !== JSON.stringify(whole.convertText(target, line)));
		assert.deepEqual(differ.slice(0, 5), [], `${target}: ${differ.length} lines`);
	}
});

test('the tables are what the dictionaries and corrections give now', () => {
	for (const [path, text] of make(readData)) assert.ok(readData(path) === text, `${path} is out of date: node scripts/tables/make.ts`);
});
