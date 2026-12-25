// The plugin's decisions that need no Obsidian (src/plugin/logic.ts) and typing one's own form in the
// confirmation window (typedChoice in the core). Sentences invented.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Converter, edits, typedChoice, writtenText } from '../src/core/convert.ts';
import type { Piece, Target } from '../src/core/convert.ts';
import type { Place } from '../src/core/place.ts';
import { Tables } from '../src/core/tables.ts';
import { LANGUAGES, uiStrings } from '../src/plugin/i18n.ts';
import { besideOf, changedCount, choicesByPiece, contextOf, extensionForms, labelOf, meaningsOf, placeIndex, rowsOf, selectionRanges, shownForm, sourceScripts, tellsApart } from '../src/plugin/logic.ts';
import { readData, rowsFor } from './support/data.ts';

const converter = new Converter(new Tables(readData));
const plain = (text: string) => ({ ranges: [{ from: 0, to: text.length, segments: [{ kind: 'text' as const, from: 0, to: text.length }] }], unknownNames: [] });

test('selections become ordered ranges, empty ones dropped and overlaps joined', () => {
	assert.deepEqual(selectionRanges([{ from: 9, to: 4 }, { from: 2, to: 2 }, { from: 0, to: 3 }, { from: 5, to: 12 }]), [{ from: 0, to: 3 }, { from: 4, to: 12 }]);
	assert.deepEqual(selectionRanges([{ from: 0, to: 3 }, { from: 3, to: 5 }]), [{ from: 0, to: 3 }, { from: 3, to: 5 }]);
	assert.deepEqual(selectionRanges([{ from: 4, to: 4 }]), []);
});

test('what is said of a row written for two targets holds for both: official for one only is not said', () => {
	const row = (targets: Target[], choices: string[]) => meaningsOf({ places: [], choices, targets, undecided: false }, (target, forms) => converter.meaningsOf(target, forms));
	const kinds = (targets: Target[], ...choices: string[]) => [...row(targets, choices).values()].map(m => m[0]!.kind);
	assert.deepEqual(kinds(['tw'], '家具', '傢俱'), ['official', 'same']);
	assert.deepEqual(kinds(['tw', 'gov'], '家具', '傢俱'), ['same', 'same']);
	assert.deepEqual(kinds(['tw', 'hk'], '家具', '傢俱'), ['official', 'same']);
	assert.deepEqual(kinds([], '家具', '傢俱'), []);
	assert.equal(tellsApart(row(['tw'], ['家具', '傢俱'])), false);
	assert.equal(tellsApart(row(['tw'], ['製', '制'])), true);
});

test('the window shows a choice without the formatting marks it crosses', () => {
	assert.equal(shownForm('複**決'), '複決');
	assert.equal(shownForm('麵'), '麵');
});

test('a row shows the converted text around its place, on one line, cut where it goes on', () => {
	const text = '第一行的文字\n其后数年，他整理旧稿，又把乱发的通知收回去，最后交给出版社。';
	const pieces = converter.convertText('gov', text);
	const piece = pieces.find(p => p.places.some(q => !q.folded))!;
	const place = piece.places.find(q => !q.folded)!;
	const ctx = contextOf([...piece.output], place, 6);
	assert.ok(!ctx.before.includes('\n') && !ctx.after.includes('\n'));
	assert.equal([...ctx.before].length, 6);
	assert.ok(ctx.cutBefore && ctx.cutAfter);
});

test('a row shows the comma its place ends with after the marked word', () => {
	const piece = converter.convertText('tw', '他拜见汉武帝后，回到家乡。')[0]!;
	const place = piece.places.find(q => !q.folded)!;
	assert.deepEqual(place.choices.map(shownForm), ['漢武帝後', '漢武帝后']);
	const ctx = contextOf([...piece.output], place);
	assert.equal(`${ctx.before}[${shownForm(place.choices[0]!)}]${ctx.after}`, '他拜見[漢武帝後]，回到家鄉。');
});

test('the sentence around a word goes on past bold text and links, and ends with the line', () => {
	const shown = (note: string, word: string): string => {
		const from = note.indexOf(word);
		const [piece] = converter.convertText('tw', word);
		const place = { ...piece!.places[0]!, start: 0, end: [...word].length };
		const ctx = contextOf([...word], place, 5, besideOf(note, { from, to: from + word.length }));
		return `${ctx.cutBefore ? '…' : ''}${ctx.before}[${word}]${ctx.after}${ctx.cutAfter ? '…' : ''}`;
	};
	assert.equal(shown('上一行\n風吹過**亂髮**，他沒說話。\n下一行', '亂髮'), '風吹過[亂髮]，他沒說話…');
	assert.equal(shown('他見到[亂髮](https://example.com/a)的人', '亂髮'), '他見到[亂髮]的人');
	assert.equal(shown('見[[頁面|亂髮]]與==標記==之後', '亂髮'), '見[亂髮]與標記之後');
	assert.equal(shown('先看[書目](https://example.com/b)再說*亂髮*', '亂髮'), '…看書目再說[亂髮]');
	assert.equal(shown('亂髮', '亂髮'), '[亂髮]');
});

test('each place of a question keeps its own choice, and the count of changed characters follows them (decision 68)', () => {
	const text = '他一头乱发，乱发遮住了眼睛。';
	const conversion = converter.convert('gov', text, plain(text));
	const question = rowsOf(conversion.pieces).find(q => q.places[0]!.source === '乱发')!;
	assert.ok(question, '乱发 is asked');
	assert.equal(question.places.length, 2);
	const index = placeIndex(conversion.pieces);
	const firstCount = changedCount(conversion.pieces);
	const other = question.choices.find(c => c !== question.choices[0])!;
	const written = (places: readonly Place[]): string => {
		const choices = choicesByPiece(new Map(places.map(p => [p, other])), index);
		// 亂髮 and 亂發 both differ from 乱发 in every character: the count stays.
		assert.equal(changedCount(conversion.pieces, choices), firstCount);
		let out = text;
		for (const e of [...edits(conversion.pieces, choices)].reverse()) out = out.slice(0, e.from) + e.insert + out.slice(e.to);
		return out;
	};
	const [first, second] = [question.choices[0]!, other];
	assert.equal(written([]), `他一頭${first}，${first}遮住了眼睛。`);
	assert.equal(written(question.places), `他一頭${second}，${second}遮住了眼睛。`);
	assert.equal(written(question.places.slice(1)), `他一頭${first}，${second}遮住了眼睛。`);
});

test('a question leaves out the places of the same text that need no asking (decision 68)', () => {
	const place = (start: number, folded: boolean, choices: string[]): Place => ({ start, end: start + 1, source: '甲', choices, kind: 'multiple', folded, gloss: '' });
	const settled = place(0, true, ['乙', '丙']);
	const asked = [place(3, false, ['乙', '丙']), place(6, false, ['丙', '丁'])];
	const rows = (places: Place[]) => rowsOf([{ ...converter.convertText('tw', '甲')[0]!, places }]);
	const [question, ...none] = rows([settled, ...asked]);
	assert.equal(none.length, 0);
	assert.deepEqual(question!.places, asked);
	assert.deepEqual(question!.choices, ['乙', '丙', '丁']);
	assert.deepEqual(rows([settled]), []);
});

test('every text asked about has something said of each of its choices, by word or by character (decisions 59 and 90)', () => {
	const TARGETS = { s2gov: 'gov', s2tw: 'tw', s2hk: 'hk', s2jp: 'jp', t2gov: 'gov', t2s: 's', jp2t: 'tw' } as const;
	const silent: string[] = [];
	let checked = 0;
	for (const [scheme, target] of Object.entries(TARGETS)) {
		for (const r of rowsFor(scheme)) {
			if (!r.doubt) continue;
			for (const p of converter.convertText(target, r.source, 0, scheme.startsWith('s') ? 's' : scheme.startsWith('t') ? 't' : 'j')) {
				for (const q of p.places) {
					if (q.folded) continue;
					checked++;
					for (const [c, m] of converter.meaningsOf(target, q.choices)) if (!labelOf(LANGUAGES.zh!.meaning, c, m)) silent.push(`${target} ${r.source}: ${c}`);
				}
			}
		}
	}
	assert.ok(checked > 200, `${checked} rows`);
	assert.deepEqual(silent, []);
});

test('the direction names the scripts converted from', () => {
	const pieces: Piece[] = converter.convertText('gov', '我们在图书馆读书。\n私たちは図書館で本を読む。');
	assert.deepEqual(sourceScripts(pieces), ['s', 'j']);
	assert.deepEqual(sourceScripts(converter.convertText('s', '我们读书')), []);
});

test('a form typed in the window: as many Han characters as the place, marks it crosses kept', () => {
	const place = (source: string): Place => ({ start: 0, end: [...source].length, source, choices: [source], kind: 'multiple', folded: false, gloss: '' });
	assert.equal(typedChoice(place('柜台'), '櫃台'), '櫃台');
	assert.equal(typedChoice(place('柜台'), ' 櫃台 '), '櫃台');
	assert.equal(typedChoice(place('复**决'), '複決'), '複**決');
	assert.equal(typedChoice(place('柜台'), '櫃'), null);
	assert.equal(typedChoice(place('柜台'), '櫃a'), null);
	const [piece] = converter.convertText('gov', '标签名');
	assert.ok(piece);
	const typed = typedChoice(piece.places[0]!, '標貼');
	assert.ok(typed);
	assert.equal(writtenText(piece, new Map([[0, typed]])), '標貼名');
});

test('every interface language has every text', () => {
	const keys = Object.keys(LANGUAGES.en!).sort();
	for (const [code, ui] of Object.entries(LANGUAGES)) assert.deepEqual(Object.keys(ui).sort(), keys, code);
	assert.equal(uiStrings('zh-TW'), LANGUAGES.zh);
	assert.equal(uiStrings('ja'), LANGUAGES.ja);
	assert.equal(uiStrings('fr'), LANGUAGES.en);
});

test('rare characters some fonts cannot show are named after converting, not asked about (decision 59)', () => {
	const pieces = converter.convertText('s', '青蘋之末，趙孟頫和頫的字');
	assert.equal(pieces.flatMap(p => p.places).filter(q => !q.folded).length, 0);
	assert.deepEqual(extensionForms(pieces), ['𬞟', '𫖯']);
	assert.deepEqual(extensionForms(converter.convertText('s', '漢字的歷史')), []);
	for (const [language, ui] of Object.entries(LANGUAGES)) {
		assert.ok(ui.extensionForms('𬞟 𫖯', 2).includes('𬞟 𫖯'), language);
		assert.notEqual(ui.extensionForms('𬞟', 1), ui.extensionForms('𬞟', 9), language);
	}
});
