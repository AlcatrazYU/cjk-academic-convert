// What stands beside a character settles it (src/core/evidence.ts, decision 79): how a pattern is read,
// which one decides, and what the counted lists may hold.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Converter } from '../src/core/convert.ts';
import { KEPT } from '../src/core/detect.ts';
import { Evidence, parseBeside, patterns, side, weightMark } from '../src/core/evidence.ts';
import { EVIDENCE, Tables } from '../src/core/tables.ts';
import type { Target } from '../src/core/tables.ts';
import { readData } from './support/data.ts';

const at = (text: string, c: string): number => [...text].indexOf(c);
const beside = (text: string, c: string): [string[], string[]] => [side([...text], at(text, c), -1), side([...text], at(text, c), 1)];

test('one side of a character: two things at most, a run of figures or letters as one, up to a mark', () => {
	assert.deepEqual(beside('甲乙丙丁戊', '丙'), [['乙', '甲'], ['丁', '戊']]);
	assert.deepEqual(beside('買12丙，丁', '丙'), [['0', '買'], ['^']]);
	assert.deepEqual(beside('用 Mac 丙', '丙'), [['a', '用'], ['^']]);
	assert.deepEqual(beside('丙 30 天', '丙'), [['^'], ['0', '天']]);
	// A space between Chinese characters is an edge.
	assert.deepEqual(beside('甲 丙 丁', '丙'), [['^'], ['^']]);
	assert.deepEqual(beside('丙𠮷a', '丙'), [['^'], ['𠮷', 'a']]);
	// What introduces speech tells only where it follows.
	assert.deepEqual(beside('甲丙：「乙', '丙'), [['甲', '^'], [':']]);
	assert.deepEqual(beside('甲：丙乙', '丙'), [['^'], ['乙', '^']]);
	assert.deepEqual(beside('かの丙です', '丙'), [['の', 'か'], ['で', 'す']]);
});

test('figures joined to a letter or to more figures are a name, not a number', () => {
	for (const name of ['B2', '5.7', '12:49', '4.2.1', 'R1']) assert.deepEqual(side([...`見${name}丙`], [...name].length + 1, -1), ['a', '見'], name);
	for (const number of ['8', '30', '2-3']) assert.equal(side([...`${number}丙`], [...number].length, -1)[0], '0', number);
	assert.deepEqual(side([...'B 2丙'], 3, -1), ['0', 'a']);
});

test('what is left as it is, and any kind of space, does not part a figure from its character', () => {
	assert.deepEqual(side([...`買8${KEPT}丙`], 3, -1), ['0', '買']);
	assert.deepEqual(side([...`甲${KEPT}丙`], 2, -1), ['甲', '^']);
	assert.deepEqual(side([...'買8\u00a0丙'], 3, -1), ['0', '買']);
});

test('the patterns of a word are of what stands around the whole word', () => {
	assert.deepEqual(patterns([...'甲乙丙丁'], 1, 3, false), ['=', '甲_', '_丁', '甲_丁', '^甲_', '^甲_丁', '_丁^', '甲_丁^', '^甲_丁^']);
	assert.deepEqual(patterns([...'甲丙：'], 1, 2, true), ['~', '甲_', '_:', '甲_:', '_^', '甲_^', '^甲_', '^甲_:']);
	// With nothing beside it there is nothing to go by, but the kind of text.
	assert.deepEqual(patterns([...'丙'], 0, 1, true), ['~']);
	assert.deepEqual(patterns([...'，丙：'], 1, 2, false), []);
});

test('the strongest evidence decides, and evidence that fits both ways settles nothing', () => {
	const list = new Evidence(`# a comment\n丙\t一\t甲_${weightMark(5)} _丁${weightMark(9)}\n丙\t二\t甲_丁${weightMark(20)} =${weightMark(1)}\n丙\t?\t_戊${weightMark(12)}\n丙戊\t二戊\t_^${weightMark(3)}`);
	const form = (text: string, start: number, end = start + 1): string | null | undefined => list.at([...text], start, end, false)?.form;
	assert.equal(form('乙丙丁', 1), '一');
	assert.equal(form('甲丙丁', 1), '二');
	assert.equal(form('甲丙乙', 1), '一');
	assert.equal(form('乙丙乙', 1), '二');
	assert.equal(form('甲丙戊', 1), undefined);
	assert.equal(form('甲丙戊', 1, 3), '二戊');
	assert.equal(form('甲乙', 0), undefined);
	assert.equal(list.at([...'乙丙乙'], 1, 2, true), null);
	assert.throws(() => new Evidence('丙\t一'));
	// A form that is only likely is written, and still asked about.
	const likely = new Evidence(`丙\t一?\t甲_${weightMark(5)}\n丙\t二\t_丁${weightMark(9)}`);
	assert.deepEqual(likely.at([...'甲丙'], 1, 2, false), { form: '一', weight: 5, sure: false });
	assert.equal(likely.at([...'甲丙丁'], 1, 2, false)?.sure, true);
});

test('a near row of the corrections tells that a form is certain', () => {
	const list = new Evidence('');
	list.settle('丙', parseBeside('丙', '甲乙_丁'));
	assert.deepEqual(list.at([...'甲丙'], 1, 2, false), { form: null, weight: 0, sure: true });
	assert.deepEqual(list.at([...'丙丁'], 0, 1, false), { form: null, weight: 0, sure: true });
	assert.equal(list.at([...'丁丙'], 1, 2, false), null);
	list.settle('戊', parseBeside('戊', '__vernacular=己'));
	assert.equal(list.at([...'戊'], 0, 1, true)?.form, '己');
	assert.equal(list.at([...'戊'], 0, 1, false), null);
	assert.throws(() => parseBeside('丙', '甲乙'));
});

const files = Object.entries(EVIDENCE) as Array<[Target, string]>;

test('a list holds each pattern once, two characters each way at most or one or two of a clue, and forms as long as what they write', () => {
	const thing = String.raw`[0a:^\p{Script=Han}]`;
	const pattern = new RegExp(`^(?:[~=]|(?:${thing}{0,2}_${thing}{0,2})|\\*(?:~|\\p{Script=Han}{0,2}))[A-Zb-z]$`, 'u');
	for (const [target, path] of files) {
		const seen = new Set<string>();
		for (const line of readData(path).split('\n')) {
			if (!line || line.startsWith('#')) continue;
			const [word, form, list, ...rest] = line.split('\t');
			assert.deepEqual(rest, [], `${target} ${line}`);
			assert.ok(form === '?' || form === '=' || [...form!.replace(/\?$/, '')].length === [...word!].length, `${target} ${word} ${form}`);
			for (const p of list!.split(' ')) {
				assert.match(p, pattern, `${target} ${word}`);
				// A clue is added up for each form; what stands beside tells one.
				const key = `${word} ${p.startsWith('*') ? form : ''} ${p.slice(0, -1)}`;
				assert.ok(!seen.has(key), `${target} ${word} ${p}`);
				seen.add(key);
			}
		}
		assert.ok(seen.size > 100, target);
	}
});

// The lists of the text itself, over the project's own tables.
function converter(target: Target, list: string): (text: string) => ReturnType<Converter['convertText']>[number] {
	const made = new Converter(new Tables(name => (name === EVIDENCE[target] ? list : readData(name))));
	return text => made.convertText(target, text, 0, 's')[0]!;
}

test('what the evidence writes can be changed back, and is asked about only where it is not certain', () => {
	const line = (form: string): string => `制\t${form}\t丙_${weightMark(9)}`;
	const place = (list: string): { output: string; choices: string[]; folded: boolean } => {
		const { output, places } = converter('gov', list)('丙制');
		const p = places.find(q => q.start === 1)!;
		return { output, choices: p.choices.slice(0, 2), folded: p.folded };
	};
	assert.deepEqual(place(line('製')), { output: '丙製', choices: ['製', '制'], folded: true });
	const asked = (form: string): boolean => converter('tw', `干\t${form}\t丙_${weightMark(9)}`)('丙干').places.some(p => !p.folded);
	assert.equal(asked('乾'), false);
	assert.equal(asked('乾?'), true);
	assert.equal(asked('='), false);
	assert.equal(converter('tw', '')('丙干').places.some(p => !p.folded), true);
});

test('a place a word leaves open is settled by its own evidence, in a compatibility form too', () => {
	// 没干 is one word to the tables, written two ways; 丙 before it tells.
	const list = `没干\t沒乾\t丙_${weightMark(9)}\n里\t里\t丙_${weightMark(9)}`;
	assert.equal(converter('tw', list)('丙没干').output, '丙沒乾');
	assert.equal(converter('tw', list)('丁没干').output, '丁沒幹');
	assert.equal(converter('tw', list)('丙里').output, '丙里');
	assert.equal([...converter('tw', list)('丙\uf9e9').output][1], [...converter('tw', list)('丙里').output][1]);
});

test('a surname outweighs what stands beside it', () => {
	const list = `范\t範\t_先${weightMark(30)}`;
	assert.equal(converter('tw', list)('范先生来了。').output, '范先生來了。');
});
