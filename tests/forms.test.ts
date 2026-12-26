// Japanese kyujitai, Korean hanja and the Traditional Chinese of Macao (src/core/forms.ts, decisions 100 and 104). Sentences are invented.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Converter } from '../src/core/convert.ts';
import type { Target } from '../src/core/convert.ts';
import { DERIVED } from '../src/core/forms.ts';
import { isHan } from '../src/core/han.ts';
import { Tables } from '../src/core/tables.ts';
import { menuOf } from '../src/plugin/logic.ts';
import { readData } from './support/data.ts';
import { Note } from './support/note.ts';

const converter = new Converter(new Tables(readData));
const to = (target: Target, text: string): string => converter.convertText(target, text).map(p => p.output).join('');
const check = (target: Target, cases: ReadonlyArray<readonly [string, string]>): void => {
	for (const [text, want] of cases) assert.equal(to(target, text), want, `${text} to ${target}`);
};
const rows = (target: 'old' | 'kr' | 'mo', kind: string): string[][] => readData(DERIVED[target]!.path).split('\n').map(line => line.split('\t')).filter(([k]) => k === kind).map(([, ...cells]) => cells);

test('Japanese text is written in the forms from before 1946, and only its kanji', () => {
	check('old', [
		['図書館の会議で経済と歴史を学ぶ。', '圖書館の會議で經濟と歷史を學ぶ。'],
		['駅前の売店で雑誌を読んでいる。', '驛前の賣店で雜誌を讀んでいる。'],
		['彼は小説の内容を説明した。', '彼は小說の內容を說明した。'],
		// The official table prints these forms; Unicode has them as compatibility characters.
		['都市の神社へ', '\ufa26市の\ufa19\ufa4cへ'],
	]);
});

test('a kanji that took the place of several is written as the one it stands for', () => {
	check('old', [
		['弁護士が弁当を食べ、花弁を拾う。', '辯護士が辨當を食べ、花瓣を拾う。'],
		['弁髪の男と弁理士に会う。', '辮髮の男と辨理士に會う。'],
		['一弁護士として安全弁を調べる。', '一辯護士として安全瓣を調べる。'],
		['画家の計画は画期的だ。', '畫家の計畫は劃期的だ。'],
		['台風が台湾に近づく。', '颱風が臺灣に近づく。'],
		['予定の予算に余りがある。余は知らぬ。', '豫定の豫算に餘りがある。余は知らぬ。'],
		['欠席の生徒が欠伸をする。', '缺席の生徒が欠伸をする。'],
	]);
});

test('the official table gives 364 kanji an older form in brackets, and each is written so, in words too', () => {
	check('old', [
		['著者は著名な学者で、餅を食べた。', '\ufa5f\ufa5bは\ufa5f名な學\ufa5bで、\u9920を食べた。'],
		['顕\ufa5fな差が見られた。', '顯\ufa5fな差が見られた。'],
		['大動脈弁の手術を受け、広島弁で話す。', '大動脈瓣の手術を受け、廣島辯で話す。'],
		['高岳親王は富岳を見たか。', '高岳親王は富嶽を見たか。'],
	]);
	// No word leaves a character that has one older form only.
	const single = new Map(rows('old', 'c').filter(([, forms]) => !forms!.includes(' ')).map(([c, form]) => [c!, form!]));
	const left = rows('old', 'w').filter(([, form]) => [...form!].some(c => single.has(c) && single.get(c) !== c));
	assert.deepEqual(left, []);
});

test('Chinese text is written in them too, by what its characters mean', () => {
	check('old', [
		['小说的内容我知道，他的头发很长。', '小說的內容我知道，他的頭髮很長。'],
		['皇后以后不再出门，屋里只有一只猫。', '皇后以後不再出門，屋裏只有一隻猫。'],
	]);
});

test('text in these forms already is left as it is, and comes back from the forms of today', () => {
	for (const text of ['圖書館の辯護士は畫家と會談し、辨當を食べ、花瓣を拾つた。', '囘想の册子に、刄の如き言葉が殘る。']) assert.equal(to('old', text), text);
	const text = '學校の敎師は歷史と經濟を硏究し、小說の內容を說明した。';
	assert.equal(to('jp', text), '学校の教師は歴史と経済を研究し、小説の内容を説明した。');
	assert.equal(to('old', to('jp', text)), text);
});

test('text is written with the hanja of Korea, whatever it was written in', () => {
	check('kr', [
		['教育与说明的内容真实可靠。', '敎育與說明的內容眞實可靠。'],
		['臺灣的教育，內容清楚，靠近綠色的山峰。', '臺灣的敎育，內容淸楚，靠近綠色的山峰。'],
		['歴史の教師が青年に説明した。', '歷史の敎師が靑年に說明した。'],
		['预算和计划都已公布。', '豫算和計劃都已公布。'],
	]);
});

test('Korean text with hanja in it is left as it is, and its hangul always', () => {
	for (const text of ['이 敎育 計劃은 靑年의 歷史 硏究를 돕는다.', '山峰과 山峯, 人蔘과 鍼術의 說明', '豫算 審議가 끝났다.', '한글만 있는 문장입니다.']) assert.equal(to('kr', text), text);
	assert.equal(to('s', '이 敎育 計劃은 內容이 眞實하다.'), '이 教育 计划은 内容이 真实하다.');
	assert.equal(to('jp', '敎育의 內容과 說明'), '教育의 内容과 説明');
});

test('the forms are characters for characters: every row writes as many as it reads, and a form is written as itself', () => {
	for (const target of ['old', 'kr'] as const) {
		const chars = rows(target, 'c');
		assert.ok(chars.length > 200, target);
		assert.equal(new Set(chars.map(([c]) => c)).size, chars.length, target);
		for (const [char, forms] of chars) assert.ok([char!, ...forms!.split(' ')].every(c => [...c].length === 1 && isHan(c)), char);
		for (const [word, form] of rows(target, 'w')) assert.equal([...form!].length, [...word!].length, word);
		// Traditional text that is a form of this target already is not written in another.
		const moved = chars.flatMap(([, forms]) => forms!.split(' ')).filter(c => { const out = to(target, `國${c}國`); return !chars.some(([, forms]) => forms!.split(' ').includes([...out][1]!)); });
		assert.deepEqual(moved, [], target);
	}
});

test('what may be wrong is shown afterwards: a kanji with several older forms, in no word that tells which', () => {
	const note = new Note('画の話をして、弁当を食べる。');
	assert.equal(note.convert('old'), false);
	assert.equal(note.text, '畫の話をして、辨當を食べる。');
	assert.deepEqual(note.list(), ['畫/劃 1']);
	// Alone, this one could be any of three: it is asked about.
	const alone = new Note('弁を論じる。');
	assert.equal(alone.convert('old'), true);
	assert.match(alone.list()[0]!, /^辨\/辯\/瓣 1 \?$/);
});

test('selected text is looked over in the writing it is in', () => {
	assert.equal(converter.targetOf('會社の餘りの仕事を說明する。', 'tw'), 'old');
	assert.equal(converter.targetOf('会社の余りの仕事を説明する。', 'tw'), 'jp');
	assert.equal(converter.targetOf('이 敎育 計劃은', 'tw'), 'kr');
	assert.equal(converter.targetOf('這個計劃說明了內容', 'hk'), 'hk');
	assert.equal(converter.targetOf('这个计划说明了内容', 'hk'), 's');
});

test('what is said of a form never calls it official here, and says nothing that is not so', () => {
	const said = (target: Target, ...forms: string[]): unknown[] => [...converter.meaningsOf(target, forms).values()];
	assert.deepEqual(said('old', '嶽', '岳'), [[{ kind: 'same' }], [{ kind: 'same' }]]);
	// 著 and 着 are told apart by the target that has both, and three forms are not called the same for two of them.
	for (const target of ['mo', 'old', 'kr'] as const) assert.deepEqual(said(target, '著', '着').map(m => (m as Array<{ kind: string }>)[0]!.kind), ['words', 'words'], target);
	assert.equal(new Set(said('kr', '向', '嚮', '曏').map(m => JSON.stringify(m))).size, 3);
	const [ben] = said('old', '辯', '辨') as Array<Array<{ kind: string; words: string[] }>>;
	assert.equal(ben![0]!.kind, 'words');
	assert.ok(ben![0]!.words.every(w => w.includes('辯')));
	// A word the reforms gave other characters: which is of today, where no words tell the two apart.
	assert.deepEqual(said('old', '障害', '障碍'), [[{ kind: 'today' }], [{ kind: 'before' }]]);
	assert.deepEqual(said('old', '註文', '注文'), [[{ kind: 'before' }], [{ kind: 'today' }]]);
	assert.deepEqual(said('old', '回る', '廻る').map(m => (m as Array<{ kind: string }>)[0]!.kind), ['words', 'words']);
});

test('the words of the user dictionary are written in these forms, and as given where the user gives the form', () => {
	const own = new Converter(new Tables(readData));
	own.useOwnWords([{ s: '钟说', t: '鍾説', j: '鍾説' }]);
	for (const target of ['old', 'kr'] as const) assert.equal(own.convertText(target, '钟说来了。').map(p => p.output).join('').slice(0, 2), '鍾說');
	// Macao is a standard the user writes Traditional text by: the word stands as given.
	own.useOwnWords([{ s: '钟说', t: '鍾説', j: '鍾説' }, { s: '秘书处', t: '祕書處', j: '秘書処' }, { s: '公布', t: '公布', j: '公布' }]);
	assert.equal(own.convertText('mo', '钟说在秘书处公布了计划。').map(p => p.output).join(''), '鍾説在祕書處公布了計劃。');
});

test('the menus show the conversions most people need, until the user says which', () => {
	const first = { s: true, t: true, jp: true, old: false, kr: false };
	for (const saved of [undefined, null, {}, 'old', { old: 'yes' }]) assert.deepEqual(menuOf(saved), first);
	assert.deepEqual(menuOf({ old: true, s: false }), { ...first, old: true, s: false });
	assert.deepEqual(menuOf({ s: false, t: false, jp: false }), { s: false, t: false, jp: false, old: false, kr: false });
});

test('kyujitai: only the forms change; a word written with other characters at the time is left, and listed', () => {
	const old = (text: string): string => converter.convertText('old', text).map(p => p.output).join('');
	const listed = (text: string): string[] => converter.convertText('old', text)[0]!.places.filter(p => p.folded).map(p => p.choices.join('/'));
	assert.equal(old('駅の付近で編集部と世論を語る。'), '驛の付近で編集部と世論を語る。');
	assert.deepEqual(listed('駅の付近で編集部と世論を語る。'), ['付近/附近', '編集/編輯', '世論/輿論']);
	assert.deepEqual(listed('強い刺激を受けた。'), ['刺激/刺戟']);
	// Not across two words, not what a figure counts, and not in text of the time.
	for (const text of ['受付近くの席。', '今回した仕事。', '國の連盟が奇跡を語る。']) assert.deepEqual(listed(text), []);
	// Chinese text keeps its own characters.
	assert.equal(old('奇迹与编辑，附近的舆论。'), '奇蹟與編輯，附近的輿論。');
	assert.equal(old('連盟會議在此召開。'), '連盟會議在此召開。');
});

test('Korean hanja: Simplified text beside hangul is written by the words and the names of Korean', () => {
	const kr = (text: string): string => converter.convertText('kr', text).map(p => p.output).join('');
	assert.equal(kr('朴正熙는 咸镜南道 사람이 아니다.'), '朴正熙는 咸鏡南道 사람이 아니다.');
	assert.equal(kr('本志의 复习 시간은 每周 三周间이다.'), '本誌의 復習 시간은 每週 三週間이다.');
	assert.equal(kr('300余 名이 参与했다.'), '300餘 名이 參與했다.');
	assert.equal(kr('两个月后，他在宁越着手准备。'), '兩個月後，他在寧越着手準備。');
});

test('Korean hanja are those of the Korean character set where it has the character in a form of its own', () => {
	check('kr', [['他们的意见有分歧。', '他們的意見有分岐。'], ['地球是椭圆形的。', '地球是楕圓形的。'], ['柿の木がある。', '枾の木がある。']]);
});

test('Macao writes the characters its gazette writes (decision 104)', () => {
	check('mo', [
		// By the character, from Simplified and from Traditional text.
		['台湾的秘书处在平台上展示灯台。', '台灣的秘書處在平台上展示燈台。'],
		['溪边湿地的污水不可饮用。', '溪邊濕地的污水不可飲用。'],
		['祕書在平臺上點檯燈。', '秘書在平台上點枱燈。'],
		// A Taiwan form that stands for two there: Hong Kong's tells which.
		['雇员的计划是画一幅画。', '僱員的計劃是畫一幅畫。'],
		['占卜的人占用了桥梁和梁先生的车位。', '占卜的人佔用了橋樑和梁先生的車位。'],
		['他隨著人群走。', '他隨着人群走。'],
		['他沿着河走，写了一部著作。', '他沿着河走，寫了一部著作。'],
		// By the word.
		['公布新的布局，并在公布栏发布。', '公佈新的佈局，並在公佈欄發佈。'],
		['裁缝买布料。', '裁縫買布料。'],
		['持有准照的商铺须注册，并附上备注。', '持有准照的商舖須註冊，並附上備註。'],
		['准备好，水平测试才准时开始。', '準備好，水平測試才準時開始。'],
		['其目的系透过比赛认识中文系的同学。', '其目的係透過比賽認識中文系的同學。'],
		['每周开会一次，一历年内不得缺席。', '每周開會一次，一曆年內不得缺席。'],
		['人员编制不变，编制报告时须列明。', '人員編制不變，編製報告時須列明。'],
	]);
	// What Traditional text has already is left: its words are the writer's.
	for (const text of ['週末在公園散步。', '公務員佔用車位。', '該署公布計畫。']) assert.equal(to('mo', text), text);
	// Every word is there once, and is written in as many characters.
	const words = rows('mo', 's');
	assert.equal(new Set(words.map(([from]) => from)).size, words.length);
	for (const [from, form] of words) assert.equal([...from!].length, [...form!].length, from);
});

test('the shapes of Korean and old books are written as each place writes them, and stay in Korean and in kyujitai (decision 117)', () => {
	const korean = '寃罪와 奴隷, 窓門과 飮料, 揷畵를 說明한다.';
	assert.equal(to('tw', korean), '冤罪와 奴隸, 窗門과 飲料, 插畫를 說明한다.');
	assert.equal(to('mo', korean), to('tw', korean));
	assert.equal(to('hk', korean), '冤罪와 奴隸, 窗門과 飲料, 插畫를 説明한다.');
	assert.equal(to('jp', korean), '冤罪와 奴隷, 窓門과 飲料, 挿画를 説明한다.');
	for (const target of ['kr', 'old'] as const) assert.equal(to(target, korean), korean);
	assert.equal(to('s', '楕円の形です。'), '椭圆の形です。');
	// Hong Kong's laws write 敎 and 勳 as well; 袴 is another word in Japanese clothes.
	assert.equal(to('hk', '敎育과 勳章'), '敎育과 勳章');
	assert.equal(to('tw', '白い袴の人。'), '白い袴の人。');
});
