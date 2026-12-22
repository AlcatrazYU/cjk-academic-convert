// Reads the plugin's data files from the repository, for tests and scripts run in Node.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseCorrections, rowsOf } from '../../src/core/corrections.ts';
import type { Correction } from '../../src/core/corrections.ts';
import { CORRECTIONS_PATH } from '../../src/core/schemes.ts';
import type { ReadData } from '../../src/core/schemes.ts';

const ROOT = join(import.meta.dirname, '..', '..');

export const readData: ReadData = path => readFileSync(join(ROOT, path), 'utf8');

/** The rows of src/data/corrections.tsv for a scheme ('a+b': b's after a's), for checks on the data itself. */
export const rowsFor = (ids: string): Correction[] => rowsOf((rows ??= parseCorrections(readData(CORRECTIONS_PATH))), ids);
let rows: Correction[] | undefined;
