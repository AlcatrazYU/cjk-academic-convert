// Decision 49: the variant and vulgar forms (異体字・俗字) Japanese text may hold, and the common form
// the Japanese target writes for them. Prints src/data/jp-variants.tsv; with --check, compares it with
// the file and exits non-zero on any difference.
//
//   node scripts/gen/jp-variants.ts [--check]
//
// Sources (scripts/gen/jp-sources.ts): MJ縮退マップ (IPA), KANJIDIC2 (EDRDG), Unihan, the Joyo,
// Jinmeiyo and Hyogai tables and the 1956 same-sound rewritings; decision 48's rows, read from
// src/data/corrections.tsv, come first.
//
// A variant x relates to a common form f (a character Japanese writes: in the Joyo or Jinmeiyo table
// or a Hyogai print or simple form; an old form with a decision 48 row stands for its shinjitai) by
// three families of evidence: MJ (the Ministry of Justice's tables of vulgar forms, the family register
// characters' parent character, the dictionaries the map cites), KANJIDIC2's variant cross-references
// and Unihan's z-variants and semantic variants. MJ's residence card table (Chinese characters of
// foreign names) and its inferences from reading and shape are not counted.
//
// f is a form for x when:
//   - two families relate them, one of them Japanese (MJ or KANJIDIC2): one source alone holds
//     relations Japanese does not share (KANJIDIC2 relates 你 to 爾, MJ's table of miswritings relates
//     槁 to 橋, Unihan relates 懣 to 悶);
//   - every Japanese reading of x is a reading of f (KANJIDIC2), where x has readings: a reading f
//     lacks is a word f does not write (傅 reads ふ and かしずく, 伝 neither: 傅 is not 伝);
//   - where x is a character of a Chinese standard, Chinese writes x and f as one character: the same
//     Simplified form (綫 and 線 are both 线). The Japanese target writes the common form for Chinese
//     text too (the converter), and Chinese keeps 嗎 (吗) apart from 罵 (骂), 賬 (账) from 帳 (帐).
// One form: written, the variant folded. More: written, listed, the forms ordered by evidence.
// No row, as written, for:
//   - what decision 48 keeps (a character Japanese writes, a form the Joyo table allows, a 1956
//     rewriting, a JIS X 0208 form beside a character outside the Joyo and Jinmeiyo tables);
//   - a JIS X 0208 character whose forms are all outside JIS X 0208 (焔 beside 焰, 繋 beside 繫): for
//     decades Japanese text could write only it;
//   - a radical or radical form standing alone (亻, 氵, 髙: Unihan gives it no residual strokes);
//   - a Simplified Chinese character (decision 49: Chinese characters in Japanese text are left alone);
//   - a character Chinese keeps apart from every form (above);
//   - a character whose form the Japanese target does not keep in Chinese text: the route of a Chinese
//     stretch writes the form otherwise (厩 is Simplified for 廄, which the route writes), so the
//     output, converted again, would change (廐 stays);
//   - a compatibility ideograph (the converter writes its canonical equivalent).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseCorrections } from '../../src/core/corrections.ts';
import { isHan } from '../../src/core/han.ts';
import { SchemeLibrary } from '../../src/core/schemes.ts';
import { convertRun } from '../../src/core/doubt.ts';
import { readData } from '../../tests/support/data.ts';
import { PATHS, kanjidic, keptAsWritten, mjRelations, need, rewritings, standards, unihan } from './jp-sources.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const OUT = join(ROOT, 'src', 'data', 'jp-variants.tsv');
need(PATHS.tables, PATHS.hyogai, PATHS.kakikae, PATHS.unihan, PATHS.kanjidic, PATHS.mj);

const std = standards();
const uni = unihan();
const rewritten = rewritings();
const kd = kanjidic();
const mj = mjRelations();
const old = new Map(parseCorrections(readFileSync(join(ROOT, 'src', 'data', 'corrections.tsv'), 'utf8')).filter(r => r.scheme === 'jp2jp' && r.action === 'oldform').map(r => [r.source, r.result[0]!]));
const common = (c: string): string => old.get(c) ?? c;
// One character in Chinese: the Traditional-to-Simplified route writes x as the Japanese-to-Simplified route writes f.
const lib = new SchemeLibrary(readData);
const t2s = lib.get('t2s'), jp2s = lib.get('jp2s'), s2jp = lib.get('s2jp'), t2jp = lib.get('t2jp');
const oneInChinese = (x: string, f: string): boolean => !uni.chinese(x) || convertRun(t2s, x).output === convertRun(jp2s, f).output;
const writes = (c: string): boolean => std.written(c) && !old.has(c);

// Evidence: variant -> form -> codes (M + MJ kind, K, U).
const evidence = new Map<string, Map<string, Set<string>>>();
const note = (x: string, y: string, code: string): void => {
	const f = common(y);
	if (f === x || !writes(f)) return;
	let m = evidence.get(x);
	if (!m) evidence.set(x, (m = new Map()));
	let s = m.get(f);
	if (!s) m.set(f, (s = new Set()));
	s.add(code);
};
for (const [x, m] of mj) for (const [y, kinds] of m) for (const k of kinds) if (k !== 'G' && k !== 'R') note(x, y, 'M' + k);
for (const [x, ys] of kd.variants) for (const y of ys) note(x, y, 'K');
for (const [x, ys] of uni.variants) for (const y of ys) note(x, y, 'U');

const families = (codes: Set<string>): Set<string> => new Set([...codes].map(c => c[0]!));
const ORDER = 'MKU';
const strength = (codes: Set<string>): number => [...families(codes)].reduce((n, f) => n + (1 << (2 - ORDER.indexOf(f))), 0);

const rows: Array<{ x: string; forms: string[]; codes: string }> = [];
const kept = new Map<string, string[]>();
const keep = (why: string, x: string) => (kept.get(why) ?? kept.set(why, []).get(why)!).push(x);
for (const x of [...evidence.keys()].sort((a, b) => a.codePointAt(0)! - b.codePointAt(0)!)) {
	if (!isHan(x) || writes(x) || old.has(x) || x.normalize('NFC') !== x) continue;
	const m = evidence.get(x)!;
	if (uni.radical(x)) { keep('a radical form', x); continue; }
	if (uni.simplified(x)) { keep('a Simplified Chinese character', x); continue; }
	const ys = kd.readings.get(x);
	const two = [...m].filter(([, codes]) => {
		const fam = families(codes);
		return fam.size >= 2 && (fam.has('M') || fam.has('K'));
	});
	if (!two.length) { keep('one family of evidence', x); continue; }
	const read = two.filter(([f]) => {
		const fr = kd.readings.get(f);
		return !ys || !fr || [...ys].every(r => fr.has(r));
	});
	if (!read.length) { keep('a reading the form lacks', x); continue; }
	const why = keptAsWritten(std, uni, rewritten, x, read.map(([f]) => f)) || (uni.jis0208.has(x) && read.every(([f]) => !uni.jis0208.has(f)) ? 'the only form in JIS X 0208' : '');
	if (why) { keep(why, x); continue; }
	// Chinese decides whether the row stands, not which forms it lists.
	if (!read.some(([f]) => oneInChinese(x, f))) { keep('two characters in Chinese', x); continue; }
	const forms = read;
	forms.sort((a, b) => strength(b[1]) - strength(a[1]) || b[1].size - a[1].size || a[0].codePointAt(0)! - b[0].codePointAt(0)!);
	const codes = [...new Set(forms.flatMap(([, c]) => [...c]))].sort().join(' ');
	rows.push({ x, forms: forms.map(([f]) => f), codes });
}

// What the Japanese target writes for f in a Chinese stretch: the route's character, then this table's
// form for it. A row stands only where that is f again; dropping a row can unsettle another, so repeat.
for (let dropped = true; dropped; ) {
	dropped = false;
	const form = new Map(rows.map(r => [r.x, r.forms[0]!]));
	const settled = (f: string): boolean => [s2jp, t2jp].every(id => {
		const g = convertRun(id, f).output;
		return (form.get(g) ?? g) === f;
	});
	for (let i = rows.length - 1; i >= 0; i--) {
		if (rows[i]!.forms.every(settled)) continue;
		keep('a form Chinese text does not keep', rows[i]!.x);
		rows.splice(i, 1);
		dropped = true;
	}
}

const text = [
	'# Decision 49 (2026-12-21): variant and vulgar forms (異体字・俗字) in Japanese text, written in the common form for the Japanese',
	'# target, the variant folded; listed where there is more than one form, the first written. Generated by scripts/gen/jp-variants.ts.',
	'# Evidence: M MJ縮退マップ Ver.1.2.0 (Information-technology Promotion Agency, Japan; CC BY-SA 2.1 JP): MS the Ministry of',
	'# Justice table of correct and vulgar forms (民二5202号), ME its table of miswritten and vulgar forms (民一2842号), MP the family',
	'# register characters\' parent character, MD the dictionaries it cites; K KANJIDIC2 (EDRDG, CC BY-SA 4.0) variant cross-references;',
	'# U Unihan z-variants and semantic variants.',
	'variant\tforms\tevidence',
	...rows.map(r => `${r.x}\t${r.forms.join(' ')}\t${r.codes}`),
	'',
].join('\n');

if (process.argv.includes('--check')) {
	const have = readFileSync(OUT, 'utf8');
	const a = new Set(have.split('\n')), b = new Set(text.split('\n'));
	const missing = [...b].filter(l => !a.has(l)), extra = [...a].filter(l => !b.has(l));
	console.log(`jp-variants: ${rows.length} generated; ${missing.length} missing, ${extra.length} extra`);
	for (const l of [...missing.map(l => `missing\t${l}`), ...extra.map(l => `extra\t${l}`)].slice(0, 20)) console.log(l);
	process.exit(missing.length || extra.length ? 1 : 0);
}
const folded = rows.filter(r => r.forms.length === 1).length;
console.error(`jp-variants: ${rows.length} rows, ${folded} folded and ${rows.length - folded} listed; kept as written: ${[...kept].map(([k, v]) => `${k} ${v.length}`).join(', ')}`);
process.stdout.write(text);
