// The plugin's interface text in its four interface languages (English, Chinese, Japanese, Korean),
// following Obsidian's language, as onenote-ferry's src/plugin/i18n.ts does. Simplified Chinese
// quotes with “ ” (「」 is for Traditional Chinese and Japanese). Traditional Chinese interfaces get
// the Chinese text. The meanings shown for characters are data, in Chinese, whatever the language.

import type { Script, Target } from './logic.ts';

export type Standard = 'gov' | 'tw' | 'hk';

export interface UiStrings {
	// Commands (bindable to hotkeys) and the editor menu.
	command: Record<'s' | 't' | 'jp', string>;
	menu: { s: string; t: (standard: string) => string; jp: string };

	// Names.
	standards: Record<Standard, string>;
	scripts: Record<Script, string>;
	targets: Record<Target, string>;
	direction: (sources: string[], target: string) => string;

	// The confirmation window.
	modalTitle: string;
	summary: (direction: string, changed: number) => string;
	convert: string;
	// Why a place is asked about.
	reasonMeanings: (meanings: ReadonlyArray<readonly [form: string, meaning: string]>) => string;
	reasonForms: string;
	reasonWords: string;
	reasonOwn: string;
	// A text at several places: the row for all of them, and where they are not written alike.
	places: (count: number, together: boolean) => string;
	mixed: string;
	// Typing a form of one's own instead of a choice.
	edit: string;
	typed: string;
	typeHan: (count: number) => string;

	// The list to look over after a conversion.
	check: (rows: number) => string;
	checkCommand: string;
	checkTitle: string;
	checkIntro: string;
	checkSummary: (rows: number, changed: number) => string;
	checkDone: string;
	checkNone: string;
	checkSimplified: string;
	checkChanged: string;
	checkSelect: string;
	noEditor: string;

	// Notices.
	done: (direction: string, changed: number) => string;
	nothingToChange: (direction: string) => string;
	alreadyTarget: (target: string) => string;
	onlyKept: string;
	noSelection: string;
	noHan: string;
	// Rare characters whose standard Simplified form is in an extension block (decision 59).
	extensionForms: (forms: string, count: number) => string;
	keptProperties: string;
	keptUnknown: (count: number) => string;
	keptPartialLink: (count: number) => string;
	noteChanged: string;
	notAligned: string;
	failed: (error: string) => string;
	loading: string;

	// The settings page.
	settingStandard: string;
	settingStandardDesc: string;
	// The user's own characters and words.
	ownWords: string;
	ownWordsDesc: string;
	ownWordAdd: string;
	ownForms: Record<Script, string>;
	ownWordWrong: string;
	// Written so at every place, or asked about.
	ownAsk: string;
	ownAsks: { always: string; ask: string };
}

const chars = (n: number): string => `${n} ${n === 1 ? 'character' : 'characters'}`;

const en: UiStrings = {
	command: {
		s: 'Convert selection to Simplified Chinese',
		t: 'Convert selection to Traditional Chinese',
		jp: 'Convert selection to Japanese shinjitai',
	},
	menu: { s: 'Convert to Simplified Chinese', t: s => `Convert to Traditional Chinese (${s})`, jp: 'Convert to Japanese shinjitai' },
	standards: { gov: 'Mainland China', tw: 'Taiwan', hk: 'Hong Kong' },
	scripts: { s: 'Simplified Chinese', t: 'Traditional Chinese', j: 'Japanese' },
	targets: {
		s: 'Simplified Chinese',
		gov: 'Traditional Chinese (Mainland China)',
		tw: 'Traditional Chinese (Taiwan)',
		hk: 'Traditional Chinese (Hong Kong)',
		jp: 'Japanese shinjitai',
	},
	direction: (sources, target) => `${sources.join(', ')} → ${target}`,
	modalTitle: 'Confirm characters',
	summary: (d, n) => `${d} · ${chars(n)} changed`,
	convert: 'Convert',
	reasonMeanings: list => `Which meaning is meant here cannot be told: ${list.map(([f, m]) => `${f}: ${m}`).join('; ')}.`,
	reasonForms: 'This can be written more than one way here, and which one cannot be told.',
	reasonWords: 'With the characters around it, it makes different words, written differently.',
	reasonOwn: 'You chose to be asked about this one in Your own characters and words.',
	places: (n, together) => together ? `${n} places, changed together; open to choose each` : `${n} places`,
	mixed: 'Mixed',
	edit: 'Type your own',
	typed: ' (typed)',
	typeHan: n => `Type ${n} Chinese ${n === 1 ? 'character' : 'characters'}.`,
	check: n => `Check ${n} ${n === 1 ? 'word' : 'words'}`,
	checkCommand: 'Check characters',
	checkTitle: 'Check characters',
	checkIntro: 'These can be written more than one way. The most likely mistakes come first: change what is wrong and leave the rest.',
	checkSummary: (rows, n) => `${rows} ${rows === 1 ? 'word' : 'words'} · ${n} ${n === 1 ? 'place' : 'places'} changed`,
	checkDone: 'Done',
	checkNone: 'Nothing to check here.',
	checkSimplified: 'Nothing to check in this Simplified Chinese text. Simplified Chinese can only be checked where it was converted since Obsidian opened.',
	checkChanged: 'The note has changed. Nothing was written. Open Check characters again.',
	checkSelect: 'Nothing was converted in this note since Obsidian opened. To check other text, select it first.',
	noEditor: 'Open a note in editing view first.',
	done: (d, n) => `${d}: ${chars(n)} changed.`,
	nothingToChange: d => `${d}: nothing to change.`,
	alreadyTarget: t => `The selection is already ${t}: nothing to change.`,
	onlyKept: 'The Chinese characters selected are all in code, URLs or other text that is not converted.',
	noSelection: 'Select the text to convert. To convert the whole note, select all first.',
	noHan: 'The selection contains no Chinese characters.',
	extensionForms: (forms, count) => `Some fonts cannot show ${forms}${count > 5 ? ' and other rare characters' : ''}.`,
	keptProperties: 'Properties were not converted.',
	keptUnknown: n => `${chars(n)} in unrecognized Markdown not converted.`,
	keptPartialLink: n => `${chars(n)} in partly selected internal links not converted.`,
	noteChanged: 'The note changed during confirmation. Nothing was written; select the text and convert again.',
	notAligned: 'The result does not match the original character by character. Nothing was written.',
	failed: e => `Conversion failed, nothing was written: ${e}`,
	loading: 'Loading character tables…',
	settingStandard: 'Traditional Chinese standard',
	settingStandardDesc: 'The standard that Convert to Traditional Chinese follows.',
	ownWords: 'Your own characters and words',
	ownWordsDesc: 'Names, terms and characters you want written your way. Add one and type any of its three forms; the others are filled in and can be changed. They are written as you put them; choose Ask me for a word that is sometimes written the usual way.',
	ownWordAdd: 'Add',
	ownForms: { s: 'Simplified', t: 'Traditional', j: 'Japanese' },
	ownWordWrong: 'The three forms must have the same number of characters. Not used until they do.',
	ownAsk: 'When converting',
	ownAsks: { always: 'Always', ask: 'Ask me' },
};

const zh: UiStrings = {
	command: { s: '将选中文字转为简体', t: '将选中文字转为繁体', jp: '将选中文字转为日本新字体' },
	menu: { s: '转为简体', t: s => `转为繁体（${s}）`, jp: '转为日本新字体' },
	standards: { gov: '大陆规范', tw: '台湾', hk: '香港' },
	scripts: { s: '简体', t: '繁体', j: '日文' },
	targets: { s: '简体', gov: '繁体（大陆规范）', tw: '繁体（台湾）', hk: '繁体（香港）', jp: '日本新字体' },
	direction: (sources, target) => `${sources.join('、')} → ${target}`,
	modalTitle: '确认写法',
	summary: (d, n) => `${d} · 改动 ${n} 字`,
	convert: '转换',
	reasonMeanings: list => `看不出这里是哪个意思：${list.map(([f, m]) => `「${f}」是${m}`).join('，')}。`,
	reasonForms: '这里有几种写法，看不出该写哪一个。',
	reasonWords: '和前后的字能连成不同的词，写法不同。',
	reasonOwn: '“自己的字词”里选了每次问。',
	places: (n, together) => together ? `共 ${n} 处，一起改；点开可分别选` : `共 ${n} 处`,
	mixed: '各处不同',
	edit: '自己输入',
	typed: '（自己输入）',
	typeHan: n => `请输入 ${n} 个汉字。`,
	check: n => `核对写法（${n} 个词）`,
	checkCommand: '核对写法',
	checkTitle: '核对写法',
	checkIntro: '这些词有不止一种写法，最可能写错的排在前面。不对的改一下，对的不用管。',
	checkSummary: (rows, n) => `${rows} 个词 · 改了 ${n} 处`,
	checkDone: '完成',
	checkNone: '没有要核对的写法。',
	checkSimplified: '选中的简体文字没有要核对的。简体只能核对这次打开 Obsidian 以后转换的。',
	checkChanged: '笔记已改动，没有写入。请再打开一次“核对写法”。',
	checkSelect: '这次打开 Obsidian 以后，这篇笔记里没有转换过文字。要核对别的文字，请先选中。',
	noEditor: '请先打开一篇笔记，并切换到编辑视图。',
	done: (d, n) => `${d}：改动 ${n} 字。`,
	nothingToChange: d => `${d}：无需改动。`,
	alreadyTarget: t => `选中的文字已经是${t}，无需改动。`,
	onlyKept: '选中的汉字都在代码、网址等不转换的地方。',
	noSelection: '请先选中要转换的文字；转换整篇可先全选。',
	noHan: '选中的文字里没有汉字。',
	extensionForms: (forms, count) => `${forms}${count > 5 ? ' 等' : ''}是生僻字，部分字体无法显示。`,
	keptProperties: '属性区未转换。',
	keptUnknown: n => `未识别的 Markdown 结构中有 ${n} 个字，未转换。`,
	keptPartialLink: n => `只选中一部分的双链中有 ${n} 个字，未转换。`,
	noteChanged: '确认期间笔记已改动，未写入。请重新选中后转换。',
	notAligned: '转换结果无法与原文逐字对应，未写入。',
	failed: e => `转换出错，未写入：${e}`,
	loading: '正在载入字表…',
	settingStandard: '繁体标准',
	settingStandardDesc: '“转为繁体”按这个标准写。',
	ownWords: '自己的字词',
	ownWordsDesc: '人名、术语、常用的字词，想怎么写就加在这里。三种写法填一种，另外两种会自动填好，不对就改。转换时照这里写；同一个词有时要按一般写法的，选“每次问我”。',
	ownWordAdd: '添加',
	ownForms: { s: '简体', t: '繁体', j: '日本新字体' },
	ownWordWrong: '三种写法的字数要一样，改好以后才会用。',
	ownAsk: '转换时',
	ownAsks: { always: '总是这样写', ask: '每次问我' },
};

const ja: UiStrings = {
	command: { s: '選択範囲を簡体字に変換', t: '選択範囲を繁体字に変換', jp: '選択範囲を新字体に変換' },
	menu: { s: '簡体字に変換', t: s => `繁体字に変換（${s}）`, jp: '新字体に変換' },
	standards: { gov: '中国大陸規範', tw: '台湾', hk: '香港' },
	scripts: { s: '簡体字', t: '繁体字', j: '日本語' },
	targets: { s: '簡体字', gov: '繁体字（中国大陸規範）', tw: '繁体字（台湾）', hk: '繁体字（香港）', jp: '新字体' },
	direction: (sources, target) => `${sources.join('・')} → ${target}`,
	modalTitle: '字形の確認',
	summary: (d, n) => `${d}・${n} 字を変更`,
	convert: '変換',
	reasonMeanings: list => `ここでどの意味か判断できません：${list.map(([f, m]) => `「${f}」${m}`).join('、')}。`,
	reasonForms: 'ここは複数の書き方があり、どれか判断できません。',
	reasonWords: '前後の字と別の語にもなり、書き方が変わります。',
	reasonOwn: '「自分の字と語」で毎回確認にした語です。',
	places: (n, together) => together ? `${n} か所、まとめて変更。開くと個別に選べます` : `${n} か所`,
	mixed: '個別に指定',
	edit: '自分で入力',
	typed: '（入力）',
	typeHan: n => `漢字を ${n} 字入力してください。`,
	check: n => `表記を見直す（${n} 語）`,
	checkCommand: '表記を見直す',
	checkTitle: '表記を見直す',
	checkIntro: '書き方が二つ以上ある語です。間違いの多いものから並べています。違うものだけ直してください。',
	checkSummary: (rows, n) => `${rows} 語・${n} か所を変更`,
	checkDone: '完了',
	checkNone: '見直す表記はありません。',
	checkSimplified: '選択した簡体字の文章に見直す表記はありません。簡体字は、Obsidian を開いてから変換したものだけ見直せます。',
	checkChanged: 'ノートが変更されたため、書き込みませんでした。もう一度「表記を見直す」を開いてください。',
	checkSelect: 'Obsidian を開いてから、このノートでは変換していません。ほかの文章を見直すには、先に選択してください。',
	noEditor: '先にノートを編集ビューで開いてください。',
	done: (d, n) => `${d}：${n} 字を変更しました。`,
	nothingToChange: d => `${d}：変更はありません。`,
	alreadyTarget: t => `選択範囲はすでに${t}です。変更はありません。`,
	onlyKept: '選択範囲の漢字は、コードや URL など変換しない部分にしかありません。',
	noSelection: '変換する文字を選択してください。ノート全体を変換するには、先にすべて選択してください。',
	noHan: '選択範囲に漢字がありません。',
	extensionForms: (forms, count) => `${forms}${count > 5 ? ' など' : ''}はまれな漢字で、一部のフォントでは表示できません。`,
	keptProperties: 'プロパティは変換していません。',
	keptUnknown: n => `認識できない Markdown 構造内の ${n} 字は変換していません。`,
	keptPartialLink: n => `一部だけ選択された内部リンク内の ${n} 字は変換していません。`,
	noteChanged: '確認中にノートが変更されたため、書き込んでいません。もう一度選択して変換してください。',
	notAligned: '変換結果が原文と一字ずつ対応しないため、書き込んでいません。',
	failed: e => `変換に失敗したため、書き込んでいません：${e}`,
	loading: '字表を読み込み中…',
	settingStandard: '繁体字の基準',
	settingStandardDesc: '「繁体字に変換」で使う基準。',
	ownWords: '自分の字と語',
	ownWordsDesc: '人名、用語、よく使う字や語の書き方をここに登録します。三つの字体のうち一つを入力すると残りは自動で入り、直すこともできます。変換ではここに書いたとおりに書きます。普通の書き方にすることもある語は「毎回確認」を選んでください。',
	ownWordAdd: '追加',
	ownForms: { s: '簡体字', t: '繁体字', j: '新字体' },
	ownWordWrong: '三つの書き方の字数をそろえてください。そろうまで使われません。',
	ownAsk: '変換のとき',
	ownAsks: { always: '常にこう書く', ask: '毎回確認' },
};

const ko: UiStrings = {
	command: { s: '선택한 텍스트를 간체자로 변환', t: '선택한 텍스트를 번체자로 변환', jp: '선택한 텍스트를 일본 신자체로 변환' },
	menu: { s: '간체자로 변환', t: s => `번체자로 변환 (${s})`, jp: '일본 신자체로 변환' },
	standards: { gov: '중국 대륙 규범', tw: '대만', hk: '홍콩' },
	scripts: { s: '간체자', t: '번체자', j: '일본어' },
	targets: { s: '간체자', gov: '번체자 (중국 대륙 규범)', tw: '번체자 (대만)', hk: '번체자 (홍콩)', jp: '일본 신자체' },
	direction: (sources, target) => `${sources.join(', ')} → ${target}`,
	modalTitle: '글자 확인',
	summary: (d, n) => `${d} · ${n}자 변경`,
	convert: '변환',
	reasonMeanings: list => `여기서 어느 뜻인지 판단할 수 없습니다: ${list.map(([f, m]) => `${f}: ${m}`).join(', ')}.`,
	reasonForms: '여기는 여러 가지로 쓸 수 있어 어느 것인지 판단할 수 없습니다.',
	reasonWords: '앞뒤 글자와 다른 낱말이 되기도 해 쓰는 법이 달라집니다.',
	reasonOwn: '‘내 글자와 낱말’에서 매번 묻기로 한 낱말입니다.',
	places: (n, together) => together ? `${n}곳, 함께 변경. 펼치면 따로 선택할 수 있습니다` : `${n}곳`,
	mixed: '서로 다름',
	edit: '직접 입력',
	typed: ' (입력)',
	typeHan: n => `한자 ${n}자를 입력하세요.`,
	check: n => `표기 점검(${n}개)`,
	checkCommand: '표기 점검',
	checkTitle: '표기 점검',
	checkIntro: '쓰는 법이 둘 이상인 낱말입니다. 틀리기 쉬운 것부터 나옵니다. 틀린 것만 고치세요.',
	checkSummary: (rows, n) => `낱말 ${rows}개 · ${n}곳 바꿈`,
	checkDone: '완료',
	checkNone: '점검할 표기가 없습니다.',
	checkSimplified: '선택한 간체자 글에는 점검할 표기가 없습니다. 간체자는 Obsidian을 연 뒤 변환한 글만 점검할 수 있습니다.',
	checkChanged: '노트가 바뀌어 쓰지 않았습니다. ‘표기 점검’을 다시 여세요.',
	checkSelect: 'Obsidian을 연 뒤 이 노트에서 변환한 글이 없습니다. 다른 글을 점검하려면 먼저 선택하세요.',
	noEditor: '먼저 노트를 편집 보기로 여세요.',
	done: (d, n) => `${d}: ${n}자를 변경했습니다.`,
	nothingToChange: d => `${d}: 변경할 글자가 없습니다.`,
	alreadyTarget: t => `선택한 텍스트는 이미 ${t}입니다. 변경할 글자가 없습니다.`,
	onlyKept: '선택한 한자는 모두 코드, URL 등 변환하지 않는 부분에 있습니다.',
	noSelection: '변환할 텍스트를 선택하세요. 노트 전체를 변환하려면 먼저 모두 선택하세요.',
	noHan: '선택한 텍스트에 한자가 없습니다.',
	extensionForms: (forms, count) => `${forms}${count > 5 ? ' 등' : ''}: 드문 한자로, 일부 글꼴에서는 표시되지 않습니다.`,
	keptProperties: '속성은 변환하지 않았습니다.',
	keptUnknown: n => `인식할 수 없는 Markdown 구조 안의 ${n}자는 변환하지 않았습니다.`,
	keptPartialLink: n => `일부만 선택된 내부 링크 안의 ${n}자는 변환하지 않았습니다.`,
	noteChanged: '확인하는 동안 노트가 변경되어 반영하지 않았습니다. 다시 선택해 변환하세요.',
	notAligned: '변환 결과가 원문과 한 글자씩 대응하지 않아 반영하지 않았습니다.',
	failed: e => `변환에 실패해 반영하지 않았습니다: ${e}`,
	loading: '글자표를 불러오는 중…',
	settingStandard: '번체자 기준',
	settingStandardDesc: "'번체자로 변환'에 사용할 기준입니다.",
	ownWords: '내 글자와 낱말',
	ownWordsDesc: '인명, 용어, 자주 쓰는 글자와 낱말의 쓰는 법을 여기에 추가합니다. 세 가지 중 하나를 입력하면 나머지는 자동으로 채워지며 고칠 수 있습니다. 변환할 때 여기에 적은 대로 씁니다. 보통 쓰는 법으로 쓸 때도 있는 낱말은 ‘매번 묻기’를 고르세요.',
	ownWordAdd: '추가',
	ownForms: { s: '간체자', t: '번체자', j: '일본 신자체' },
	ownWordWrong: '세 가지의 글자 수가 같아야 합니다. 같아질 때까지 사용하지 않습니다.',
	ownAsk: '변환할 때',
	ownAsks: { always: '항상 이렇게', ask: '매번 묻기' },
};

export function uiStrings(language: string): UiStrings {
	const code = language.toLowerCase();
	if (code.startsWith('zh')) return zh;
	if (code === 'ja' || code.startsWith('ja-')) return ja;
	if (code === 'ko' || code.startsWith('ko-')) return ko;
	return en;
}

export const LANGUAGES: Readonly<Record<string, UiStrings>> = { en, zh, ja, ko };
