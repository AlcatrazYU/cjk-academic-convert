// The pitfall corpus, item by item (decision 50 (2)): every trap not right by default and every
// unfolded confirmation line that covers no trap, recorded in tests/fixtures/*-results.tsv.
// tests/pitfalls.test.ts requires the current results to match the record exactly, so a change to any
// item shows in the commit that makes it.
//
//   node scripts/pitfall-results.ts        prints the four outcomes per direction and the rows that differ
//   node scripts/pitfall-results.ts save   writes the current rows as the record

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { corpusDir, resultRows, scoreCorpus, tallyByDirection } from '../tests/support/pitfalls.ts';

const HEADER = '# line\tdirection\ttrap or position\toutcome\tgot want answer, or the choices';
const saving = process.argv[2] === 'save';

// tests/corpus/mixed and tests/corpus/known are scored on the exact characters, each with its own record.
for (const name of ['pitfall', 'mixed', 'known']) {
	const file = join(import.meta.dirname, '..', 'tests', 'fixtures', `${name}-results.tsv`);
	const score = scoreCorpus(undefined, name === 'pitfall' ? undefined : corpusDir(name));
	const rows = resultRows(score);
	if (saving) {
		writeFileSync(file, [HEADER, ...rows, ''].join('\n'));
		console.log(`${name}: saved ${rows.length} rows`);
		continue;
	}
	console.log(name);
	for (const [d, t] of Object.entries(tallyByDirection(score.traps, score.noise)).sort()) console.log(d.padEnd(7), JSON.stringify(t));
	const recorded = existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(l => l && !l.startsWith('#')) : [];
	const was = new Set(recorded);
	const now = new Set(rows);
	for (const r of recorded) if (!now.has(r)) console.log('- ' + r);
	for (const r of rows) if (!was.has(r)) console.log('+ ' + r);
}
