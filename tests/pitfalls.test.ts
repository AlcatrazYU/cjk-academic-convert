// The pitfall corpus as a ratchet (decision 34): for each direction, the traps right by default may
// only grow and the silently wrong ones may only shrink. When a change moves these numbers the
// right way, raise the bar here in the same commit.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scorePitfalls, tallyByDirection } from './support/pitfalls.ts';

const BAR: Record<string, { right: number; silent: number }> = {
	s2gov: { right: 1614, silent: 8 },
	s2tw: { right: 845, silent: 15 },
	s2hk: { right: 840, silent: 16 },
	s2jp: { right: 6, silent: 0 },
	t2s: { right: 138, silent: 1 },
	t2gov: { right: 10, silent: 0 },
	t2tw: { right: 6, silent: 0 },
	t2hk: { right: 5, silent: 0 },
	t2jp: { right: 6, silent: 0 },
	jp2tw: { right: 3, silent: 0 },
	jp2hk: { right: 2, silent: 0 },
};

test('pitfall corpus: no direction falls below its bar', () => {
	const traps = scorePitfalls();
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
	const missing = scorePitfalls().filter(x => x.outcome === 'doubt' && !x.offered && (['s2gov', 't2s', 't2gov'].includes(x.direction) || x.file.startsWith('glyph-')));
	assert.deepEqual(missing.map(x => `${x.file}:${x.line}`), []);
});
