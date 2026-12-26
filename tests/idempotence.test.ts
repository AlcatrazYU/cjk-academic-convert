// Invariant 6 (quality-plan §2.1): converting the output again to the same target changes nothing,
// through the whole pipeline (the script of each stretch is judged first). Checked on every pitfall
// sentence for every target; the cases that cannot hold are listed with the reason, and the list
// must stay exact (a case that starts to hold is taken off).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Tables } from '../src/core/tables.ts';
import { Converter } from '../src/core/convert.ts';
import type { Target } from '../src/core/convert.ts';
import { readData } from './support/data.ts';

const DIR = join(import.meta.dirname, 'corpus', 'pitfalls');
const TARGETS: Target[] = ['s', 'gov', 'tw', 'hk', 'mo', 'jp', 'old', 'kr'];

// Each is listed for confirmation on the second pass; none changes silently.
const KNOWN: Record<string, string> = {
	// Traditional 著 is 着 or 著 by context (decision 35).
	'jp-words.corpus|gov|鲁迅著': 'Traditional 著 at the end of a clause',
	'public-s2t.corpus|gov|对著干': 'Traditional 著 between two verbs',
	'public-s2t.corpus|gov|老板板著脸': 'Traditional 著 between two verbs',
	// A verb before 著 shows 着 there too (decision 63); the first pass read the sentence as Simplified, where 著 is kept.
	'public-s2t.corpus|hk|对著干': 'Traditional 著 between two verbs',
	'public-s2t.corpus|hk|老板板著脸': 'Traditional 著 between two verbs',
	'public-s2t.corpus|jp|老板板著脸': 'Traditional 著 between two verbs',
	// The general standard keeps 术 in 蒼术 (a Simplified-only form beside a Traditional-only one).
	's2t-annex.corpus|gov|苍术': 'one Simplified-only and one Traditional-only form',
	// 徵才 is Traditional, but both characters are also Simplified ones, so alone it reads as Simplified.
	'public-s2t.corpus|gov|征才': 'the output shows no script of its own',
	// Taiwan writes 么, the same form as Simplified.
	't2s-annex.corpus|tw|幺麽小丑': 'Taiwan form shared with Simplified',
	// As Taiwan and Hong Kong, by which Macao is read.
	'public-s2t.corpus|mo|对著干': 'Traditional 著 between two verbs',
	'public-s2t.corpus|mo|老板板著脸': 'Traditional 著 between two verbs',
	't2s-annex.corpus|mo|幺麽小丑': 'Taiwan form shared with Simplified',
	// Korea writes 着 by the rule of the general standard.
	'jp-words.corpus|kr|鲁迅著': 'Traditional 著 at the end of a clause',
	'public-s2t.corpus|kr|对著干': 'Traditional 著 between two verbs',
	'public-s2t.corpus|kr|老板板著脸': 'Traditional 著 between two verbs',
	't2s-annex.corpus|kr|幺麽小丑': 'form shared with Simplified',
};

test('a second conversion to the same target changes nothing', () => {
	const converter = new Converter(new Tables(readData));
	const run = (target: Target, text: string): string => converter.convertText(target, text).map(p => p.output).join('');
	const changed: string[] = [];
	for (const file of readdirSync(DIR).filter(f => f.endsWith('.corpus')).sort()) {
		for (const line of readFileSync(join(DIR, file), 'utf8').split('\n')) {
			if (!line || line.startsWith('#')) continue;
			const text = line.split('\t')[0]!.replace(/[〔〕]/g, '');
			for (const target of TARGETS) {
				const once = run(target, text);
				if (run(target, once) !== once) changed.push(`${file}|${target}|${text}`);
			}
		}
	}
	assert.deepEqual(changed.sort(), Object.keys(KNOWN).sort());
});
