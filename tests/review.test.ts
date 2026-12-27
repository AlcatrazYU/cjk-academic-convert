// The list to look over after a conversion (src/core/review.ts, decision 87): what is listed and what is not,
// and that it stands where the note has it once the conversion is written. Sentences invented.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Converter, edits } from '../src/core/convert.ts';
import type { Piece } from '../src/core/convert.ts';
import { isHan } from '../src/core/han.ts';
import type { OwnWord } from '../src/core/own.ts';
import { Review } from '../src/core/review.ts';
import { REVIEW, SETTLED, Tables } from '../src/core/tables.ts';
import type { Target } from '../src/core/tables.ts';
import { fromSimplified, rowsOf, toLookOver } from '../src/plugin/logic.ts';
import type { Question, Written } from '../src/plugin/logic.ts';
import { answers } from '../scripts/gate/units.ts';
import { readData } from './support/data.ts';
import { apply, segmentOf } from './support/segments.ts';

const converter = new Converter(new Tables(readData));

interface After {
	text: string;
	pieces: Piece[];
	rows: Question[];
	// Per row, the form written and the others, then how many places, and ? where it could not be settled.
	listed: string[];
}

// Convert, write, and list, as the plugin does (src/plugin/main.ts).
function after(target: Target, note: string, { own = [], parts = [note] }: { own?: OwnWord[]; parts?: string[] } = {}): After {
	converter.useOwnWords(own);
	const ranges = parts.map(p => ({ from: note.indexOf(p), to: note.indexOf(p) + p.length }));
	const { pieces } = converter.convert(target, note, segmentOf(note, ranges));
	const changes = edits(pieces);
	const moved = (at: number): number => at + changes.filter(c => c.to <= at && c.from < at).reduce((n, c) => n + c.insert.length - (c.to - c.from), 0);
	const written: Written = { pieces, moved, ranges: ranges.map(r => ({ from: moved(r.from), to: moved(r.to) })) };
	const text = apply(note, changes);
	const looked = converter.review(target, text, segmentOf(text, fromSimplified(written)));
	const list = toLookOver(looked, written, converter.settled(target));
	for (const p of list) assert.equal(text.slice(p.from, p.to), p.source, 'a piece stands where the note has it');
	const spans = list.flatMap(p => p.places.map(q => [p.from + [...p.source].slice(0, q.start).join('').length, p.from + [...p.source].slice(0, q.end).join('').length] as const)).sort((x, y) => x[0] - y[0]);
	spans.slice(1).forEach(([from], i) => assert.ok(from >= spans[i]![1], 'places do not overlap'));
	const rows = rowsOf(list);
	return { text, pieces: list, rows, listed: rows.map(r => `${r.choices.join('/')} ${r.places.length}${r.undecided ? ' ?' : ''}`) };
}

// The note after the user picked a form for the nth place of a row.
function picked({ text, pieces, rows }: After, now: string, form: string, nth = 0): string {
	const place = rows.find(r => r.choices[0] === now)!.places[nth]!;
	const piece = pieces.find(p => p.places.includes(place))!;
	return apply(text, edits(pieces, new Map([[piece, new Map([[piece.places.indexOf(place), form]])]])));
}

test('the counted lists: forms as long as their word, each once, and another form wherever one is listed', () => {
	for (const [target, path] of Object.entries(REVIEW)) {
		const seen = new Set<string>();
		for (const line of readData(path).split('\n').filter(l => l && !l.startsWith('#')).slice(1)) {
			const [kind, source, form, rate, others, by = ''] = line.split('\t') as [string, string, string, string, string, string?];
			const where = `${target}: ${line}`;
			assert.ok(kind === 'w' || kind === 'c' || kind === 'r', where);
			assert.ok(by === '' || (by === 'tw' && target === 'hk'), where);
			// A word is measured (w) or never written otherwise (r), not both.
			const one = `${kind === 'c' ? 'c' : 'w'}${source}\t${form}`;
			assert.ok(!seen.has(one), where);
			seen.add(one);
			if (kind === 'r') {
				assert.ok([...source].length > 1 && [...form].length === [...source].length && !rate && !others, where);
				continue;
			}
			const forms = [form, ...others.split(' ').filter(Boolean)];
			assert.ok(forms.every(f => [...f].length === [...source].length), where);
			assert.equal(new Set(forms).size, forms.length, where);
			assert.ok(/^\d+$/.test(rate) && Number(rate) <= 1000, where);
			if (kind === 'w' && Number(rate)) assert.ok(forms.length > 1 && Number(rate) >= 10, where);
			assert.ok([...source].some(isHan), where);
		}
	}
});

test('every word of the counted lists has a row for the form written now', () => {
	for (const [target, path] of Object.entries(REVIEW)) {
		const rows = readData(path).split('\n').map(l => l.split('\t')).filter(([kind]) => kind === 'w' || kind === 'r');
		const forms = new Map<string, Set<string>>();
		for (const [, source, form] of rows) forms.set(source!, (forms.get(source!) ?? new Set()).add(form!));
		const stale = [...forms].filter(([source, has]) => {
			return !has.has(converter.convertText(target as Target, source, 0, 's', 's').map(p => p.output).join(''));
		}).map(([source, has]) => `${target} ${source}: ${[...has].join(' ')}`);
		assert.deepEqual(stale, []);
	}
});

test('a word never written otherwise is not listed, but where another word may claim a part of it', () => {
	for (const target of ['tw', 'hk', 'gov', 'jp'] as const) {
		assert.deepEqual(after(target, '昨天发生了一件事。').listed, [], target);
		assert.ok(after(target, '可怜白发生。').listed.some(l => /[髮髪]/.test(l) && /[發発]/.test(l)), target);
	}
	assert.ok(after('tw', '小心脏东西。').listed.some(l => l.startsWith('心臟/心髒')));
	assert.ok(after('tw', '数只从山上下来。').listed.some(l => l.includes('隻')));
});

// Words the texts never have otherwise, and everyday sentences that write them wrong: they have two meanings, or come
// apart after one character. No count shows it, so each word of that kind was read (decision 131).
test('a word that is always right in official texts is listed all the same if everyday sentences may have it wrong', () => {
	const wrong: Array<[target: Target, note: string, form: string]> = [
		['tw', '你想吃拉面还是冷面？', '冷麵'], ['tw', '食堂今天有面。', '有麵'], ['gov', '来一盘面。', '盤麵'], ['jp', '小面六块，大面十五。', '大麺'],
		['tw', '他进了家长群后一直潜水。', '群後'], ['hk', '浇水后土不要压实。', '後土'], ['tw', '把奶粉冲进奶瓶。', '沖進'], ['tw', '先干后付钱。', '幹後'], ['hk', '你干果农能挣多少？', '幹果'],
		['tw', '被蚊子扎成大花脸。', '扎成'], ['tw', '他摔了一跤，手折了。', '手折'], ['tw', '我在海里畅游了半天。', '暢游'], ['hk', '蒸了两屉卷子和馒头。', '捲子'], ['tw', '合同时长须满一年。', '長須'],
		['tw', '导演余波的新片上映了。', '余波'], ['tw', '王松开了一家餐馆。', '松開'], ['tw', '我家那头猪只长膘。', '豬只'], ['hk', '他被制得服服帖帖。', '制得'], ['hk', '表里的电池没电了。', '錶裏'], ['jp', '每个周天都去教堂。', '週天'],
		['tw', '她的发生得又黑又密。', '髮生'], ['tw', '洗完发电吹风坏了。', '髮電'],
	];
	for (const [target, note, form] of wrong) assert.ok(after(target, note).rows.some(r => r.choices.some(c => c.includes(form))), `${target} ${note} ${after(target, note).listed.join(' ')}`);
	for (const note of ['他的发现很重要。', '社会发展很快。', '他说得很轻松。']) for (const target of ['tw', 'gov', 'jp'] as const) assert.deepEqual(after(target, note).listed.filter(l => !/^他的|發現|発現/.test(l)), [], `${target} ${note}`);
});

test('a word that gave way is not listed where each of its characters has another word', () => {
	for (const [note, word] of [['他挥手表示感谢。', '手表'], ['经学校准许才能外出。', '校准'], ['老人家伙食费。', '家伙'], ['晚饭团聚。', '飯團'], ['使用设备注意事项。', '備注'], ['作家具有想象力。', '傢俱'], ['白天干活。', '天幹']] as const) {
		for (const target of ['tw', 'hk', 'gov'] as const) if (word !== '傢俱' || target === 'gov') assert.ok(!after(target, note).listed.some(l => l.includes(word)), `${target} ${note} ${after(target, note).listed.join(' ')}`);
	}
});

test('a word that gave way to another across its edge is listed as it would be written', () => {
	for (const [note, row] of [['国王和王后来了。', '王後/王后 1'], ['母后来了。', '母後/母后 1'], ['歌后来了。', '歌後/歌后 1'], ['飞鸟三只能飞。', '三只/三隻 1']] as const) {
		for (const target of ['tw', 'hk', 'mo', 'kr', 'old'] as const) assert.ok(after(target, note).listed.includes(row), `${target} ${note} ${after(target, note).listed.join(' ')}`);
	}
	assert.equal(picked(after('tw', '国王和王后来了。'), '王後', '王后'), '國王和王后來了。');
});

test('what the laws of Hong Kong have too few of goes by how often it is wrong for Taiwan', () => {
	for (const [note, row] of [['布料干得快。', '幹得/乾得'], ['涂料干掉了。', '乾掉/幹掉'], ['他舍下妻儿。', '舍下/捨下'], ['张松开会去了。', '鬆開/松開'], ['余集。', '餘集/余集'], ['胡子贝。', '鬍子/胡子']] as const) {
		for (const target of ['hk', 'mo'] as const) assert.ok(after(target, note).listed.some(l => l.startsWith(row)), `${target} ${note} ${after(target, note).listed.join(' ')}`);
	}
});

test('a word is looked up whole; one the texts do not have, by its characters', () => {
	const list = new Review('kind\ttext\tform\trate\tothers\nw\t甲乙\t甲乙\t80\t甲丙\nw\t丁乙\t丁乙\t0\t\nc\t乙\t乙\t30\t丙 戊\nc\t丁\t丁\t5\t己\n');
	assert.deepEqual(list.of([...'甲乙'], [...'甲乙']), { rate: 80, others: ['甲丙'] });
	assert.equal(list.of([...'丁乙'], [...'丁乙']), null);
	assert.deepEqual(list.of([...'庚乙'], [...'庚乙']), { rate: 30, others: ['庚丙', '庚戊'] });
	assert.equal(list.of([...'丁庚'], [...'丁庚']), null);
});

test('words official texts write another way are listed, the likeliest to be wrong first; others are not', () => {
	const { rows, listed } = after('tw', '至于周末一代的器物，他托人去问。这个周末再看，关于标准，以后再说。');
	assert.ok(listed.includes('週末/周末 2'), listed.join(' '));
	for (const word of ['關於', '標準', '以後']) assert.ok(!listed.some(l => l.includes(word)), listed.join(' '));
	const rates = rows.map(r => Math.max(...r.places.map(p => (p as { rate?: number }).rate ?? 0)));
	assert.deepEqual(rates, [...rates].sort((a, b) => b - a));
});

test('one place is changed and nothing else, after characters of two units, marks and links', () => {
	const all = after('tw', '𠮷𠮷说：至于周末一代，**这个周末**再看。[[周末]]和`周末`。');
	assert.equal(all.text, '𠮷𠮷說：至於週末一代，**這個週末**再看。[[周末|週末]]和`周末`。');
	assert.ok(all.listed.includes('週末/周末 3'), all.listed.join(' '));
	assert.equal(picked(all, '週末', '周末'), '𠮷𠮷說：至於周末一代，**這個週末**再看。[[周末|週末]]和`周末`。');
	assert.equal(picked(all, '週末', '周末', 1), '𠮷𠮷說：至於週末一代，**這個周末**再看。[[周末|週末]]和`周末`。');
	assert.equal(picked(all, '週末', '周末', 2), '𠮷𠮷說：至於週末一代，**這個週末**再看。[[周末|周末]]和`周末`。');
});

test('what was not selected is not listed', () => {
	const { listed } = after('tw', '前面的周末。中间的周末。后面的周末。', { parts: ['前面的周末', '后面的周末'] });
	assert.ok(listed.includes('週末/周末 2'), listed.join(' '));
});

test('what could not be settled comes first, once, in the form written', () => {
	const all = after('tw', '这个周末，他一头乱发走进来。');
	assert.equal(all.listed[0], '亂髮/亂發 1 ?');
	assert.equal(all.rows.filter(r => r.undecided).length, 1);
	assert.ok(all.listed.includes('週末/周末 1'), all.listed.join(' '));
	assert.ok(!all.listed.slice(1).some(l => /[髮發]/.test(l)), all.listed.join(' '));
	assert.equal(picked(all, '亂髮', '亂發'), '這個週末，他一頭亂發走進來。');
});

test('a word of the user\'s own that they want to be asked about comes first, as they write it', () => {
	const own = [{ s: '周末', t: '周末', j: '周末', ask: true }];
	const all = after('tw', '他托人去问，周末一代，体制如此。', { own });
	assert.equal(all.listed[0], '周末/週末 1 ?');
	assert.equal(all.rows[0]!.places[0]!.kind, 'own');
});

test('text of another script has its author\'s characters: only what the converter knew another form of', () => {
	assert.deepEqual(after('tw', '這個週末把想法托給他，體制如此。').listed, []);
	assert.deepEqual(after('jp', '大學で學ぶ。經濟の話をする。').listed, []);
	const { text, listed } = after('s', '他記著這件事，於是走了。');
	assert.equal(text, '他记着这件事，于是走了。');
	assert.ok(listed.some(l => l.startsWith('着/著')), listed.join(' '));
	assert.deepEqual(after('s', '他记着这件事。').listed, []);
});

test('what was measured to be right in text of another script is not listed, and all the rest is (decision 127)', () => {
	assert.deepEqual(after('s', '他流著淚佔了位子，並沒有說話。').listed, ['着/著 1']);
	assert.deepEqual(after('jp', '眾人在窗外看畫。').listed, []);
	// Where it may be wrong it is listed: names, and other senses.
	for (const [target, note, row] of [['s', '盧仝嗜茶。', '同/仝 1'], ['s', '度長絜大。', '洁/絜 1'], ['s', '於先生來了。', '于/於 1'], ['s', '宮、商、角、徵、羽。', '征/徵 1'], ['hk', '他著了一驚。', '著/着 1']] as const) {
		assert.ok(after(target, note).listed.includes(row), `${note} ${after(target, note).listed.join(' ')}`);
	}
	// What the converter cannot settle is asked about as before, and Simplified text is not looked at by this list.
	assert.ok(after('s', '其聲譽最著，天下皆知。').listed.includes('着/著 1 ?'));
	assert.ok(after('tw', '他托人去问，体制如此。').listed.length);
});

test('what is written wrong is listed, where the official texts have nothing to measure it on', () => {
	for (const { targets, text, right } of answers()) for (const target of targets) {
		const now = after(target, text);
		const [out, answer] = [[...now.text], [...right]];
		assert.equal(out.length, answer.length, `${target} ${text}`);
		const wrong = out.flatMap((c, at) => (c === answer[at] ? [] : [at]));
		// An answer to what is written right by now tells nothing any more.
		assert.ok(wrong.length, `${target} ${text} is written right: ${now.text}`);
		const seen = new Set(now.pieces.flatMap(p => p.places.flatMap(q => Array.from({ length: q.end - q.start }, (_, k) => [...now.text.slice(0, p.from)].length + q.start + k))));
		for (const at of wrong) assert.ok(seen.has(at), `${target} ${text}: ${out[at]} for ${answer[at]} is not listed`);
	}
});

test('a whole word of Traditional text that is always right is not listed; the same character in a name, or in another word, is', () => {
	for (const note of ['他買了一顆蘋果。', '效率提昇了。', '兩人一見鍾情。', '酒麴放太久了。', '為什麼電線斷了？', '他沿著河走，終於到了。', '房間乾淨。']) assert.deepEqual(after('s', note).listed, [], note);
	for (const [note, row] of [['洪昇的戲。', '升/昇'], ['鍾先生來了。', '钟/锺'], ['食野之蘋。', '苹/'], ['麴先生來了。', '曲/'], ['他的近著重新檢討了。', '着/著'], ['關於先生的傳聞。', '于/於'], ['這封信由於先生代寫。', '于/於']] as const) {
		assert.ok(after('s', note).listed.some(l => l.startsWith(row)), `${note} ${after('s', note).listed.join(' ')}`);
	}
});

test('乾 is asked about only where it may be 乾 of 乾坤', () => {
	for (const note of ['衣服還沒乾。', '頭髮沒乾就睡了。', '等它乾了再說。', '等乾了再收。']) assert.ok(!after('s', note).rows.some(r => r.undecided), note);
	for (const note of ['乾為天。', '乾的卦辭。', '有乾有坤。']) assert.ok(after('s', note).rows.some(r => r.undecided), note);
});

test('the list of what is settled: characters measured, and words, once for a target', () => {
	const seen = new Set<string>();
	for (const line of readData(SETTLED).split('\n').filter(l => l && !l.startsWith('#')).slice(1)) {
		const [targets, source, written, compared, ...rest] = line.split('\t') as [string, string, string, string, ...string[]];
		for (const target of targets.split(',')) {
			assert.ok(['s', 'gov', 'tw', 'hk', 'mo', 'jp', 'old', 'kr'].includes(target), line);
			assert.ok(!seen.has(`${target} ${source} ${written}`), line);
			seen.add(`${target} ${source} ${written}`);
		}
		assert.ok([source, written].every(c => [...c].length === [...source].length && [...c].every(isHan)), line);
		const [, times, wrong] = /^(\d+), (\d+) wrong$/.exec(compared) ?? [];
		if ([...source].length > 1) {
			assert.ok(times && Number(wrong) <= 1 && converter.convertText(targets as Target, source, 0, 't', 't')[0]!.output === written, line);
			continue;
		}
		assert.ok(compared === 'one character' || (Number(times) >= 100 && Number(wrong) * 100 < Number(times)), line);
		// A character with a condition is one that may be wrong: it is to be listed.
		assert.deepEqual(rest, [], line);
	}
	assert.ok(seen.size);
});

test('the user\'s own words are not listed, nor do their forms of a character bring in others', () => {
	const weekend: OwnWord = { s: '周末', t: '周末', j: '周末' };
	assert.ok(!after('tw', '周末一代，体制如此。', { own: [weekend] }).listed.some(l => l.includes('周末')));
	const plain = after('tw', '他在家里写字，心里高兴。').listed;
	const inside = after('tw', '他在家里写字，心里高兴。', { own: [{ s: '里', t: '裏', j: '裏' }] });
	assert.equal(inside.text, '他在家裏寫字，心裏高興。');
	assert.deepEqual(inside.listed, plain.map(l => l.replaceAll('裡', '裏')));
});

test('text written before is looked over as it stands, a link too; Simplified text has no list', () => {
	converter.useOwnWords([]);
	const note = '他把想法托給古人，[[週末]]再寫。';
	const pieces = converter.review('tw', note, segmentOf(note, [{ from: 0, to: note.length }]));
	const rows = rowsOf(pieces);
	assert.deepEqual(rows.map(r => r.choices[0]), ['托給', '週末']);
	const link = pieces.find(p => p.wikilink)!;
	assert.equal(apply(note, edits(pieces, new Map([[link, new Map([[0, '周末']])]]))), '他把想法托給古人，[[週末|周末]]再寫。');
	assert.equal(apply(note, edits(pieces)), note);
	assert.deepEqual(converter.review('s', '他记着这件事。', segmentOf('他记着这件事。', [{ from: 0, to: 7 }])), []);
	assert.equal(converter.scriptOf('他把想法托給古人'), 't');
	assert.equal(converter.scriptOf('他把想法托给古人'), 's');
	assert.equal(converter.scriptOf('これは会議の話です'), 'j');
});

test('a word the converter wrote with another form in mind is listed too, last; a single character only by its measured rate (decision 99)', () => {
	const gov = after('gov', '水把颜色冲淡了，误差小于零。');
	assert.equal(gov.text, '水把顔色沖淡了，誤差小於零。');
	assert.ok(gov.listed.includes('沖淡/衝淡 1'), gov.listed.join('，'));
	assert.ok(gov.listed.includes('小於/小于 1'), gov.listed.join('，'));
	// 藤 may be 籐 for the converter; official texts show it is not worth a line.
	assert.ok(!after('tw', '藤本植物很多。').listed.some(r => r.includes('籐')));
});

test('Macao: what its gazette writes in two ways is listed, the form written first (decision 104)', () => {
	const mo = after('mo', '雇员每周一开会，了解编制。');
	assert.equal(mo.text, '僱員每周一開會，了解編制。');
	assert.ok(mo.listed.includes('每周/每週 1'), mo.listed.join('，'));
	assert.equal(picked(mo, '每周', '每週'), '僱員每週一開會，了解編制。');
});

test('a word that holds a measured one goes by its measure (decision 114)', () => {
	for (const [note, row] of [['他克制自己。', '他剋制/他克制 1'], ['你克制一下。', '你剋制/你克制 1']] as const) assert.deepEqual(after('gov', note).listed, [row]);
});
