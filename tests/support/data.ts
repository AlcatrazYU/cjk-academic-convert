// Reads the plugin's data files from the repository, for tests and scripts run in Node.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ReadData } from '../../src/core/schemes.ts';

const ROOT = join(import.meta.dirname, '..', '..');

export const readData: ReadData = path => readFileSync(join(ROOT, path), 'utf8');
