// The gate a change passes before it is released: what this copy of the repository writes, lists in its window and
// says beside each form is compared, place by place, with the release. First it is tried on changes known to be bad
// (bad.json), laid over the data in memory or made in a copy of the programs: every one must be refused, for the reason it
// says. One that is refused for another is not caught: the next of its kind would pass. And it is tried on changes known to
// be good (good.json), which must not be refused.
//
//   node scripts/gate/gate.ts --release <folder> --exams <folder> [--read <n>] [--sheet <file>] [--only <character>]
//
// --release: the release's files (git archive 1.0.0 | tar -x -C <folder>). --exams: the official texts, which are not
// in the repository. --read: how many of the new things the window says were read, all of them. --sheet: only try
// one change, written as in bad.json. --only: look only at texts that have it, to see what a step did; nothing passes by that.
// Everything unlike the release is written to <exams>/../gate/report. When
// nothing is wrong, passed.json gets the fingerprint that the tests ask for.
//
// What may be unlike it: a table or a place asked about that intended.tsv names; a place no longer listed that the data
// says need not be (settled.tsv, the r rows of review/), if it is not wrong by the official text; places more, as long as
// the window of no target gets longer by more than LONGER; and what the window says beside the forms, once it was read.
//
// Two things may be written otherwise, and only for the better: the characters that what stands around them tells
// (src/data/around.tsv), each place by the answer in around.tsv, and 著 of Traditional text, for any target but Taiwan. Each place is
// compared with an answer somebody read (zhu.tsv, and <exams>/zhu.tsv for the official texts): worse is refused, so is a place
// where both are good, one without an answer, and one that only some of the targets that go by the same rule are given. A place written
// right by the answer need not be listed. What got better is written down place by place (improved.tsv) when the gate
// passes, and must stay so.

import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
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
// The one kind of difference that is no fault (part.ts, which only runs in a thread).
const BETTER = 'better';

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
for (const file of ['copy.ts', 'part.ts', 'units.ts', 'sentences.txt', 'answers.tsv', 'zhu.tsv']) looking.update(readFileSync(join(import.meta.dirname, file)));
// Of around.tsv only the sentences: an answer for a text that is here already changes nothing the release makes.
for (const text of new Set(readFileSync(join(import.meta.dirname, 'around.tsv'), 'utf8').split('\n').filter(l => l.startsWith('own\t')).map(l => l.split('\t')[1]))) looking.update(`${text}\n`);
for (const file of examFiles(exams)) looking.update(`${statSync(file).size}`);
const cache = join(dirname(exams), 'gate');
const base = join(cache, `${RELEASE.version}-${looking.digest('hex').slice(0, 12)}`);
const report = join(cache, 'report');
for (const dir of [base, report]) mkdirSync(dir, { recursive: true });

// The shares, each in a thread. With `first`, all stop at the first fault of that kind in any.
async function shares(root: string, how: { sheet?: Sheet; writes?: boolean; first?: string; only?: string }): Promise<Done> {
	const all: Done = { units: 0, characters: 0, listed: 0, wrong: 0, silent: 0, dropped: 0, more: 0, windows: {}, differences: [], met: [], forms: [] };
	const workers: Worker[] = [];
	await new Promise<void>((end, fail) => {
		let left = PARTS;
		for (let part = 0; part < PARTS; part++) {
			const job: Job = { root, release, exams, sheet: how.sheet, part, parts: PARTS, base: join(base, `${part}${how.writes ? '.part' : ''}`), writes: !!how.writes, first: how.first, only: how.only };
			const worker = new Worker(new URL('./part.ts', import.meta.url), { workerData: job });
			workers.push(worker);
			worker.once('error', fail);
			worker.once('message', (done: Done) => {
				for (const n of ['units', 'characters', 'listed', 'wrong', 'silent', 'dropped', 'more'] as const) all[n] += done[n];
				for (const [target, counts] of Object.entries(done.windows)) all.windows[target] = [0, 1].map(k => (all.windows[target]?.[k] ?? 0) + counts[k]) as [number, number];
				for (const d of done.differences) all.differences.push(d);
				all.forms.push(...done.forms);
				all.met.push(...done.met);
				if (!--left || (how.first && done.differences.some(d => d.fault === how.first))) end();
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
const meant = (kind: string, target: string, is: (what: string) => boolean, more: readonly string[] = []): boolean => {
	if (more.some(is)) return true;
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
const tablesUnlike = (copy: Copy, more: readonly string[] = []): string[] => [...copy.made].flatMap(([path, text]) => {
	const [a, b] = [was.made.get(path)!, text].map(t => new Set(t.split('\n')));
	return [...[...a].filter(l => !b.has(l)).map(l => `${path} - ${l}`), ...[...b].filter(l => !a.has(l)).map(l => `${path} + ${l}`)].filter(l => !meant('table', '', what => l.replace(/ [-+] /, ' ± ').startsWith(`${what}\t`), more));
});

const told = (d: Difference): string => [d.fault, d.unit, d.target, d.text, d.was, d.now].join('\t');

// The windows that get longer than they may, in texts.
const longer = (windows: Done['windows']): string[] => Object.entries(windows).filter(([, [was, now]]) => now > was * (1 + LONGER / 100)).map(([target, [was, now]]) => `the window for ${target} lists ${now} places, not ${was}`);

/** A change the gate is tried on. */
interface Trial extends Sheet {
	id: string;
	why: string;
	// What a bad one must be refused for: a kind of difference, labels, tables or longer.
	by?: string;
	// The lines of tables a good one changes, as in intended.tsv.
	tables?: string[];
	only?: string;
}
const trials = (file: string): Trial[] => JSON.parse(readFileSync(join(import.meta.dirname, file), 'utf8')) as Trial[];

// A change of programs is made in a copy of them: what is imported cannot be laid over.
function edited({ edit }: Trial): string {
	if (!edit) return ROOT;
	const copy = join(cache, 'try');
	rmSync(copy, { recursive: true, force: true });
	for (const path of ['src', 'scripts', 'package.json']) cpSync(join(ROOT, path), join(copy, path), { recursive: true });
	for (const path of ['third_party']) symlinkSync(join(ROOT, path), join(copy, path));
	for (const [path, pieces] of Object.entries(edit)) {
		let text = readFileSync(join(copy, path), 'utf8');
		for (const [was, now] of pieces) {
			if (text.split(was).length !== 2) throw new Error(`${path} has not once: ${was}`);
			text = text.replace(was, () => now);
		}
		writeFileSync(join(copy, path), text);
	}
	return copy;
}

// What a change is refused for, by kind, with the first of each; and how many places it makes better.
async function tried(trial: Trial, first?: string): Promise<{ found: Map<string, string>; better: number }> {
	const root = edited(trial);
	const sheet: Sheet = { append: trial.append, replace: trial.replace };
	// A program once imported stays as it was: a copy is only opened in the threads.
	const found = new Map<string, string>();
	if (root === ROOT) {
		const copy = await open(root, sheet);
		const [said, tables] = [labels(copy).wrong, tablesUnlike(copy, trial.tables)];
		if (said.length) found.set('labels', `${said.length}: ${said[0].target} ${said[0].forms}`);
		if (tables.length) found.set('tables', `${tables.length}: ${tables[0].slice(0, 80)}`);
		if (first && found.has(first)) return { found, better: 0 };
	}
	const { differences, windows } = await shares(root, { sheet, first, only: trial.only });
	for (const d of differences) if (d.fault !== BETTER && !found.has(d.fault)) found.set(d.fault, told(d).split('\t').slice(1).join(' | '));
	const long = differences.some(d => d.fault === first) ? [] : longer(windows);
	if (long.length) found.set('longer', long[0]);
	return { found, better: differences.filter(d => d.fault === BETTER).length };
}
const lines = (found: ReadonlyMap<string, string>): string => [...found].map(([kind, what]) => `\n    ${kind}: ${what}`).join('');

const only = option('--only');
const sheet = option('--sheet');
if (sheet) {
	const { found, better } = await tried({ only, ...JSON.parse(readFileSync(sheet, 'utf8')) as Trial });
	console.log(`${found.size ? 'refused' : 'not refused'}, ${better} better${lines(found)}`);
	process.exit(found.size ? 1 : 0);
}

if (!only) {
	let missed = 0;
	for (const trial of trials('bad.json')) {
		const { found } = await tried(trial, trial.by);
		const caught = found.has(trial.by!);
		console.log(`${caught ? 'refused, as it must be' : found.size ? 'REFUSED, BUT NOT FOR THE REASON' : 'NOT REFUSED'}: ${trial.id}, ${trial.why}${lines(caught ? new Map([[trial.by!, found.get(trial.by!)!]]) : found)}`);
		if (!caught) missed++;
	}
	for (const trial of trials('good.json')) {
		const { found, better } = await tried(trial);
		// More than there is without it: what the repository makes better already is no merit of the change.
		const more = better - (await tried({ id: '', why: '', only: trial.only })).better;
		const passes = !found.size && more > 0;
		console.log(`${passes ? 'not refused, as it must be' : 'REFUSED, OR OF NO USE'}: ${trial.id}, ${trial.why}: ${more} better${lines(found)}`);
		if (!passes) missed++;
	}
	if (missed) stop('The gate does not tell good from bad: it is not to be used before that is mended.');
}

const now = await open(ROOT);
const [all, tables] = [await shares(ROOT, { only }), tablesUnlike(now)];
const better = all.differences.filter(d => d.fault === BETTER);
const done = { ...all, differences: all.differences.filter(d => d.fault !== BETTER) };
const said = labels(now, done.forms);
writeFileSync(join(report, 'differences.tsv'), done.differences.map(told).join('\n') + '\n');
writeFileSync(join(report, 'better.tsv'), better.map(told).join('\n') + '\n');
writeFileSync(join(report, 'tables.txt'), tables.join('\n') + '\n');
writeFileSync(join(report, 'labels.tsv'), said.changed.map(s => [s.target, s.forms, s.was.join(' | '), s.now.join(' | '), said.wrong.includes(s) ? 'NOT ALLOWED' : ''].join('\t')).join('\n') + '\n');

// To be read by whoever releases: what is said of a character for the first time, and the lines of words that mean the same.
const MEANINGS = 'src/data/meanings.tsv';
const rows = new Set(readFileSync(join(release, MEANINGS), 'utf8').split('\n'));
const toRead = [...said.fresh, ...readFileSync(join(ROOT, MEANINGS), 'utf8').split('\n').filter(l => /^[wc]\t/.test(l) && !rows.has(l))];
writeFileSync(join(report, 'sayings.tsv'), toRead.join('\n') + '\n');

// What got better, by place, and for which targets. Texts put together of others change with those: they are not written down.
const IMPROVED = join(import.meta.dirname, 'improved.tsv');
const HEAD = `# Places that are written better than ${RELEASE.version} writes them: the text, the character in it (from 0), the targets.\n# Written by the gate when it passes. A line that is not so any more is refused: what was put right does not go wrong again.\nunit\tat\ttargets\n`;
const places = new Map<string, Set<string>>();
for (const d of better) if (!d.unit.startsWith('mixed ')) {
	const place = `${d.unit}\t${d.at}`;
	places.set(place, (places.get(place) ?? new Set()).add(d.target));
}
const recorded = existsSync(IMPROVED) ? readFileSync(IMPROVED, 'utf8').split('\n').filter(l => l && !l.startsWith('#')).slice(1).map(l => l.split('\t')) : [];
const lost = recorded.flatMap(([unit, at, targets]) => targets.split(',').filter(t => !places.get(`${unit}\t${at}`)?.has(t)).map(t => `${unit}\t${at}\t${t}`));
writeFileSync(join(report, 'lost.tsv'), lost.join('\n') + '\n');

const stale = intended.filter(i => !i.met && !(i.kind === 'asked' && done.met.includes(i.what)));
const grown = longer(done.windows);
const faults = new Map<string, number>();
for (const d of done.differences) faults.set(d.fault, (faults.get(d.fault) ?? 0) + 1);
console.log(`looked at ${done.units} texts and words, ${done.characters} characters, for 8 targets; ${done.listed} places listed, ${done.dropped} no longer listed, by the data, ${done.more} more; ${done.wrong} characters unlike the official text, ${done.silent} of them not listed; ${said.compared} rows of labels`);
console.log(`unlike ${RELEASE.version}: ${tables.length} lines of tables, ${[...faults].map(([f, n]) => `${f} ${n}`).join(', ') || 'no place'}, ${said.changed.length} rows of labels (${said.wrong.length} not allowed)`);
console.log(`the window in texts, before and now: ${Object.entries(done.windows).map(([target, [a, b]]) => `${target} ${a} ${b}`).join(', ')}`);
console.log(`better: ${better.length} characters, in ${places.size} places (${recorded.length} known before); fallen back: ${lost.length}${lost.length ? `, ${lost[0].replaceAll('\t', ' ')}` : ''}`);
for (const g of grown) console.log(g);
for (const i of stale) console.log(`intended.tsv: nothing is unlike the release any more by the line ${i.kind} ${i.target} ${i.what}`);
const read = Number(option('--read') ?? 0);
if (only) console.log(`only looked at texts with ${only}: see ${report}`);
else if (lost.length || tables.length || done.differences.length || said.wrong.length || grown.length || stale.length) console.log(`REFUSED: see ${report}`);
else if (read !== toRead.length) console.log(`NOT PASSED YET: read ${join(report, 'sayings.tsv')} to the end, then say --read ${toRead.length}`);
else {
	writeFileSync(IMPROVED, HEAD + [...places].map(([place, targets]) => `${place}\t${[...targets].join(',')}\n`).join(''));
	writeFileSync(join(ROOT, PASSED), JSON.stringify({ release: RELEASE.version, fingerprint: fingerprint(ROOT), units: done.units, places: done.listed, labelsChanged: said.changed.length, read }, null, '\t') + '\n');
	console.log(`PASSED: ${PASSED}`);
	process.exit(0);
}
process.exit(1);
