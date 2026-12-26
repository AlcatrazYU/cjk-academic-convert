// The gate a change passes before it is released: what this copy of the repository writes, lists in its window and
// says beside each form is compared, place by place, with the release. First it is tried on changes known to be bad
// (bad.json), laid over the data in memory: all of them must be refused.
//
//   node scripts/gate/gate.ts --release <folder> --exams <folder> [--read <n>] [--sheet <file>]
//
// --release: the release's files (git archive 1.0.0 | tar -x -C <folder>). --exams: the official texts, which are not
// in the repository. --read: how many of the new things the window says were read, all of them. --sheet: only try
// one change of data, written as in bad.json. Everything unlike the release is written to <exams>/../gate/report. When
// nothing is wrong, passed.json gets the fingerprint that the tests ask for.
//
// What may be unlike it: a table or a place asked about that intended.tsv names; a place no longer listed that the data
// says need not be (settled.tsv, the r rows of review/), if it is not wrong by the official text; places more, as long as
// the window of no target gets longer by more than LONGER; and what the window says beside the forms, once it was read.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { Worker } from 'node:worker_threads';
import type { Target } from '../../src/core/convert.ts';
import { uiStrings } from '../../src/plugin/i18n.ts';
import { open } from './copy.ts';
import type { Copy, Sheet } from './copy.ts';
import { fingerprint, PASSED } from './fingerprint.ts';
import type { Difference, Done, Job } from './part.ts';
import { examFiles } from './units.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const RELEASE = { version: '1.0.0', fingerprint: '098ed0eb9885daf118321698d836ff02' };
const PARTS = 4;
const LONGER = 1;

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
	const all: Done = { units: 0, characters: 0, listed: 0, wrong: 0, silent: 0, dropped: 0, more: 0, windows: {}, differences: [], met: [], forms: [] };
	const workers: Worker[] = [];
	await new Promise<void>((end, fail) => {
		let left = PARTS;
		for (let part = 0; part < PARTS; part++) {
			const job: Job = { root, release, exams, sheet: how.sheet, part, parts: PARTS, base: join(base, `${part}${how.writes ? '.part' : ''}`), writes: !!how.writes, first: !!how.first };
			const worker = new Worker(new URL('./part.ts', import.meta.url), { workerData: job });
			workers.push(worker);
			worker.once('error', fail);
			worker.once('message', (done: Done) => {
				for (const n of ['units', 'characters', 'listed', 'wrong', 'silent', 'dropped', 'more'] as const) all[n] += done[n];
				for (const [target, counts] of Object.entries(done.windows)) all.windows[target] = [0, 1].map(k => (all.windows[target]?.[k] ?? 0) + counts[k]) as [number, number];
				for (const d of done.differences) all.differences.push(d);
				all.forms.push(...done.forms);
				all.met.push(...done.met);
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

// What the window says of forms that mean the same, in a Chinese interface.
const SAME: ReadonlySet<string> = new Set((({ official, dictionary, common, same }) => [official, dictionary, common, same])(uiStrings('zh').meaning));

// What is said tells the form written from each of the others, but for those said to mean the same.
const tells = ([mine, ...others]: readonly string[]): boolean => !!mine && others.every(l => l && (l !== mine || SAME.has(l)));

// Differences on purpose, each with its reason; and which of them there were.
const intended = readFileSync(join(import.meta.dirname, 'intended.tsv'), 'utf8').split('\n').filter(l => l && !l.startsWith('#')).slice(1).map(l => l.split('\t')).map(([kind, target, ...rest]) => ({ kind, target, what: rest.slice(0, -1).join('\t'), met: false }));
const meant = (kind: string, target: string, is: (what: string) => boolean): boolean => {
	const found = intended.filter(i => i.kind === kind && i.target === target && is(i.what));
	for (const i of found) i.met = true;
	return found.length > 0;
};

// Everything the window says of the places either copy may list.
function labels(copy: Copy, more: readonly string[] = []): { compared: number; changed: Said[]; wrong: Said[]; fresh: string[] } {
	const all = new Set([...listed, ...more, ...[was, copy].flatMap(c => [...c.places()].map(([target, forms]) => key(target, forms)))]);
	// What is said of single characters, by target: 只：只有、只要.
	const sayings = [new Set<string>(), new Set<string>()];
	const changed = [...all].flatMap((k): Said[] => {
		const [target, forms, crossed] = k.split('\t') as [Target, string, string?];
		const [before, now] = [was, copy].map(c => c.labels(target, forms.split('/'), !!crossed));
		for (const [i, said] of [before, now].entries()) for (const [n, label] of said.entries()) {
			const form = forms.split('/')[n];
			if (!SAME.has(label)) for (const one of label.includes('：') ? label.split('；') : [`${form}：${label}`]) sayings[i].add(`${target}\t${one}`);
		}
		return before.join('\n') === now.join('\n') ? [] : [{ target, forms, was: before, now }];
	});
	// Where something was said of the forms, and told them apart, it still does or says that they mean the same.
	return {
		compared: all.size,
		changed,
		wrong: changed.filter(s => (tells(s.was) && !tells(s.now)) || (s.now.includes('') && !s.was.includes(''))),
		fresh: [...sayings[1]].filter(s => !sayings[0].has(s)).sort(),
	};
}

// Tables that are not the release's: a word written otherwise, even one that no text here has.
const tablesUnlike = (copy: Copy): string[] => [...copy.made].flatMap(([path, text]) => {
	const [a, b] = [was.made.get(path)!, text].map(t => new Set(t.split('\n')));
	return [...[...a].filter(l => !b.has(l)).map(l => `${path} - ${l}`), ...[...b].filter(l => !a.has(l)).map(l => `${path} + ${l}`)].filter(l => !meant('table', '', what => l.replace(/ [-+] /, ' ± ').startsWith(`${what}\t`)));
});

const told = (d: Difference): string => [d.fault, d.unit, d.target, d.text, d.was, d.now].join('\t');

// The windows that get longer than they may, in texts.
const longer = (windows: Done['windows']): string[] => Object.entries(windows).filter(([, [was, now]]) => now > was * (1 + LONGER / 100)).map(([target, [was, now]]) => `the window for ${target} lists ${now} places, not ${was}`);

// Why a change known to be bad is refused; empty if it is not.
async function refused(sheet: Sheet): Promise<string[]> {
	const copy = await open(ROOT, sheet);
	const why: string[] = [];
	const [said, tables] = [labels(copy).wrong, tablesUnlike(copy)];
	if (said.length) why.push(`labels ${said.length}: ${said[0].target} ${said[0].forms}`);
	if (tables.length) why.push(`tables ${tables.length}: ${tables[0].slice(0, 80)}`);
	const { differences, windows } = await shares(ROOT, { sheet, first: true });
	if (differences.length) why.push(told(differences[0]).replaceAll('\t', ' | '));
	else why.push(...longer(windows));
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

// To be read by whoever releases: what is said of a character for the first time, and the lines of words that mean the same.
const MEANINGS = 'src/data/meanings.tsv';
const rows = new Set(readFileSync(join(release, MEANINGS), 'utf8').split('\n'));
const toRead = [...said.fresh, ...readFileSync(join(ROOT, MEANINGS), 'utf8').split('\n').filter(l => /^[wc]\t/.test(l) && !rows.has(l))];
writeFileSync(join(report, 'sayings.tsv'), toRead.join('\n') + '\n');

const stale = intended.filter(i => !i.met && !(i.kind === 'asked' && done.met.includes(i.what)));
const grown = longer(done.windows);
const faults = new Map<string, number>();
for (const d of done.differences) faults.set(d.fault, (faults.get(d.fault) ?? 0) + 1);
console.log(`looked at ${done.units} texts and words, ${done.characters} characters, for 8 targets; ${done.listed} places listed, ${done.dropped} no longer listed, by the data, ${done.more} more; ${done.wrong} characters unlike the official text, ${done.silent} of them not listed; ${said.compared} rows of labels`);
console.log(`unlike ${RELEASE.version}: ${tables.length} lines of tables, ${[...faults].map(([f, n]) => `${f} ${n}`).join(', ') || 'no place'}, ${said.changed.length} rows of labels (${said.wrong.length} not allowed)`);
console.log(`the window in texts, before and now: ${Object.entries(done.windows).map(([target, [a, b]]) => `${target} ${a} ${b}`).join(', ')}`);
for (const g of grown) console.log(g);
for (const i of stale) console.log(`intended.tsv: nothing is unlike the release any more by the line ${i.kind} ${i.target} ${i.what}`);
const read = Number(option('--read') ?? 0);
if (tables.length || done.differences.length || said.wrong.length || grown.length || stale.length) console.log(`REFUSED: see ${report}`);
else if (read !== toRead.length) console.log(`NOT PASSED YET: read ${join(report, 'sayings.tsv')} to the end, then say --read ${toRead.length}`);
else {
	writeFileSync(join(ROOT, PASSED), JSON.stringify({ release: RELEASE.version, fingerprint: fingerprint(ROOT), units: done.units, places: done.listed, labelsChanged: said.changed.length, read }, null, '\t') + '\n');
	console.log(`PASSED: ${PASSED}`);
	process.exit(0);
}
process.exit(1);
