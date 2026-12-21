// The pitfall corpus as a ratchet (decision 34): for each direction, the traps right by default may
// only grow and the silently wrong ones may only shrink. When a change moves these numbers the
// right way, raise the bar here in the same commit. Item by item (decision 50 (2)), every trap not
// right by default and every line listed for nothing must match tests/fixtures/pitfall-results.tsv;
// `node scripts/pitfall-results.ts` shows the rows that differ and `save` records them.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { resultRows, scoreCorpus, tallyByDirection } from './support/pitfalls.ts';

const score = scoreCorpus();

const BAR: Record<string, { right: number; silent: number }> = {
	s2gov: { right: 1615, silent: 8 },
	s2tw: { right: 848, silent: 14 },
	s2hk: { right: 843, silent: 15 },
	s2jp: { right: 48, silent: 0 },
	t2s: { right: 138, silent: 1 },
	t2gov: { right: 10, silent: 0 },
	t2tw: { right: 6, silent: 0 },
	t2hk: { right: 5, silent: 0 },
	t2jp: { right: 12, silent: 0 },
	// The Japanese direction (decision 41): as it stood when its traps were written, then raised by
	// the decided fixes (decisions 5, 19, 32) and the unification step, then by decision 42.
	jp2s: { right: 106, silent: 0 },
	jp2gov: { right: 105, silent: 0 },
	jp2tw: { right: 109, silent: 0 },
	jp2hk: { right: 103, silent: 0 },
	// Through the whole pipeline, script detection included.
	'to-s': { right: 94, silent: 0 },
	'to-gov': { right: 102, silent: 0 },
	'to-tw': { right: 96, silent: 0 },
	'to-hk': { right: 94, silent: 0 },
	'to-jp': { right: 99, silent: 0 },
};

test('pitfall corpus: no direction falls below its bar', () => {
	const { traps } = score;
	const tally = tallyByDirection(traps);
	assert.deepEqual(Object.keys(tally).sort(), Object.keys(BAR).sort());
	for (const [direction, bar] of Object.entries(BAR)) {
		const t = tally[direction]!;
		const silent = traps.filter(x => x.direction === direction && x.outcome === 'silent').map(x => `${x.file}:${x.line} ${x.got}->${x.want}`);
		assert.ok(t.right >= bar.right, `${direction}: ${t.right} right, bar ${bar.right}`);
		assert.ok(t.silent <= bar.silent, `${direction}: ${t.silent} silently wrong, bar ${bar.silent}: ${silent.join(', ')}`);
	}
});

test('pitfall corpus: a listed trap offers the right answer among its choices', () => {
	const missing = score.traps.filter(x => (x.outcome === 'listed' || x.outcome === 'folded') && !x.offered && (['s2gov', 't2s', 't2gov', 'jp2s', 'jp2gov', 'to-s', 'to-gov'].includes(x.direction) || x.file.startsWith('glyph-')));
	assert.deepEqual(missing.map(x => `${x.file}:${x.line}`), []);
});

test('pitfall corpus: every item is as recorded', () => {
	const recorded = readFileSync(join(import.meta.dirname, 'fixtures', 'pitfall-results.tsv'), 'utf8').split('\n').filter(l => l && !l.startsWith('#'));
	const now = resultRows(score);
	const gone = recorded.filter(r => !now.includes(r));
	const added = now.filter(r => !recorded.includes(r));
	assert.deepEqual({ gone, added }, { gone: [], added: [] }, 'run node scripts/pitfall-results.ts, explain each row, then save');
});
