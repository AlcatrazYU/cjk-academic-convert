// Reads the plugin's data files from the repository, for tests and scripts run in Node.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Script } from '../../src/core/detect.ts';
import type { Place } from '../../src/core/place.ts';
import { read } from '../../src/core/read.ts';
import { Tables } from '../../src/core/tables.ts';
import type { ReadData, Target } from '../../src/core/tables.ts';
import { make } from '../../scripts/tables/make.ts';
import { CORRECTIONS, parseRows, rowsOf } from '../../scripts/tables/rows.ts';
import type { Row } from '../../scripts/tables/rows.ts';

const ROOT = join(import.meta.dirname, '..', '..');

export const readData: ReadData = path => readFileSync(join(ROOT, path), 'utf8');

/** The rows of src/data/corrections.tsv for a scheme ('a+b': b's after a's), for checks on the data itself. */
export const rowsFor = (ids: string): Row[] => rowsOf((rows ??= parseRows(readData(CORRECTIONS))), ids);
let rows: Row[] | undefined;

/** The tables as they would be with other data: what `change` gives in place of a file's text. */
export function tablesWith(change: (path: string, text: string) => string): Tables {
	const data: ReadData = path => change(path, readData(path));
	const made = make(data);
	return new Tables(path => made.get(path) ?? data(path));
}

// A script and a target, as the corrections and the corpora name them.
export const DIRECTIONS = ['s2gov', 's2tw', 's2hk', 's2jp', 't2s', 't2gov', 't2tw', 't2hk', 't2jp', 'jp2s', 'jp2gov', 'jp2tw', 'jp2hk'] as const;
export type Direction = (typeof DIRECTIONS)[number];

/** Text read as a script, for a target: the tables alone, before the rules that look at the whole text. */
export function readAs(tables: Tables, direction: Direction, text: string): { output: string; places: Place[] } {
	const [from, target] = direction.split('2') as [string, Target];
	const { out, places } = read(tables.column(target, from[0] as Script)!, text);
	return { output: out.join(''), places };
}
