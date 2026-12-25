// What the converter goes by beside the word tables: the characters a target's text cannot have, the
// common readings its table lacks, surnames, what stands beside a character. One line each in
// src/data/tables/rules.tsv: whose (a target, or a source script and a target), kind, key, value, gloss.

import { Table } from '../../src/core/table.ts';
import type { ScriptTable } from '../../src/core/detect.ts';
import { AFTER_JAPANESE, OPENCC, ROUTES, TERRYTIAN } from './layers.ts';
import type { From, Layers, Route, Target } from './layers.ts';
import { rareForms } from './opencc.ts';
import { rowsOf } from './rows.ts';
import type { Row } from './rows.ts';
import { cellOf } from './words.ts';
import type { Column } from './make.ts';
import type { JapaneseForms } from './japanese.ts';

export type Rule = [whose: string, kind: string, key: string, value: string, gloss: string];

// The dictionaries whose output is written in each target, and our rows for it: a character they write
// is never foreign to that target (the general standard writes 群, Japanese 芦). `words`: its own
// Traditional phrases (decision 43). `standard`: the rows and table of its own standard, which rewrites
// some Traditional forms (Simplified 它 for 牠, Taiwan 裡 for 裏): what it changes is foreign as well.
const FORMS: Record<Target, { values: readonly string[]; keys?: readonly string[]; words: readonly string[]; rows: string; standard: string | null }> = {
	s: { values: [`${TERRYTIAN}TSCharacters.txt`, `${TERRYTIAN}TSPhrases.txt`], words: [], rows: 't2s', standard: `${TERRYTIAN}TSCharacters.txt` },
	gov: { values: ['STCharacters', 'STPhrases', 'TGCharacters', 'TGPhrases'].map(f => `${TERRYTIAN}${f}.txt`), words: [`${TERRYTIAN}STPhrases.txt`, `${TERRYTIAN}TGPhrases.txt`], rows: 's2gov+t2gov', standard: `${TERRYTIAN}TGCharacters.txt` },
	tw: { values: ['STCharacters', 'STPhrases', 'TWVariants'].map(f => `${OPENCC}${f}.txt`), words: [`${OPENCC}TWVariantsPhrases.txt`, `${OPENCC}TWPhrases.txt`], rows: 's2tw+t2tw', standard: `${OPENCC}TWVariants.txt` },
	hk: { values: ['STCharacters', 'STPhrases', 'HKVariants'].map(f => `${OPENCC}${f}.txt`), words: [`${OPENCC}HKVariantsPhrases.txt`, `${OPENCC}HKPhrases.txt`], rows: 's2hk+t2hk', standard: `${OPENCC}HKVariants.txt` },
	jp: { values: [], keys: [`${OPENCC}JPShinjitaiCharacters.txt`, `${OPENCC}JPShinjitaiPhrases.txt`], words: [], rows: 's2jp+t2jp', standard: null },
};

// Characters that cannot stand in a target's text: Traditional-only and Japanese-only forms in Simplified,
// Simplified-only and Japanese-only forms in Traditional, Simplified-only forms in Japanese (Japanese text
// may use any Traditional character); less whatever the target's own dictionaries and our rows write.
export function foreignTo(target: Target, layers: Layers, rows: readonly Row[], scripts: ScriptTable): Set<string> {
	const { values, keys = [], rows: ids, standard } = FORMS[target];
	const foreign = new Set(target === 's' ? [...scripts.traditional, ...scripts.japanese] : target === 'jp' ? scripts.simplified : [...scripts.simplified, ...scripts.japanese]);
	for (const path of values) for (const forms of layers.dictionary(path).values()) for (const c of forms.join('')) foreign.delete(c);
	for (const path of keys) for (const k of layers.dictionary(path).keys()) for (const c of k) foreign.delete(c);
	if (standard) {
		const route = layers.route(ROUTES.t[target]!);
		const ruled = rowsOf(rows, `t2${target}`).filter(r => r.layer === 'char' && r.action !== 'near').map(r => r.source);
		for (const c of new Set([...ruled, ...[...layers.dictionary(standard).keys()].filter(k => [...k].length === 1)])) {
			const cell = cellOf(route, c);
			// Not where the standard keeps the form as one of the choices (著), nor where common fonts may not
			// have the form it gives (decision 59).
			if (cell.out !== c && !cell.places.some(p => p.forms.includes(c)) && !(cell.out.length > c.length)) foreign.add(c);
		}
	}
	// What our rows write, the target writes (Hong Kong line names keep 綫): a remove row's result is what
	// it takes away, a near row's is the characters beside. A shared word is no evidence: it says what a word of
	// Simplified text means, not that the target knows the character (么喝 in Japanese left 那么 as it stood).
	for (const r of rowsOf(rows, ids)) if (!r.shared && r.action !== 'remove' && r.action !== 'near') for (const c of r.result.join('')) foreign.delete(c);
	// A character the dictionaries wrote and our rows replaced in every word, the target no longer writes, though a
	// word may still offer it (冲 for the general standard: 衝 沖, decision 113; not 苧, written in 苧麻).
	if (target !== 's') {
		const written = [...layers.route(ROUTES.s[target]!).layers[0]!.forms.values()].map(f => f[0]!);
		for (const r of rowsOf(rows, `s2${target}`)) if (r.layer === 'char' && r.action === 'default' && !written.some(f => f.includes(r.source))) foreign.add(r.source);
	}
	return foreign;
}

const idsOf = (from: From, target: Target): string => [...ROUTES[from][target]!, ...(from === 'j' ? [AFTER_JAPANESE[target]!] : [])].map(s => s.rows).join('+');

export function rules(layers: Layers, rows: readonly Row[], columns: ReadonlyMap<string, { rows: Column; route: Route }>, scripts: ScriptTable, japanese: JapaneseForms, zhu: string): Rule[] {
	const out: Rule[] = [];
	for (const [from, targets] of Object.entries(ROUTES) as [From, (typeof ROUTES)[From]][]) for (const target of Object.keys(targets) as Target[]) {
		const id = `${from}>${target}`;
		const own = rowsOf(rows, idsOf(from, target));
		out.push([id, 'pinned', '', [...new Set(own.filter(r => r.layer === 'char' && r.action === 'map' && r.result.join() === r.source).map(r => r.source))].join(''), '']);
		for (const r of own) if (r.action === 'near') out.push([id, 'near', r.source, r.result[0]!, '']);
		const first = rowsOf(rows, ROUTES[from][target]![0]!.rows);
		if (from === 't' && target !== 'tw') for (const r of first) if (r.layer === 'word' && r.action === 'map' && !r.doubt && r.source.includes(zhu)) out.push([id, r.result[0]!.includes(zhu) ? 'zhu' : 'zhe', '', r.source, '']);
		const modern = (f: string): string => (target === 'jp' ? (japanese.modern.get(f)?.forms[0] ?? f) : f);
		for (const r of first) if (r.action === 'surname') out.push([id, 'surname', r.source, r.result.map(modern).join(' '), r.gloss]);
	}
	const kept = new Set(rowsOf(rows, 'jp2t').filter(r => r.layer === 'char' && r.action === 'remove').map(r => r.source));
	const wordsFromJapanese = rowsOf(rows, 'jp2t').filter(r => r.layer === 'word' && r.action === 'map');
	for (const target of Object.keys(FORMS) as Target[]) {
		const { words, rows: ids, standard } = FORMS[target];
		const own = rowsOf(rows, ids);
		const foreign = foreignTo(target, layers, rows, scripts);
		// A variant both regions write, which the general standard keeps in Traditional text (彊, decision 45 (4)).
		if (target === 'gov') {
			const table = new Table(columns.get('tgov')!.rows);
			for (const c of foreign) if (table.get(c)?.out[0] === c) foreign.delete(c);
		}
		// A character made in Japan stays, unless a word of ours writes it otherwise (decision 77): looked at
		// in Chinese text too, where that word decides and anything else leaves it as it is.
		if (target !== 'jp') for (const r of wordsFromJapanese) [...r.source].forEach((c, i) => { if (kept.has(c) && [...r.result[0]!][i] !== c) foreign.add(c); });
		out.push([target, 'foreign', '', [...foreign].join(''), '']);
		// Decision 43: common readings (a character the target's table lacks, the reading it has), and the
		// Traditional words that write the character itself.
		const common = new Map(rowsOf(rows, standard ? `t2${target}` : '').filter(r => r.action === 'common').map(r => [r.source, r.result[0]!]));
		for (const [c, reading] of common) out.push([target, 'common', c, reading, '']);
		const holding = new Set<string>();
		const take = (w: string): void => { if ([...w].length > 1 && [...w].some(c => common.has(c))) holding.add(w); };
		for (const path of [`${OPENCC}STPhrases.txt`, ...words]) for (const forms of layers.dictionary(path).values()) forms.forEach(take);
		for (const k of layers.dictionary(`${OPENCC}TSPhrases.txt`).keys()) take(k);
		for (const r of own) if (r.layer === 'word' && r.action === 'map') r.result.forEach(take);
		if (holding.size) out.push([target, 'words', '', [...holding].sort().join(' '), '']);
	}
	// Characters Japanese text keeps (decisions 42 (5), 43): 机 叶.
	out.push(['j', 'keeps', '', [...new Set(rowsOf(rows, 'jp2t').filter(r => r.layer === 'char' && r.action === 'keep').map(r => r.source))].join(''), '']);
	// Traditional characters whose Simplified form is in an extension block (decision 22).
	for (const [c, forms] of rareForms(layers.text(`${OPENCC}TSCharacters.txt`))) out.push(['s', 'rare', c, forms.join(' '), '']);
	out.push(['gov', 'agreed', '', rowsOf(rows, 's2gov').filter(r => r.layer === 'char' && r.action === 'general').map(r => r.source).join(''), '']);
	return out;
}
