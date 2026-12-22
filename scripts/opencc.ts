// OpenCC 1.4.2's own conversion, from its own configurations and dictionaries: what the converter is
// compared with (scripts/compare.ts). Within a stage the longest word from the left; words never cross
// the pieces the segmentation dictionary makes; a character description (⿰ and its operands) stays
// together.

import type { ReadData } from '../src/core/tables.ts';
import { described, Table } from '../src/core/table.ts';
import { parseDictionary, rareForms, reverseDictionary } from './tables/opencc.ts';
import { regionalPhrases } from './tables/scripts.ts';

interface Spec {
	type: string;
	file?: string;
	match_policy?: 'union' | 'short_circuit';
	dicts?: Spec[];
}
interface Config {
	normalization?: { dict: Spec }[];
	segmentation?: { dict: Spec };
	conversion_chain: { dict: Spec }[];
}
interface Hit {
	end: number;
	out: string;
}

export class OpenCC {
	private readonly read: ReadData;
	private readonly tables = new Map<string, Table>();

	constructor(read: ReadData) {
		this.read = read;
	}

	convert(config: string, text: string): string {
		const c = JSON.parse(this.read(`third_party/opencc/config/${config}.json`)) as Config;
		const plain = (c.normalization ?? []).reduce((t, s) => this.stage(s.dict, t), text);
		return this.pieces(c.segmentation?.dict, plain).map(piece => c.conversion_chain.reduce((t, s) => this.stage(s.dict, t), piece)).join('');
	}

	private table(file: string): Table {
		const name = file.replace(/\.\w+$/, '');
		let table = this.tables.get(name);
		if (!table) {
			const text = (n: string): string => this.read(`third_party/opencc/dictionary/${n}.txt`);
			const forms = name === 'TSCharactersExt' ? rareForms(text('TSCharacters')) : name === 'STPhrases_GeneratedFromRegionalPhrases' ? parseDictionary(regionalPhrases(this.read)) : name.endsWith('Rev') ? reverseDictionary(text(name.slice(0, -3))) : parseDictionary(text(name));
			this.tables.set(name, (table = new Table([...forms].map(([k, v]) => [k, { out: [...v[0]!], places: [], claims: true, yields: false, gloss: '' }] as const))));
		}
		return table;
	}

	private hit(spec: Spec, chars: readonly string[], i: number): Hit | null {
		let best: Hit | null = null;
		if (spec.file) for (const { end, row } of this.table(spec.file).at(chars, i)) best = { end, out: row.out.join('') };
		for (const d of spec.dicts ?? []) {
			const hit = this.hit(d, chars, i);
			if (hit && spec.match_policy === 'short_circuit') return hit;
			if (hit && (!best || hit.end > best.end)) best = hit;
		}
		return best;
	}

	private walk(spec: Spec, text: string): { from: string; out: string | null }[] {
		const chars = [...text];
		const out: { from: string; out: string | null }[] = [];
		for (let i = 0; i < chars.length; ) {
			const hit = this.hit(spec, chars, i);
			const end = hit?.end ?? described(chars, i);
			out.push({ from: chars.slice(i, end).join(''), out: hit?.out ?? null });
			i = end;
		}
		return out;
	}

	private stage(spec: Spec, text: string): string {
		return this.walk(spec, text).map(t => t.out ?? t.from).join('');
	}

	// The words of the segmentation dictionary, and the runs between them.
	private pieces(spec: Spec | undefined, text: string): string[] {
		if (!spec) return [text];
		const out: string[] = [];
		let run = false;
		for (const t of this.walk(spec, text)) {
			if (t.out === null && run) out.push(out.pop()! + t.from);
			else out.push(t.from);
			run = t.out === null;
		}
		return out;
	}
}
