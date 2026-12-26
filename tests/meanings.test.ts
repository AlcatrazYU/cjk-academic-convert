// What the window says of each form (src/core/meanings.ts, decision 90). Words invented or ordinary.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Converter } from '../src/core/convert.ts';
import type { Target } from '../src/core/convert.ts';
import type { Script } from '../src/core/detect.ts';
import { isHan } from '../src/core/han.ts';
import { Meanings } from '../src/core/meanings.ts';
import { MEANINGS, REVIEW, Tables, TARGETS } from '../src/core/tables.ts';
import { LANGUAGES, uiStrings } from '../src/plugin/i18n.ts';
import { labelOf } from '../src/plugin/logic.ts';
import { readData } from './support/data.ts';

const converter = new Converter(new Tables(readData));
const zh = uiStrings('zh').meaning;

// What the window shows beside each form, in a Chinese interface.
const shown = (target: Target, ...forms: string[]): string[] => {
	const meanings = converter.meaningsOf(target, forms);
	return forms.map(f => labelOf(zh, f, meanings.get(f)!));
};

test('forms that mean the same say which one is official; others show words of their own', () => {
	assert.deepEqual(shown('tw', '家具', '傢俱'), ['官方写法', '意思相同']);
	assert.deepEqual(shown('hk', '家具', '傢俱'), ['官方写法', '意思相同']);
	assert.deepEqual(shown('gov', '傢俱', '家具'), ['词典写法', '意思相同']);
	assert.deepEqual(shown('gov', '克服', '剋服'), ['通行写法', '词典写法']);
	assert.deepEqual(shown('gov', '日積月累', '日積月纍'), ['通行写法', '词典写法']);
	assert.deepEqual(shown('gov', '衝床', '沖床'), ['词典写法', '意思相同']);
	assert.deepEqual(shown('gov', '衝', '沖'), ['衝突、衝動', '沖洗、沖淡']);
	assert.deepEqual(shown('tw', '英里', '英哩'), ['官方写法', '意思相同']);
	assert.deepEqual(shown('tw', '製', '制'), ['製造、製作', '制度、限制']);
	assert.deepEqual(shown('jp', '製', '制')[0], '製菓、製靴');
	assert.deepEqual(shown('hk', '粉面', '粉麵')[1], '麵：通常作“麪”');
	assert.deepEqual(shown('tw', '佈', '布'), ['通常作“布”', '布料、桌布']);
	assert.deepEqual(shown('tw', '體製', '體制'), ['製：製造、製作', '制：制度、限制']);
});

test('Simplified text: words its readers know, and names as the official list has them', () => {
	assert.deepEqual(shown('s', '于', '於'), ['关于、对于', '姓氏']);
	assert.deepEqual(shown('s', '升', '昇'), ['上升、升高', '人名']);
	assert.deepEqual(shown('s', '同', '仝'), ['相同、共同', '人名']);
	assert.deepEqual(shown('s', '坏', '坯'), ['损坏、好坏', '毛坯、土坯']);
	assert.deepEqual(shown('s', '干', '乾'), ['晾干、树干', '乾坤、乾隆']);
	assert.deepEqual(shown('s', '苹', '𬞟'), ['苹果、苹果树', '青𬞟、白𬞟']);
	assert.deepEqual(shown('s', '岳', '嶽'), ['官方写法', '意思相同']);
	// 附件1: 麯 is the character of 酒麯, 麴 stays in surnames and names.
	assert.deepEqual(shown('gov', '麯', '麴'), ['酒麯', '姓氏']);
	assert.deepEqual(shown('gov', '喆', '哲'), ['人名', '哲學、哲理']);
	// A character of everyday Simplified words is never called rare or a name only.
	for (const c of '儿厂喂坏广愿挂杠极柜气胜腊苹虫价隶余涂朱范姜丰后几杰于') {
		const line = readData(MEANINGS).split('\n').find(l => l.startsWith(`e\ts\t${c}\t`));
		assert.ok(line && !line.includes('@'), c);
	}
});

test('a phrase means the same where the word in it that differs does', () => {
	assert.deepEqual(shown('tw', '藉此機會', '借此機會'), ['官方写法', '意思相同']);
	assert.deepEqual(shown('tw', '這套家具', '這套傢俱'), ['官方写法', '意思相同']);
	// 圍 belongs to 周圍 here: it is not 上周 with a character after it.
	assert.deepEqual(shown('tw', '上周圍', '上週圍'), ['周：周朝、周圍', '週：週末、下週']);
});

test('a form no list has, such as one the user typed, has nothing said of it', () => {
	assert.deepEqual(shown('tw', '家具', '佳句')[1], '');
	assert.deepEqual(converter.meaningsOf('tw', ['製']).get('製'), []);
});

// The words of a table.
interface Node {
	next: Map<string, Node> | null;
	row: unknown;
}
function* words({ next, row }: Node, at = ''): Generator<string> {
	if (row !== null) yield at;
	for (const [c, node] of next ?? []) yield* words(node, at + c);
}

// Every set of forms the window can list for a target: of the lists to look over, and of the tables.
function* listed(target: Target): Generator<string[]> {
	const path = REVIEW[target];
	for (const line of path ? readData(path).split('\n') : []) {
		const [kind, , form = '', rate, others = ''] = line.split('\t');
		if ((kind === 'w' || kind === 'c') && Number(rate) >= 10 && others) yield [form, ...others.split(' ')];
	}
	for (const script of ['s', 't', 'j'] as Script[]) {
		for (const table of converter.tables.column(target, script)?.tables.filter(t => t !== undefined) ?? []) {
			for (const word of words((table as unknown as { root: Node }).root)) for (const place of table.get(word)!.places) if (place.forms.length > 1) yield [...place.forms];
		}
	}
}

test('every form the window can list has something said of it, for every target', () => {
	const silent = new Set<string>();
	let forms = 0;
	for (const target of TARGETS) {
		for (const choices of listed(target)) {
			for (const [form, meanings] of converter.meaningsOf(target, choices)) {
				forms++;
				if (!meanings.length || !labelOf(zh, form, meanings)) silent.add(`${target} ${form} of ${choices.join('/')}`);
			}
		}
	}
	assert.ok(forms > 20000, `${forms} forms`);
	assert.deepEqual([...silent].slice(0, 40), []);
});

test('a word shown has the form it is shown for, as the target writes it, and is not one that is asked about', () => {
	const wrong: string[] = [];
	let count = 0;
	for (const target of TARGETS) {
		for (const choices of listed(target)) {
			for (const [form, meanings] of converter.meaningsOf(target, choices)) {
				for (const m of meanings) {
					if ('char' in m && !form.includes(m.char)) wrong.push(`${target} ${form}: ${m.char}`);
					if (m.kind === 'usual' && (m.usual === m.char || !isHan(m.usual))) wrong.push(`${target} ${form}: ${m.usual}`);
					if (m.kind !== 'words') continue;
					count++;
					if (!m.words.every(w => w.includes(m.char) && [...w].every(isHan))) wrong.push(`${target} ${form}: ${m.words.join(' ')}`);
				}
			}
		}
	}
	assert.ok(count > 1000, `${count} words`);
	assert.deepEqual(wrong.slice(0, 40), []);
});

test('the lists behind it: every line in its columns, the official form one of the forms, no form said twice', () => {
	const lines = readData(MEANINGS).split('\n').filter(l => l && !l.startsWith('#')).slice(1);
	assert.ok(lines.length > 4000);
	const seen = new Set<string>();
	for (const line of lines) {
		const [kind, targets = '', forms = '', last = '', by = ''] = line.split('\t');
		assert.ok(['w', 'c', 'e'].includes(kind!), line);
		assert.ok(by === '' || ((by === 'dictionary' || by === 'common') && last), line);
		const list = forms.split(' ');
		assert.equal(new Set(list).size, list.length, line);
		assert.ok(kind === 'e' ? list.length === 1 && last : list.length > 1 && (!last || list.includes(last)), line);
		for (const target of targets.split(',')) {
			assert.ok((TARGETS as readonly string[]).includes(target), line);
			for (const form of list) {
				const key = `${kind} ${target} ${form}`;
				assert.ok(!seen.has(key), key);
				seen.add(key);
			}
		}
	}
});

test('the user\'s own words do not change what is shown', () => {
	converter.useOwnWords([converter.ownWord('s', '制作', 'tw')]);
	assert.deepEqual(shown('tw', '製', '制'), ['製造、製作', '制度、限制']);
	converter.useOwnWords([]);
});

test('each kind of thing said has words in each interface language, and only of a longer form is the character named', () => {
	const data = ['w\ttw\t甲乙 甲丙\t甲乙', 'c\ttw\t戊 己\t', 'e\ttw\t丁\t子丑 子寅 子卯', 'e\ttw\t庚\t@surname', 'e\ttw\t辛\t@name', 'e\ttw\t壬\t@rare', 'e\ttw\t癸\t子丑'].join('\n');
	const meanings = new Meanings(data, (_, word) => word.replace('子', '丁'));
	const of = (...forms: string[]): string[] => forms.map(f => labelOf(zh, f, meanings.of('tw', forms).get(f)!));
	assert.deepEqual(of('甲乙', '甲丙'), ['官方写法', '意思相同']);
	assert.deepEqual(of('甲戊', '甲己'), ['意思相同', '意思相同']);
	assert.deepEqual(of('丁', '庚', '辛', '壬', '癸'), ['丁丑、丁寅', '姓氏', '人名', '罕用', '通常作“丁”']);
	assert.deepEqual(of('甲丁', '甲庚'), ['丁：丁丑、丁寅', '庚：姓氏']);
	assert.deepEqual(of('丁庚', '庚丁'), ['丁：丁丑、丁寅；庚：姓氏', '庚：姓氏；丁：丁丑、丁寅']);
	for (const [language, { meaning: ui }] of Object.entries(LANGUAGES)) {
		const all = [...meanings.of('tw', ['丁', '庚', '辛', '壬', '癸']).entries()].map(([f, m]) => labelOf(ui, f, m));
		assert.equal(new Set([...all, ui.official, ui.dictionary, ui.common, ui.same]).size, 9, language);
		assert.ok(all.every(Boolean), language);
	}
});
