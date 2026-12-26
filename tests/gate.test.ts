// What converts, lists and explains may only be released as the gate passed it (scripts/gate): it compares a change
// with the release, place by place, on texts that are not in the repository.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fingerprint, PASSED } from '../scripts/gate/fingerprint.ts';

const ROOT = join(import.meta.dirname, '..');

test('the programs and data are as the gate passed them', () => {
	const passed = JSON.parse(readFileSync(join(ROOT, PASSED), 'utf8')) as { fingerprint: string };
	assert.equal(fingerprint(ROOT), passed.fingerprint, 'something in src, scripts/tables or scripts/gate changed since: run scripts/gate/gate.ts');
});
