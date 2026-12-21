// The pitfall corpus, item by item (decision 50 (2)): every trap not right by default and every
// unfolded confirmation line that covers no trap, recorded in tests/fixtures/pitfall-results.tsv.
// tests/pitfalls.test.ts requires the current results to match the record exactly, so a change to any
// item shows in the commit that makes it.
//
//   node scripts/pitfall-results.ts        prints the four outcomes per direction and the rows that differ
//   node scripts/pitfall-results.ts save   writes the current rows as the record

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { resultRows, scoreCorpus, tallyByDirection } from '../tests/support/pitfalls.ts';

const RECORD = join(import.meta.dirname, '..', 'tests', 'fixtures', 'pitfall-results.tsv');
const HEADER = '# line\tdirection\ttrap or position\toutcome\tgot want answer, or the choices';

const score = scoreCorpus();
const rows = resultRows(score);
if (process.argv[2] === 'save') {
	writeFileSync(RECORD, [HEADER, ...rows, ''].join('\n'));
	console.log(`saved ${rows.length} rows`);
} else {
	const tally = tallyByDirection(score.traps, score.noise);
	for (const [d, t] of Object.entries(tally).sort()) console.log(d.padEnd(7), JSON.stringify(t));
	let recorded: string[] = [];
	try {
		recorded = readFileSync(RECORD, 'utf8').split('\n').filter(l => l && !l.startsWith('#'));
	} catch {}
	const was = new Set(recorded);
	const now = new Set(rows);
	for (const r of recorded) if (!now.has(r)) console.log('- ' + r);
	for (const r of rows) if (!was.has(r)) console.log('+ ' + r);
}
