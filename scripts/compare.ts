// Puts the same questions to OpenCC and to this converter, and counts the answers. Anyone can rerun it.
//
//   node scripts/compare.ts                          the corpora in tests/corpus (all sentences invented)
//   node scripts/compare.ts --lines FILE TARGET FROM  your own text: "right answer<TAB>question" per line,
//                                                    TARGET one of s gov tw hk jp, FROM one of s t jp
//
// How it is kept fair:
// - OpenCC runs from its own dictionaries (third_party/opencc), untouched, with this project's engine,
//   which gives OpenCC's output character for character (tests/engine.test.ts).
// - OpenCC gets several ways to reach each target, one configuration or a chain, and only its best one counts.
// - Taiwan and Hong Kong variants of the answer count as right, for both.
// - OpenCC has no configuration for the mainland's Traditional standard (gov); its s2t is listed there for
//   want of a closer one.
// - The corpora were written around characters known to go wrong, many of them found while fixing this
//   converter, so they flatter it. Official text (--lines) does not.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Converter } from '../src/core/convert.ts';
import type { Target } from '../src/core/convert.ts';
import { CORRECTIONS_PATH, SchemeLibrary } from '../src/core/schemes.ts';
import { readData } from '../tests/support/data.ts';
import { TARGETS, expandDirection, runDirection, sameWriting } from '../tests/support/pitfalls.ts';

type Script = 's' | 't' | 'jp';
const empty = (path: string): string => (path === CORRECTIONS_PATH ? readData(path).split('\n').filter(l => l.startsWith('#') || l.startsWith('scheme\t')).join('\n') + '\n' : readData(path));
const plain = new SchemeLibrary(empty);
const ours = new SchemeLibrary(readData);
const converter = new Converter(ours);
const WAYS: Record<Target, string[]> = {
	s: ['t2s', 'jp2t t2s'],
	gov: ['s2t', 'jp2t', 'jp2t s2t', 's2t jp2t'],
	tw: ['s2tw', 't2tw', 'jp2t t2tw', 'jp2t s2tw', 's2t jp2t t2tw'],
	hk: ['s2hk', 't2hk', 'jp2t t2hk', 'jp2t s2hk', 's2t jp2t t2hk'],
	jp: ['t2jp', 's2t t2jp'],
};
const engines = new Map<string, { convert(text: string): string }>();
const engine = (config: string): { convert(text: string): string } => {
	if (!engines.has(config)) engines.set(config, plain['engineFor']([{ project: 'opencc', config }]).engine);
	return engines.get(config)!;
};
const opencc = (way: string, text: string): string => way.split(' ').reduce((t, config) => engine(config).convert(t), text);
const targetOf = (direction: string): Target => TARGETS[direction] ?? (direction.split('2')[1] as Target);
const cps = (s: string): string[] => [...s];
const pad = (s: string | number, n: number): string => String(s).padStart(n);

const args = process.argv.slice(2);
if (args[0] === '--lines') {
	const [, file, target, from] = args as [string, string, Target, Script];
	const lines = readFileSync(file, 'utf8').split('\n').filter(Boolean).map(l => l.split('\t') as [string, string]);
	let han = 0;
	const wrong = new Map<string, number>([['ours', 0], ['ours, not asked about', 0], ...WAYS[target].map(w => [w, 0] as [string, number])]);
	const add = (k: string): void => void wrong.set(k, wrong.get(k)! + 1);
	for (const [answer, question] of lines) {
		const want = cps(answer);
		han += (answer.match(/\p{Script=Han}/gu) ?? []).length;
		const asked = new Set<number>();
		const got: string[] = [];
		for (const p of converter.convertText(target, question, 0, from as never)) {
			for (const q of p.places) if (!q.folded) for (let i = q.start; i < q.end; i++) asked.add(got.length + i);
			got.push(...cps(p.output));
		}
		want.forEach((c, i) => { if (got[i] !== c) { add('ours'); if (!asked.has(i)) add('ours, not asked about'); } });
		for (const w of WAYS[target]) { const o = cps(opencc(w, question)); want.forEach((c, i) => { if (o[i] !== c) add(w); }); }
	}
	console.log(`${lines.length} lines, ${han} Han characters, to ${target}. Characters that differ from the official text:`);
	for (const [k, n] of wrong) console.log(`${pad(n, 8)}  ${(n / han * 10000).toFixed(1).padStart(6)} per 10,000  ${WAYS[target].includes(k) ? 'OpenCC ' : ''}${k}`);
} else {
	const root = join(import.meta.dirname, '..', 'tests', 'corpus');
	console.log('                      questions |  this converter: right  asked  wrong | OpenCC, best way: right  wrong  (way)');
	for (const dir of ['mixed', 'known', 'pitfalls']) {
		const rows = new Map<string, { n: number; right: number; asked: number; cc: Map<string, number> }>();
		for (const file of readdirSync(join(root, dir)).filter(f => f.endsWith('.corpus')).sort()) {
			for (const line of readFileSync(join(root, dir, file), 'utf8').split('\n')) {
				if (!line.trim() || line.startsWith('#')) continue;
				const [raw = '', answers = ''] = line.split('\t');
				const spans: Array<[number, number]> = [];
				let text = '';
				for (const m of raw.matchAll(/〔([^〕]+)〕|([^〔]+)/gu)) {
					if (m[1]) spans.push([cps(text).length, cps(m[1]).length]);
					text += m[1] ?? m[2];
				}
				for (const group of answers.split(' | ')) {
					const [dirs = '', list = ''] = group.split('=');
					const wants = list.split(',').map(w => w.split('/'));
					for (const direction of dirs.split('+').flatMap(expandDirection)) {
						const target = targetOf(direction);
						const r = rows.get(target) ?? { n: 0, right: 0, asked: 0, cc: new Map<string, number>(WAYS[target].map(w => [w, 0])) };
						rows.set(target, r);
						const { output, places } = runDirection(ours, converter, direction, text);
						const mine = cps(output);
						const theirs = WAYS[target].map(w => [w, cps(opencc(w, text))] as const);
						spans.forEach(([a, n], k) => {
							const read = (o: string[]): string => o.slice(a, a + n).join('');
							r.n++;
							if (sameWriting(read(mine), wants[k]!, direction)) r.right++;
							else if (places.some(p => !p.folded && p.start < a + n && p.end > a)) r.asked++;
							for (const [w, o] of theirs) if (sameWriting(read(o), wants[k]!, direction)) r.cc.set(w, r.cc.get(w)! + 1);
						});
					}
				}
			}
		}
		for (const [target, r] of [...rows].sort()) {
			const [way, right] = [...r.cc].sort((a, b) => b[1] - a[1])[0]!;
			console.log(`${dir.padEnd(9)} to ${target.padEnd(4)} ${pad(r.n, 14)} | ${pad(r.right, 21)} ${pad(r.asked, 6)} ${pad(r.n - r.right - r.asked, 6)} | ${pad(right, 23)} ${pad(r.n - right, 6)}  (${way})`);
		}
	}
}
