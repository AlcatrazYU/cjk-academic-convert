// Exams of invented sentences (tests/corpus/exams), most of them by reviewers who had not seen the word
// tables. What was right once stays right: a word added for one sentence often breaks another, as 头发 did
// 石头发烫, and only whole sentences show it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Converter } from '../src/core/convert.ts';
import type { Target } from '../src/core/convert.ts';
import { Tables } from '../src/core/tables.ts';
import { readData } from './support/data.ts';

const converter = new Converter(new Tables(readData));

function convert(target: Target, text: string): { out: string; asked: boolean } {
	const pieces = converter.convertText(target, text);
	return { out: pieces.map(p => p.output).join(''), asked: pieces.some(p => p.places.some(q => !q.folded)) };
}

function rows(file: string): string[][] {
	const lines = readFileSync(join(import.meta.dirname, 'corpus/exams', file), 'utf8').split('\n');
	return lines.filter(l => l && !l.startsWith('#')).slice(1).map(l => l.split('\t'));
}

test('every exam sentence is written as its answer says, but for those recorded as still wrong', () => {
	const wrong: string[] = [];
	for (const [targets, text, right, now] of rows('sentences.tsv') as Array<[string, string, string, string?]>) {
		for (const target of targets.split(',') as Target[]) {
			const { out, asked } = convert(target, text);
			if (now ? out + (asked ? '?' : '') !== now : out !== right) wrong.push(`${target} ${text}: ${out}`);
		}
	}
	assert.deepEqual(wrong, []);
});

test('every character an exam looks at is written as its answer says', () => {
	const wrong: string[] = [];
	for (const [targets, text, places] of rows('places.tsv') as Array<[string, string, string]>) {
		for (const target of targets.split(',') as Target[]) {
			const out = [...convert(target, text).out];
			for (const place of places.split(';')) {
				const [word, forms] = place.split('=') as [string, string];
				const at = [...text.slice(0, text.indexOf(word.replace(/[[\]]/g, '')))].length + [...word].indexOf('[');
				if (!forms.includes(out[at]!)) wrong.push(`${target} ${text}: ${out.join('')}`);
			}
		}
	}
	assert.deepEqual(wrong, []);
});

test('a number before 里 is a distance, whatever comes after', () => {
	const numbers = '三 五 十 二十 三十 十多 二十多 三十多 五十多 一百多 两百多 几 几十 十几 二十几 数 数十 百余 十余 三十余 上百 八百 千余 一千多 两万多'.split(' ');
	const after = '，天就黑了 。 外有座庙 地 路 以外 之外 远 长 宽的河 处有个村子 才到 的山路 就到了 左右'.split(' ');
	const wrong: string[] = [];
	for (const target of ['gov', 'tw', 'hk', 'jp'] as Target[]) {
		for (const n of numbers) for (const rest of after) {
			const { out } = convert(target, `他走了${n}里${rest}`);
			if (/[裡裏]/.test(out)) wrong.push(`${target} ${out}`);
		}
	}
	assert.deepEqual(wrong, []);
});
