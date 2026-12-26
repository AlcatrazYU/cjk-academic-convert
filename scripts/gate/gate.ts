// The gate a change passes before it is released: what this copy of the repository writes, lists in its window and
// says beside each form is compared, place by place, with the release. First it is tried on changes known to be bad
// (bad.json), laid over the data in memory: all of them must be refused.
//
//   node scripts/gate/gate.ts --release <folder> --exams <folder> [--read <n>] [--sheet <file>]
//
// --release: the release's files (git archive 1.0.0 | tar -x -C <folder>). --exams: the official texts, which are not
// in the repository. --read: how many of the changes to what the window says were read, all of them. --sheet: only try
// one change of data, written as in bad.json. Everything unlike the release is written to <exams>/../gate/report. When
// nothing is wrong, passed.json gets the fingerprint that the tests ask for.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { Worker } from 'node:worker_threads';
import type { Target } from '../../src/core/convert.ts';
import { open } from './copy.ts';
import type { Copy, Sheet } from './copy.ts';
import { fingerprint, PASSED } from './fingerprint.ts';
import type { Difference, Done, Job } from './part.ts';
import { examFiles } from './units.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const RELEASE = { version: '1.0.0', fingerprint: '098ed0eb9885daf118321698d836ff02' };
const PARTS = 4;

const option = (name: string): string | undefined => {
	const at = process.argv.indexOf(name);
	return at > 0 ? process.argv[at + 1] : undefined;
};
const stop = (why: string): never => {
	console.error(why);
	process.exit(2);
};
const release = resolve(option('--release') ?? stop('--release <folder with the files of the release>'));
const exams = resolve(option('--exams') ?? stop('--exams <folder with the official texts>'));
if (fingerprint(release, ['src', 'scripts/tables']) !== RELEASE.fingerprint) stop(`${release} is not ${RELEASE.version} as it was released`);
for (const file of examFiles(exams)) if (!existsSync(file)) stop(`no ${file}`);

// What the release makes of the units is kept, for as long as the units and the way of looking are the same.
const looking = createHash('sha256').update(RELEASE.fingerprint);
for (const file of ['copy.ts', 'part.ts', 'units.ts', 'sentences.txt', 'answers.tsv']) looking.update(readFileSync(join(import.meta.dirname, file)));
for (const file of examFiles(exams)) looking.update(`${statSync(file).size}`);
const cache = join(dirname(exams), 'gate');
const base = join(cache, `${RELEASE.version}-${looking.digest('hex').slice(0, 12)}`);
const report = join(cache, 'report');
for (const dir of [base, report]) mkdirSync(dir, { recursive: true });

// The shares, each in a thread. With `first`, all stop at the first fault of any.
async function shares(root: string, how: { sheet?: Sheet; writes?: boolean; first?: boolean }): Promise<Done> {
	const all: Done = { units: 0, characters: 0, listed: 0, wrong: 0, silent: 0, dropped: 0, differences: [], forms: [] };
	const workers: Worker[] = [];
	await new Promise<void>((end, fail) => {
		let left = PARTS;
		for (let part = 0; part < PARTS; part++) {
			const job: Job = { root, release, exams, sheet: how.sheet, part, parts: PARTS, base: join(base, `${part}${how.writes ? '.part' : ''}`), writes: !!how.writes, first: !!how.first };
			const worker = new Worker(new URL('./part.ts', import.meta.url), { workerData: job });
			workers.push(worker);
			worker.once('error', fail);
			worker.once('message', (done: Done) => {
				for (const n of ['units', 'characters', 'listed', 'wrong', 'silent', 'dropped'] as const) all[n] += done[n];
				for (const d of done.differences) all.differences.push(d);
				all.forms.push(...done.forms);
				if (!--left || (how.first && done.differences.length)) end();
			});
		}
	}).finally(() => Promise.all(workers.map(w => w.terminate())));
	return { ...all, forms: [...new Set(all.forms)].sort() };
}

if (!existsSync(join(base, 'forms.json'))) {
	console.log(`what ${RELEASE.version} makes of the texts is written down once`);
	const done = await shares(release, { writes: true });
	for (let part = 0; part < PARTS; part++) renameSync(join(base, `${part}.part`), join(base, `${part}`));
	writeFileSync(join(base, 'forms.json'), JSON.stringify(done.forms));
}
const was = await open(release);
const key = (target: Target, forms: readonly string[]): string => `${target}\t${forms.join('/')}`;
const listed = JSON.parse(readFileSync(join(base, 'forms.json'), 'utf8')) as string[];

/** What the window says of the forms of a place, before and now. */
interface Said {
	target: Target;
	forms: string;
	was: string[];
	now: string[];
}

const tells = (labels: readonly string[]): boolean => labels.every(l => l) && new Set(labels).size === labels.length;

// Everything the window says of the places either copy may list.
function labels(copy: Copy, more: readonly string[] = []): { compared: number; changed: Said[]; wrong: Said[] } {
	const all = new Set([...listed, ...more, ...[was, copy].flatMap(c => [...c.places()].map(([target, forms]) => key(target, forms)))]);
	const changed = [...all].flatMap((k): Said[] => {
		const [target, forms] = k.split('\t') as [Target, string];
		const [before, now] = [was, copy].map(c => c.labels(target, forms.split('/')));
		return before.join('\n') === now.join('\n') ? [] : [{ target, forms, was: before, now }];
	});
	// Where the forms were told apart they still are; and of the Traditional and the Japanese forms only what said
	// nothing, or the same of two forms, may be said otherwise.
	return { compared: all.size, changed, wrong: changed.filter(s => tells(s.was) && (!tells(s.now) || s.target !== 's')) };
}

// Tables that are not the release's: a word written otherwise, even one that no text here has.
const tablesUnlike = (copy: Copy): string[] => [...copy.made].flatMap(([path, text]) => {
	const [a, b] = [was.made.get(path)!, text].map(t => new Set(t.split('\n')));
	return [...[...a].filter(l => !b.has(l)).map(l => `${path} - ${l}`), ...[...b].filter(l => !a.has(l)).map(l => `${path} + ${l}`)];
});

const told = (d: Difference): string => [d.fault, d.unit, d.target, d.text, d.was, d.now].join('\t');

// Why a change known to be bad is refused; empty if it is not.
async function refused(sheet: Sheet): Promise<string[]> {
	const copy = await open(ROOT, sheet);
	const why: string[] = [];
	const [said, tables] = [labels(copy).wrong, tablesUnlike(copy)];
	if (said.length) why.push(`labels ${said.length}: ${said[0].target} ${said[0].forms}`);
	if (tables.length) why.push(`tables ${tables.length}: ${tables[0].slice(0, 80)}`);
	const [first] = (await shares(ROOT, { sheet, first: true })).differences;
	if (first) why.push(told(first).replaceAll('\t', ' | '));
	return why;
}

const only = option('--sheet');
if (only) {
	const why = await refused(JSON.parse(readFileSync(only, 'utf8')) as Sheet);
	console.log(why.length ? `refused: ${why.join('\n  ')}` : 'not refused');
	process.exit(why.length ? 1 : 0);
}

let bad = 0;
for (const { id, why, ...sheet } of JSON.parse(readFileSync(join(import.meta.dirname, 'bad.json'), 'utf8')) as Array<Sheet & { id: string; why: string }>) {
	const found = await refused(sheet);
	console.log(`${found.length ? 'refused, as it must be' : 'NOT REFUSED'}: ${id}, ${why}${found.map(f => `\n    ${f}`).join('')}`);
	if (!found.length) bad++;
}
if (bad) stop('The gate lets a bad change through: it is not to be used before that is mended.');

const now = await open(ROOT);
const [done, tables] = [await shares(ROOT, {}), tablesUnlike(now)];
const said = labels(now, done.forms);
writeFileSync(join(report, 'differences.tsv'), done.differences.map(told).join('\n') + '\n');
writeFileSync(join(report, 'tables.txt'), tables.join('\n') + '\n');
writeFileSync(join(report, 'labels.tsv'), said.changed.map(s => [s.target, s.forms, s.was.join(' | '), s.now.join(' | '), said.wrong.includes(s) ? 'NOT ALLOWED' : ''].join('\t')).join('\n') + '\n');

const faults = new Map<string, number>();
for (const d of done.differences) faults.set(d.fault, (faults.get(d.fault) ?? 0) + 1);
console.log(`looked at ${done.units} texts and words, ${done.characters} characters, for 8 targets; ${done.listed} places listed, ${done.dropped} settled and no longer listed; ${done.wrong} characters unlike the official text, ${done.silent} of them not listed; ${said.compared} rows of labels`);
console.log(`unlike ${RELEASE.version}: ${tables.length} lines of tables, ${[...faults].map(([f, n]) => `${f} ${n}`).join(', ') || 'no place'}, ${said.changed.length} rows of labels (${said.wrong.length} not allowed)`);
const read = Number(option('--read') ?? 0);
if (tables.length || done.differences.length || said.wrong.length) console.log(`REFUSED: see ${report}`);
else if (read !== said.changed.length) console.log(`NOT PASSED YET: read ${join(report, 'labels.tsv')} to the end, then say --read ${said.changed.length}`);
else {
	writeFileSync(join(ROOT, PASSED), JSON.stringify({ release: RELEASE.version, fingerprint: fingerprint(ROOT), units: done.units, places: done.listed, labelsChanged: said.changed.length }, null, '\t') + '\n');
	console.log(`PASSED: ${PASSED}`);
	process.exit(0);
}
process.exit(1);
