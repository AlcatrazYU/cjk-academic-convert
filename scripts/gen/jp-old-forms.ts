// Decision 48: the old forms Japanese text may hold, and the shinjitai the Japanese target writes for
// them, each with its basis. Prints the jp2jp oldform rows of src/data/corrections.tsv; with --check,
// compares them with the rows there and exits non-zero on any difference.
//
//   node scripts/gen/jp-old-forms.ts [--check]
//
// Sources (scripts/gen/jp-sources.ts): the Joyo table (2010) old forms in brackets, the Jinmeiyo table
// variants in brackets, the Hyogai glyph table (2000), the 1956 same-sound rewritings, Unihan and the
// Kyoto Kanji/TC/SC mapping table; the characters OpenCC's Japanese route changes, from third_party.
//
// Classes:
//   joyo      an old form in the Joyo table's brackets: the Joyo character, folded
//   jinmei    a bracketed variant in the Jinmeiyo table: the character outside the brackets, folded,
//             unless the variant is the Hyogai table's print form (檜, 禰, 禱: general text writes them)
//   other     a character the Japanese route changes otherwise, where a standard gives the form (our
//             Japanese route rows, the Hyogai print form, a Joyo or Jinmeiyo character where neither
//             table has the old one: 內 → 内; the JIS X 0208 form, the old one not in it: 暨 → 曁):
//             folded where the two are one character (Unihan z-variant
//             or semantic variant, or the Kyoto table maps the Japanese character to this Traditional
//             one alone), listed otherwise (才 maps to 才, 纔 and 財: 纔 is in Japanese another word)
// Outside the two tables' brackets, no row for a character Japanese writes as it is:
//   - in the Joyo or Jinmeiyo table, a Hyogai print form or a Hyogai simple form (懼, 峯, 屏, 鴎);
//   - a form the Joyo table allows beside its own (填 beside 塡, Unihan kJoyoKanji);
//   - the older character of a 1956 same-sound rewriting (兇 → 凶, 颱 → 台): requirements 4.4 keep
//     the author's word;
//   - the JIS X 0208 form of a character outside the Joyo and Jinmeiyo tables (顛 beside the print
//     form 顚): Japan's character set standard writes it.
// Compatibility ideographs outside the Joyo brackets need no row: the converter writes their Unicode
// canonical equivalent.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readAs, readData, rowsFor, tablesWith } from '../../tests/support/data.ts';
import { OPENCC } from '../tables/layers.ts';
import { parseDictionary } from '../tables/opencc.ts';
import { CORRECTIONS, parseRows } from '../tables/rows.ts';
import { PATHS, keptAsWritten, kyotoOneToOne, need, rewritings, standards, unihan } from './jp-sources.ts';

const ROOT = join(import.meta.dirname, '..', '..');
need(PATHS.tables, PATHS.hyogai, PATHS.kakikae, PATHS.unihan, PATHS.kyoto);

const std = standards();
const uni = unihan();
const kyoto = kyotoOneToOne();
const rewritten = rewritings();
const { joyo, jinmei, print } = std;
// The Japanese table without the rows made here and without the variants laid over it.
const bare = tablesWith((path, text) => (path === CORRECTIONS ? text.split('\n').filter(l => !/^jp2jp\t\w+\toldform\t/.test(l)).join('\n') : path === 'src/data/jp-variants.tsv' ? '' : text));
const one = (c: string): string => readAs(bare, 't2jp', c).output;
// One character: Unihan z-variant or semantic variant, or the Kyoto table one to one.
const same = (a: string, b: string): boolean => uni.same(a, b) || kyoto.has(a + b);

interface Row { old: string; form: string; doubt: boolean; basis: string; level: string; cls: string }
const rows = new Map<string, Row>();
const notes: string[] = [];
const add = (r: Row): void => {
	if (!rows.has(r.old)) rows.set(r.old, r);
};

for (const [form, brackets] of std.joyoRows) {
	for (const old of brackets ?? '') {
		if (old === form) continue;
		add({ old, form, doubt: false, basis: `常用漢字表（2010）：「${form}」の旧字体（括弧内）`, level: 'standard', cls: 'joyo' });
		if (one(old) !== form) notes.push(`joyo ${old}: the Japanese route writes ${one(old)}, the table ${form}`);
	}
}
for (const [main, bracket] of Object.entries(std.jinmeiyo)) {
	if (!bracket || joyo.has(bracket)) continue;
	// The Hyogai table's print form is the form general text writes; the Jinmeiyo brackets only allow
	// the simpler form in names beside it (檜 beside 桧).
	if (print.has(bracket)) {
		notes.push(`kept ${bracket} (the Jinmeiyo table has ${main}): the Hyogai print form`);
		continue;
	}
	add({ old: bracket, form: main, doubt: false, basis: `人名用漢字表（戸籍法施行規則別表第二）：「${main}」の括弧内の異体字`, level: 'standard', cls: 'jinmei' });
}

// Everything the Japanese route changes when a character stands alone.
const candidates = new Set<string>();
for (const name of ['JPShinjitaiCharacters']) for (const [k, values] of parseDictionary(readData(`${OPENCC}${name}.txt`))) for (const w of [k, ...values]) if ([...w].length === 1) candidates.add(w);
for (const [k] of parseDictionary(readData(`${OPENCC}CJK_Compatibility_Ideographs.txt`))) if ([...k].length === 1) candidates.add(k);
const ours = new Map(rowsFor('t2jp').filter(r => r.layer === 'char' && r.action === 'map').map(r => [r.source, r]));
for (const k of ours.keys()) candidates.add(k);

const compat = (c: string): boolean => {
	const n = c.codePointAt(0)!;
	return (n >= 0xf900 && n <= 0xfaff) || (n >= 0x2f800 && n <= 0x2fa1f);
};
for (const old of [...candidates].sort((a, b) => a.codePointAt(0)! - b.codePointAt(0)!)) {
	if (rows.has(old)) continue;
	const form = one(old);
	if (form === old) continue;
	if (compat(old)) continue;
	const keep = keptAsWritten(std, uni, rewritten, old, [form]);
	if (keep) {
		notes.push(`kept ${old} (the route would write ${form}): ${keep}`);
		continue;
	}
	const unified = same(old, form);
	const row = ours.get(old);
	if (row && row.result[0] === form) add({ old, form, doubt: !unified, basis: unified ? row.basis : `${row.basis}；同じ字とする根拠がないので確認`, level: unified ? 'standard' : 'either', cls: 'other' });
	else if (!unified) add({ old, form, doubt: true, basis: `OpenCC の日本語ルートが「${form}」と書く；同じ字とする根拠がないので確認`, level: 'either', cls: 'other' });
	else if (print.has(form)) add({ old, form, doubt: false, basis: `表外漢字字体表（2000）：印刷標準字体は「${form}」`, level: 'standard', cls: 'other' });
	else if (joyo.has(form) || jinmei.has(form)) add({ old, form, doubt: false, basis: `${joyo.has(form) ? '常用漢字表（2010）' : '人名用漢字表'}は「${form}」だけを載せる（「${old}」は常用・人名用のどちらの表にもない）`, level: 'standard', cls: 'other' });
	else if (uni.jis0208.has(form) && !uni.jis0208.has(old)) add({ old, form, doubt: false, basis: `JIS X 0208 の字形は「${form}」（「${old}」は JIS X 0208 にない）`, level: 'standard', cls: 'other' });
	else add({ old, form, doubt: true, basis: `OpenCC の日本語ルートが「${form}」と書く；標準に根拠が見当たらないので確認`, level: 'either', cls: 'other' });
}

// No chains: a row's shinjitai is never itself an old form with a row.
for (const r of rows.values()) if (rows.has(r.form)) notes.push(`chain ${r.old} → ${r.form} → ${rows.get(r.form)!.form}`);
const sorted = [...rows.values()].sort((a, b) => a.old.codePointAt(0)! - b.old.codePointAt(0)!);
const lines = sorted.map(r => ['jp2jp', 'char', 'oldform', r.old, r.form, r.doubt ? 'yes' : 'no', r.basis, r.level, '', '48', ''].join('\t'));

if (process.argv.includes('--check')) {
	const have = parseRows(readFileSync(join(ROOT, CORRECTIONS), 'utf8')).filter(r => r.scheme === 'jp2jp' && r.action === 'oldform');
	const key = (r: { source: string; result: string[]; doubt: boolean; basis: string }) => [r.source, r.result.join(' '), r.doubt, r.basis].join('\t');
	const want = new Set(sorted.map(r => key({ source: r.old, result: [r.form], doubt: r.doubt, basis: r.basis })));
	const got = new Set(have.map(key));
	const missing = [...want].filter(k => !got.has(k));
	const extra = [...got].filter(k => !want.has(k));
	console.log(`jp2jp oldform: ${want.size} generated, ${got.size} in corrections.tsv; ${missing.length} missing, ${extra.length} extra`);
	for (const k of [...missing.map(k => `missing\t${k}`), ...extra.map(k => `extra\t${k}`)].slice(0, 20)) console.log(k);
	process.exit(missing.length || extra.length ? 1 : 0);
}
const count = (cls: string, doubt?: boolean) => sorted.filter(r => r.cls === cls && (doubt === undefined || r.doubt === doubt)).length;
console.error(`joyo ${count('joyo')}, jinmei ${count('jinmei')}, other ${count('other', false)} folded and ${count('other', true)} listed; notes ${notes.length}`);
for (const n of notes) console.error('  ' + n);
console.log(lines.join('\n'));
