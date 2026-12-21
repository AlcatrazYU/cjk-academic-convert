// Decision 53 (4): where a phrase inherited from OpenCC or TerryTian overrides one of our character
// rows. A map row is meant to hold in every word, so an override is a fault: decide the word with a
// word row of ours. A default row holds only outside the words that decide otherwise, so its
// overrides are listed for review (--all), not counted as faults. Decision 58: a remove row takes a
// form away in every word too, so a phrase writing it is a fault (scripts/gen/inherited-words.ts writes
// the word rows for the general standard). tests/data-rules.test.ts runs this.
//
//   node scripts/check/phrase-overrides.ts [--all]
import { SCHEMES, SchemeLibrary } from '../../src/core/schemes.ts';
import type { SchemeId } from '../../src/core/schemes.ts';
import { convertRun } from '../../src/core/doubt.ts';
import { readData } from '../../tests/support/data.ts';

const PHRASES: Record<string, Array<[string, string]>> = {
	opencc: [['opencc', 'STPhrases'], ['opencc', 'TSPhrases'], ['opencc', 'JPShinjitaiPhrases']],
	terrytian: [['terrytian', 'STPhrases'], ['terrytian', 'TSPhrases'], ['terrytian', 'TGPhrases']],
};

export interface Override {
	scheme: SchemeId;
	action: 'map' | 'default' | 'remove';
	source: string;
	want: string;
	// 'word→output' for each inherited word that writes the character otherwise.
	words: string[];
	basis: string;
}

export function phraseOverrides(lib: SchemeLibrary): Override[] {
	const found: Override[] = [];
	for (const id of Object.keys(SCHEMES) as SchemeId[]) {
		const stage = SCHEMES[id][0]!;
		const c = stage.corrections;
		const name = (Array.isArray(c) ? c[0] : c) as string | null | undefined;
		if (!name) continue;
		const all = lib.correctionsFor(name);
		const rows = all.filter(r => r.layer === 'char' && (r.action === 'map' || r.action === 'default'));
		const removes = all.filter(r => r.layer === 'char' && r.action === 'remove' && r.result[0] !== r.source);
		if (!rows.length && !removes.length) continue;
		const ours = new Set(all.filter(r => r.layer === 'word').map(r => r.source));
		const words = new Set<string>();
		for (const [project, file] of PHRASES[stage.project] ?? []) {
			try {
				for (const [k] of lib.entries(project as 'opencc' | 'terrytian', file)) if (!ours.has(k)) words.add(k);
			} catch {
				// The project has no such file.
			}
		}
		for (const r of rows) {
			const want = convertRun(lib.get(id), r.source).output;
			const over: string[] = [];
			for (const w of words) {
				if (!w.includes(r.source)) continue;
				const out = [...convertRun(lib.get(id), w).output];
				if ([...w].some((x, j) => x === r.source && out[j] !== want)) over.push(`${w}→${out.join('')}`);
			}
			if (over.length) found.push({ scheme: id, action: r.action as 'map' | 'default', source: r.source, want, words: over, basis: r.basis });
		}
		for (const r of removes) {
			const gone = r.result[0]!;
			const over: string[] = [];
			for (const w of words) {
				if (!w.includes(r.source)) continue;
				const out = [...convertRun(lib.get(id), w).output];
				if ([...w].some((x, j) => x === r.source && out[j] === gone)) over.push(`${w}→${out.join('')}`);
			}
			if (over.length) found.push({ scheme: id, action: 'remove', source: r.source, want: `not ${gone}`, words: over, basis: r.basis });
		}
	}
	return found;
}

if (import.meta.main) {
	const all = process.argv.includes('--all');
	const found = phraseOverrides(new SchemeLibrary(readData));
	let faults = 0;
	for (const o of found) {
		const fault = o.action !== 'default';
		if (fault) faults += o.words.length;
		if (fault || all) console.log(`${fault ? 'FAULT' : 'review'}\t${o.scheme}\t${o.action}\t${o.source}→${o.want}\t${o.words.length}\t${o.words.slice(0, 8).join(' ')}\t${o.basis.slice(0, 40)}`);
	}
	console.log(`map and remove rows overridden by inherited phrases: ${faults}`);
	process.exit(faults ? 1 : 0);
}
