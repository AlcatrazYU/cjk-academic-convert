// Invariants on the pitfall sentences put together at random (decision 50 (2)): the sentences are
// invented (tests/corpus/pitfalls), joined with different brackets, quotes and separators by a
// fixed seed, and converted through the whole pipeline for every target. The output has as many
// code points as the input, every character that is not Han is unchanged, and a second conversion
// to the same target changes nothing silently: a change on the second pass is covered by a
// confirmation line, or it is listed below with the reason, and the list must stay exact.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Converter, edits } from '../src/core/convert.ts';
import type { Target } from '../src/core/convert.ts';
import { Tables } from '../src/core/tables.ts';
import { segment } from '../src/core/segment.ts';
import { readData } from './support/data.ts';
import { random } from './support/random-notes.ts';

const DIR = join(import.meta.dirname, 'corpus', 'pitfalls');
const TARGETS: Target[] = ['s', 'gov', 'tw', 'hk', 'mo', 'jp', 'old', 'kr'];
const SEED = 20261221;
const COUNT = 3000;
const WRAP: Array<[string, string]> = [['', ''], ['「', '」'], ['『', '』'], ['“', '”'], ['（', '）'], ['(', ')'], ['《', '》'], ['【', '】'], ['"', '"'], ['〈', '〉']];
const JOIN = ['', '，', '。', ' ', '\n', '\n\n', '：', '、', '；', '…'];

// Changes on the second pass that no confirmation line covers. Each is a short clause with no
// character of its own that shows its script (仆人, 台風, 沈重, 豆干): it follows its neighbours,
// and after the first pass the neighbours read the other way (P3 category 2, step 2 item 5).
// Decision 55 (藴 麽 no longer read as Simplified) and 58 (沈 stays 沈) took five of them away; 59 (彫零 is 凋零
// in Traditional text only) added one. Decisions 61 to 66 took seven away; the nine they added are the
// same kind: 落后 and 五谷 beside Japanese follow it at first, and read as Traditional afterwards. Decision 97 took
// three away and added four: 占据, 种田, 借口 and 很干 beside text of another script.
const KNOWN = [
	'gov #147 后→後',
	'gov #1399 舍→捨',
	'gov #1765 谷→穀',
	'gov #2475 虫→蟲',
	'gov #2719 甦→蘇',
	'tw #147 后→後',
	'tw #1765 谷→穀',
	'tw #2475 虫→蟲',
	'hk #147 后→後',
	'hk #1267 占→佔',
	'hk #1765 谷→穀',
	'hk #2475 虫→蟲',
	// Macao is read by Taiwan and Hong Kong, and has theirs.
	'mo #147 后→後',
	'mo #1267 占→佔',
	'mo #1765 谷→穀',
	'mo #2475 虫→蟲',
	'jp #1 谷→穀',
	'jp #322 种→種',
	'jp #636 沈→瀋',
	'jp #636 干→乾',
	'jp #770 涂→塗',
	'jp #913 借→藉',
	'jp #913 划→劃',
	'jp #913 干→乾',
	'jp #1957 干→乾',
	'jp #1974 种→種',
	// The two targets of forms alone: the same kind, a clause that is read in another script once its neighbours are written
	// for the target (御 beside 台北, 覆 beside Simplified text).
	'old #120 噁→惡',
	'old #147 后→後',
	'old #770 涂→塗',
	'old #999 谷→\uFA54',
	'old #1640 划→劃',
	'old #2201 御→禦',
	'kr #147 后→後',
	'kr #965 覆→復',
	'kr #999 余→餘',
	'kr #1114 覆→復',
	'kr #1640 划→劃',
	'kr #2475 虫→蟲',
	'kr #2773 覆→復',
];

function combos(): string[] {
	const pool: string[] = [];
	for (const file of readdirSync(DIR).filter(f => f.endsWith('.corpus')).sort()) {
		for (const line of readFileSync(join(DIR, file), 'utf8').split('\n')) if (line && !line.startsWith('#')) pool.push(line.split('\t')[0]!.replace(/[〔〕]/g, ''));
	}
	const rand = random(SEED);
	const pick = <T>(a: readonly T[]): T => a[Math.floor(rand() * a.length)]!;
	return Array.from({ length: COUNT }, () => {
		const n = 2 + Math.floor(rand() * 3);
		let text = '';
		for (let j = 0; j < n; j++) {
			const [open, close] = pick(WRAP);
			text += (j ? pick(JOIN) : '') + open + pick(pool) + close;
		}
		return text;
	});
}

const isHan = (c: string): boolean => /\p{Script=Han}/u.test(c);

test('random concatenations keep their length and every other character, and convert again to themselves', () => {
	const converter = new Converter(new Tables(readData));
	// The written text, and the code points a confirmation line covers.
	const once = (target: Target, text: string): { out: string; covered: Set<number> } => {
		const conversion = converter.convert(target, text, segment(text, [], [{ from: 0, to: text.length }]));
		let out = text;
		for (const e of [...edits(conversion.pieces)].reverse()) out = out.slice(0, e.from) + e.insert + out.slice(e.to);
		const covered = new Set<number>();
		for (const p of conversion.pieces) {
			const offset = [...text.slice(0, p.from)].length;
			for (const q of p.places) for (let i = q.start; i < q.end; i++) covered.add(offset + i);
		}
		return { out, covered };
	};
	const broken: string[] = [];
	const silent: string[] = [];
	const all = combos();
	for (const target of TARGETS) {
		all.forEach((text, k) => {
			const source = [...text];
			const first = once(target, text);
			const out = [...first.out];
			if (out.length !== source.length) return void broken.push(`${target} #${k}: length`);
			if (source.some((c, i) => c !== out[i] && !(isHan(c) && isHan(out[i]!)))) broken.push(`${target} #${k}: not Han`);
			const second = once(target, first.out);
			[...second.out].forEach((c, i) => {
				if (c !== out[i] && !second.covered.has(i)) silent.push(`${target} #${k} ${out[i]}→${c}`);
			});
		});
	}
	assert.deepEqual(broken, []);
	assert.deepEqual(silent, KNOWN);
});
