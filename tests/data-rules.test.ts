// Checks over our corrections as a whole: that every row takes effect and a later rule does not
// overturn an earlier one (decisions 50 (2), 52 and 53). The data is the real corrections table; the
// only sentences are carriers that show which script the character stands in.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Converter } from '../src/core/convert.ts';
import { Tables } from '../src/core/tables.ts';
import type { Target } from '../src/core/convert.ts';
import { phraseOverrides } from '../scripts/check/phrase-overrides.ts';
import { CORRECTIONS, NAMES, parseRows, SHARED, sharedRows } from '../scripts/tables/rows.ts';
import { readAs, readData, rowsFor } from './support/data.ts';
import type { Direction } from './support/data.ts';

const tables = new Tables(readData);
const converter = new Converter(tables);

test('the general standard does not write a variant Annex 1 restricts to other uses (decision 52 (2))', () => {
	// Annex 1 notes: these variants are written only in the senses or names the notes give.
	const restricted = new Set([...'祕釐蒐吒氾讎脩昇鉅劄谿澂']);
	const rows = rowsFor('s2gov').filter(r => r.layer === 'char' && r.action === 'general' && r.result.some(x => restricted.has(x)));
	assert.deepEqual(rows.map(r => `${r.source}→${r.result.join(' ')}`), []);
});

test('no route to the general standard writes a restricted variant for its standard character (decision 52 (2))', () => {
	const pairs = ['秘祕', '厘釐', '搜蒐', '咤吒', '泛氾', '仇讎', '修脩', '升昇', '巨鉅', '札劄', '溪谿', '澄澂'].map(p => [...p] as [string, string]);
	const wrong: string[] = [];
	for (const id of ['s2gov', 't2gov', 'jp2gov'] as const) for (const [c, v] of pairs) if (readAs(tables, id, c).output.includes(v)) wrong.push(`${id} ${c}→${v}`);
	assert.deepEqual(wrong, []);
	// OpenCC's Japanese table writes every 秘 as 祕; a Chinese line of shared forms only is read as Japanese.
	for (const text of ['便秘になった。', '他便秘了，這很難受。']) assert.equal(converter.convertText('gov', text).map(p => p.output).join('').includes('祕'), false, text);
});

test('our map and remove rows hold in the words inherited from OpenCC and TerryTian (decisions 53 (4), 58)', () => {
	const faults = phraseOverrides(tables).filter(o => o.action !== 'default');
	assert.deepEqual(faults.map(o => `${o.scheme} ${o.source}: ${o.words.join(' ')}`), []);
});

test('every word row of ours is what the whole pipeline writes for that word (decision 52 (1))', () => {
	const ROUTE: Partial<Record<string, { target: Target; next?: Direction }>> = {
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
	const wrong: string[] = [];
	let checked = 0;
	for (const r of rowsFor(Object.keys(ROUTE).join('+'))) {
		if (r.layer !== 'word' || !['map', 'keep', 'general'].includes(r.action)) continue;
		const route = ROUTE[r.scheme]!;
		checked++;
		const want = route.next ? readAs(tables, route.next, r.result[0]!).output : r.result[0]!;
		// A Japanese word alone, without kana, is read as Chinese; a kana after it makes it Japanese.
		// A Traditional one with a character that shows Simplified text (么女) is read with a Traditional one after it.
		const kana = r.scheme.startsWith('jp') ? 'の' : r.scheme === 't2s' && r.source.includes('么') ? '們' : '';
		// Where nothing decides the script, the row's own: 睡不著 may be all the text there is.
		const from = r.scheme.startsWith('jp') ? 'j' : r.scheme.startsWith('t') ? 't' : 's';
		const out = converter.convertText(route.target, r.source + kana, 0, from).map(p => p.output).join('');
		const got = kana ? out.slice(0, -kana.length) : out;
		if (got !== want) wrong.push(`${r.scheme} ${r.source}`);
	}
	assert.ok(checked > 1000, `${checked} word rows`);
	// Our rows write 紮著 in these, and Traditional 紮著 is 紮着 in Japanese since decision 135, which leaves Simplified text as it was.
	assert.deepEqual(wrong, ['s2jp 扎着辫', 's2jp 扎着马尾']);
});

test('a shared word is there once, for targets that have no row of their own for it (decision 82)', () => {
	const shared = sharedRows(readData(SHARED));
	const own = new Set(parseRows(readData(CORRECTIONS)).filter(r => r.layer === 'word').map(r => `${r.scheme} ${r.source}`));
	const keys = shared.map(r => `${r.scheme} ${r.source}`);
	assert.ok(shared.length > 1000, `${shared.length} shared rows`);
	assert.deepEqual(keys.filter((k, i) => keys.indexOf(k) !== i || own.has(k)), []);
	// Some target has the word itself, or there would be nothing to share.
	const targets = new Map<string, number>();
	for (const r of shared) targets.set(r.source, (targets.get(r.source) ?? 0) + 1);
	assert.deepEqual([...targets].filter(([, n]) => n > 3).map(([word]) => word), []);
});

test('a name is there once for a target, and is one name for all of them (decision 84)', () => {
	const names = sharedRows(readData(NAMES), NAMES, '84');
	const others = new Set([...parseRows(readData(CORRECTIONS)).filter(r => r.layer === 'word'), ...sharedRows(readData(SHARED))].map(r => `${r.scheme} ${r.source}`));
	const keys = names.map(r => `${r.scheme} ${r.source}`);
	assert.ok(names.length > 600, `${names.length} name rows`);
	assert.deepEqual(keys.filter((k, i) => keys.indexOf(k) !== i || others.has(k)), []);
	// Every target writes it, by its row here or by one of its own.
	assert.deepEqual([...new Set(names.map(r => r.source))].flatMap(word => ['s2tw', 's2hk', 's2gov', 's2jp'].filter(s => !keys.includes(`${s} ${word}`) && !others.has(`${s} ${word}`)).map(s => `${s} ${word}`)), []);
});

// The scheme whose first stage carries each set of character rows, and the stage after it.
const STAGE: Record<string, { id: Direction; next?: Direction }> = {
	s2gov: { id: 's2gov' },
	t2gov: { id: 't2gov' },
	t2tw: { id: 't2tw' },
	t2hk: { id: 't2hk' },
	t2jp: { id: 't2jp' },
	t2s: { id: 't2s' },
	s2jp: { id: 's2jp', next: 't2jp' },
	jp2t: { id: 'jp2tw', next: 't2tw' },
	jp2gov: { id: 'jp2gov', next: 't2gov' },
};
// Rows that act on Simplified text only: Traditional text keeps what it writes, by a .direct row for the same
// character (decisions 72, 78). They have a test of their own below.
const FORMS_FOR_SIMPLIFIED = rowsFor('t2tw.direct+t2hk.direct+t2jp.direct').filter(r => r.layer === 'char' && ((r.action === 'remove' && r.result[0] !== r.source) || (r.action === 'map' && r.result[0] === r.source)));
const forSimplified = (scheme: string, c: string): boolean => FORMS_FOR_SIMPLIFIED.some(r => r.scheme === `${scheme}.direct` && r.source === c);
const after = (next: Direction | undefined, x: string): string => (next ? readAs(tables, next, x).output : x);

test('every character row takes effect in its stage (decision 50 (2))', () => {
	const wrong: string[] = [];
	let checked = 0;
	for (const r of rowsFor(Object.keys(STAGE).join('+'))) {
		if (r.layer !== 'char' || !['map', 'default', 'add', 'remove', 'fold'].includes(r.action) || forSimplified(r.scheme, r.source)) continue;
		checked++;
		const st = STAGE[r.scheme]!;
		const run = readAs(tables, st.id, r.source);
		// A row that keeps a character of Japanese text (咲) keeps it through both stages.
		const keeps = r.scheme.startsWith('jp') && r.action === 'map' && r.result[0] === r.source;
		const want = keeps ? r.result : r.result.map(x => after(st.next, x));
		const choices = new Set([run.output, ...run.places.flatMap(p => p.choices)]);
		const place = run.places[0];
		const ok =
			r.action === 'map' || r.action === 'default' ? run.output === want[0]
			: r.action === 'add' ? want.every(w => choices.has(w))
			: r.action === 'remove' ? r.result.includes(r.source) || !want.some(w => choices.has(w))
			: !!place && place.folded && want.every(w => place.choices.includes(w));
		if (!ok) wrong.push(`${r.scheme} ${r.action} ${r.source}`);
	}
	assert.ok(checked > 800, `${checked} character rows`);
	// Both regions write these as Traditional text has them, so they stay, the row's form a choice (decision 45 (4)).
	assert.deepEqual(wrong.sort(), ['t2gov default 彫', 't2gov map 閧']);
});

test('a form a target takes for Simplified text only: written there, and Traditional text keeps its own (decisions 72, 78)', () => {
	const target = { 't2tw.direct': 'tw', 't2hk.direct': 'hk', 't2jp.direct': 'jp' } as Record<string, Target>;
	const wrong: string[] = [];
	for (const r of FORMS_FOR_SIMPLIFIED) {
		const row = rowsFor(r.scheme.replace('.direct', '')).find(x => x.layer === 'char' && x.source === r.source && ['map', 'default'].includes(x.action));
		const to = target[r.scheme]!;
		const write = (text: string, from: 's' | 't'): string => converter.convertText(to, text, 0, from).map(p => p.output).join('');
		const simplified = readAs(tables, 't2s', r.source).output;
		if (!row || write(simplified, 's') !== row.result[0]) wrong.push(`${to} ${simplified} ${write(simplified, 's')}`);
		if (!row || write(r.source, 't') === row.result[0]) wrong.push(`${to} ${r.source}`);
	}
	assert.ok(FORMS_FOR_SIMPLIFIED.length >= 10, `${FORMS_FOR_SIMPLIFIED.length} rows`);
	assert.deepEqual(wrong, []);
});

test('every character row is written or offered through the whole pipeline (decision 50 (2))', () => {
	const TARGETS: Record<string, Target[]> = { s2gov: ['gov'], s2tw: ['tw'], s2hk: ['hk'], s2jp: ['jp'], t2gov: ['gov'], t2tw: ['tw'], t2hk: ['hk'], t2jp: ['jp'], t2s: ['s'], jp2t: ['gov', 'tw', 'hk'], jp2gov: ['gov'], jp2jp: ['jp'] };
	// Carriers: the character first, then a clause that shows the script it stands in.
	const carrier = (scheme: string, c: string): string => (scheme.startsWith('s') ? `${c}，这个说法。` : scheme.startsWith('t') ? `${c}，這個說法。` : `${c}の話です。`);
	const at = (target: Target, text: string, i: number): { got: string; offered: string[]; basis: string } => {
		let output = '';
		let shift = 0;
		let basis = '';
		const offered: string[] = [];
		for (const p of converter.convertText(target, text)) {
			output += p.output;
			for (const q of p.places) if (q.start + shift <= i && q.end + shift > i) offered.push(...q.choices.map(c => [...c][i - q.start - shift]!));
			const n = [...p.source].length;
			if (shift <= i && i < shift + n) basis = p.basis[i - shift] ?? '';
			shift += n;
		}
		return { got: [...output][i]!, offered, basis };
	};
	const wrong: string[] = [];
	const offeredOnly: string[] = [];
	let checked = 0;
	for (const r of rowsFor(Object.keys(TARGETS).join('+'))) {
		if (r.layer !== 'char' || forSimplified(r.scheme, r.source)) continue;
		for (const target of TARGETS[r.scheme]!) {
			let want: string[];
			let text = carrier(r.scheme, r.source);
			let i = 0;
			if (r.action === 'surname') [text, i, want] = [`姓${r.source}的人来了。`, 1, [after(STAGE[r.scheme]?.next, r.result[0]!)]];
			else if (r.action === 'common' || r.action === 'oldform') want = [r.result[0]!];
			else if (r.action === 'general') want = r.result;
			// Japanese writes the character (decision 43): the common-reading rule leaves it as it is.
			else if (r.action === 'keep' && r.scheme === 'jp2t') {
				checked++;
				const { got, basis } = at(target, text, 0);
				if (basis === 'common' && got !== r.source) wrong.push(`${r.scheme} ${r.action} ${r.source} ${target}: ${got}`);
				continue;
			}
			else if (r.scheme.startsWith('jp') && r.action === 'map' && r.result[0] === r.source) want = r.result;
			else if ((r.action === 'map' || r.action === 'default') && STAGE[r.scheme]) want = [after(STAGE[r.scheme]!.next, r.result[0]!)];
			else continue;
			checked++;
			const { got, offered } = at(target, text, i);
			const key = `${r.scheme} ${r.action} ${r.source} ${target}`;
			if (want.includes(got)) continue;
			if (want.some(w => offered.includes(w))) offeredOnly.push(key);
			else wrong.push(`${key}: ${got}`);
		}
	}
	assert.ok(checked > 1400, `${checked} checks`);
	assert.deepEqual(wrong, []);
	// Written otherwise but offered, each for a reason. 干: the dictionary's word 干的 (乾的 幹的)
	// decides the character, the surname a choice (decision 44: a longer word decides). 閧: both
	// regions write it as Traditional text has it, so it stays, the row's 哄 a choice (decision 45 (4)); 彫 the same. 藉 is 借 in
	// vernacular text, which the carrier is (decision 59).
	assert.deepEqual(offeredOnly.sort(), ['s2gov surname 干 gov', 't2gov default 彫 gov', 't2gov map 閧 gov', 't2s default 藉 s']);
});

test('every variant form of Japanese text is written in its common form for the Japanese target (decision 49)', () => {
	const wrong: string[] = [];
	let checked = 0;
	for (const line of readData('src/data/jp-variants.tsv').split('\n')) {
		if (!line || line.startsWith('#') || line.startsWith('variant\t')) continue;
		const [variant = '', forms = ''] = line.split('\t');
		const want = forms.split(' ');
		checked++;
		const text = `${variant}の話です。`;
		const pieces = converter.convertText('jp', text);
		const got = [...pieces.map(p => p.output).join('')][0]!;
		const listed = pieces.flatMap(p => p.places).filter(q => q.start === 0).flatMap(q => q.choices.map(c => [...c][0]!));
		if (got !== want[0] || !listed.includes(variant)) wrong.push(`${variant}: ${got} ${listed.join('/')}`);
	}
	assert.ok(checked > 400, `${checked} variants`);
	assert.deepEqual(wrong, []);
});
