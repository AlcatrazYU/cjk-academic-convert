// What stands for the state the gate looked at: a hash of the programs and data that decide what is written, listed
// and said, and of the gate itself. A change after the gate passed gives another (tests/gate.test.ts).

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

export const PASSED = 'scripts/gate/passed.json';

export function fingerprint(root: string, dirs: readonly string[] = ['src', 'scripts/tables', 'scripts/gate']): string {
	const files = dirs.filter(dir => existsSync(join(root, dir))).flatMap(dir => readdirSync(join(root, dir), { recursive: true, withFileTypes: true })
		.filter(e => e.isFile() && !e.name.startsWith('.'))
		.map(e => relative(root, join(e.parentPath, e.name)).split(sep).join('/')))
		.filter(path => path !== PASSED)
		.sort();
	const hash = createHash('sha256');
	for (const path of files) hash.update(`${path}\n`).update(readFileSync(join(root, path), 'utf8').replaceAll('\r\n', '\n')).update('\0');
	return hash.digest('hex').slice(0, 32);
}
