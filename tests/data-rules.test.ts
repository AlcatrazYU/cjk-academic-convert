// Checks over our corrections as a whole: that a later rule does not overturn an earlier one
// (decisions 52 and 53). The data is the real corrections table; nothing here is a sample sentence.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convertRun } from '../src/core/doubt.ts';
import { Converter } from '../src/core/convert.ts';
import { SchemeLibrary } from '../src/core/schemes.ts';
import type { SchemeId } from '../src/core/schemes.ts';
import type { Target } from '../src/core/convert.ts';
import { phraseOverrides } from '../scripts/check/phrase-overrides.ts';
import { readData } from './support/data.ts';

const lib = new SchemeLibrary(readData);
const converter = new Converter(lib);

test('the general standard does not write a variant Annex 1 restricts to other uses (decision 52 (2))', () => {
	// Annex 1 notes: these variants are written only in the senses or names the notes give.
	const restricted = new Set([...'祕釐蒐吒氾讎脩昇鉅劄谿澂']);
	const rows = lib.correctionsFor('s2gov').filter(r => r.layer === 'char' && r.action === 'general' && r.result.some(x => restricted.has(x)));
	assert.deepEqual(rows.map(r => `${r.source}→${r.result.join(' ')}`), []);
});

test('no route to the general standard writes a restricted variant for its standard character (decision 52 (2))', () => {
	const pairs = ['秘祕', '厘釐', '搜蒐', '咤吒', '泛氾', '仇讎', '修脩', '升昇', '巨鉅', '札劄', '溪谿', '澄澂'].map(p => [...p] as [string, string]);
	const wrong: string[] = [];
	for (const id of ['s2gov', 't2gov', 'jp2gov'] as const) for (const [c, v] of pairs) if (convertRun(lib.get(id), c).output.includes(v)) wrong.push(`${id} ${c}→${v}`);
	assert.deepEqual(wrong, []);
	// OpenCC's Japanese table writes every 秘 as 祕; a Chinese line of shared forms only is read as Japanese.
	for (const text of ['便秘になった。', '他便秘了，這很難受。']) assert.equal(converter.convertText('gov', text).map(p => p.output).join('').includes('祕'), false, text);
});

test('our map rows hold in the words inherited from OpenCC and TerryTian (decision 53 (4))', () => {
	const faults = phraseOverrides(lib).filter(o => o.action === 'map');
	assert.deepEqual(faults.map(o => `${o.scheme} ${o.source}: ${o.words.join(' ')}`), []);
});

test('every word row of ours is what the whole pipeline writes for that word (decision 52 (1))', () => {
	const ROUTE: Partial<Record<string, { target: Target; next?: SchemeId }>> = {
		s2gov: { target: 'gov' },
		s2tw: { target: 'tw' },
		s2hk: { target: 'hk' },
		// The rows of a two-stage route act on its first stage; the second stage then runs on them.
		s2jp: { target: 'jp', next: 't2jp' },
		t2gov: { target: 'gov' },
		t2tw: { target: 'tw' },
		t2hk: { target: 'hk' },
		t2jp: { target: 'jp' },
		t2s: { target: 's' },
		jp2s: { target: 's', next: 't2s' },
	};
	// Words script detection reads the other way when they stand alone (P3 category 2).
	const DETECTION = ['s2gov 彷彿', 't2gov 叱吒'];
	const wrong: string[] = [];
	let checked = 0;
	for (const r of lib.correctionsFor(Object.keys(ROUTE).join('+'))) {
		if (r.layer !== 'word' || !['map', 'keep', 'general'].includes(r.action)) continue;
		const route = ROUTE[r.scheme]!;
		checked++;
		const want = route.next ? convertRun(lib.get(route.next), r.result[0]!).output : r.result[0]!;
		// A Japanese word alone, without kana, is read as Chinese; a kana after it makes it Japanese.
		const kana = r.scheme.startsWith('jp') ? 'の' : '';
		const out = converter.convertText(route.target, r.source + kana).map(p => p.output).join('');
		const got = kana && out.endsWith(kana) ? out.slice(0, -kana.length) : out;
		if (got !== want) wrong.push(`${r.scheme} ${r.source}`);
	}
	assert.ok(checked > 1000, `${checked} word rows`);
	assert.deepEqual(wrong, DETECTION);
});
