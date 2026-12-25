// The plugin's interface text in its four interface languages (English, Chinese, Japanese, Korean),
// following Obsidian's language, as onenote-ferry's src/plugin/i18n.ts does. Simplified Chinese
// quotes with “ ” (「」 is for Traditional Chinese and Japanese). Traditional Chinese interfaces get
// the Chinese text. The words shown beside a form are data, as the target writes them, whatever the language.

import type { STANDARDS } from '../core/tables.ts';
import type { Command, Script, Target } from './logic.ts';

export type Standard = (typeof STANDARDS)[number];

export interface UiStrings {
	// Commands (bindable to hotkeys) and the editor menu.
	command: Record<'s' | 't' | 'jp' | 'old' | 'kr', string>;
	menu: { s: string; t: (standard: string) => string; jp: string; old: string; kr: string };

	// Names.
	standards: Record<Standard, string>;
	scripts: Record<Script, string>;
	targets: Record<Target, string>;
	direction: (sources: string[], target: string) => string;

	// The window: what could not be settled, first.
	askIntro: (places: number) => string;
	askSummary: (changed: number) => string;
	// The line the words that are wrong now and then are behind.
	askMore: (words: number, open: boolean) => string;
	// Closed with places left alone.
	askLeft: (places: number) => string;
	// Why a place is asked about.
	reasonMeanings: (meanings: ReadonlyArray<readonly [form: string, meaning: string]>) => string;
	reasonForms: string;
	reasonWords: string;
	reasonOwn: string;
	// What tells the forms apart (core/meanings.ts), each of these after a form.
	meaning: {
		official: string;
		dictionary: string;
		same: string;
		surname: string;
		name: string;
		rare: string;
		usual: (char: string) => string;
		words: (words: readonly string[]) => string;
		// Of one character of a longer form, and between two such.
		of: (char: string, text: string) => string;
		and: string;
	};
	// A text at several places: the row for all of them, and where they are not written alike.
	places: (count: number, together: boolean) => string;
	mixed: string;
	// Typing a form of one's own instead of a choice.
	edit: string;
	typed: string;
	typeHan: (count: number) => string;

	// The words that are wrong now and then, and what opens the window.
	check: (rows: number) => string;
	checkCommand: string;
	checkTitle: string;
	checkIntro: string;
	checkSummary: (rows: number, changed: number) => string;
	checkDone: string;
	checkWritten: (changed: number) => string;
	checkNone: string;
	checkSimplified: string;
	checkChanged: string;
	// The button of an older notice, and its note is not open for editing any more.
	checkElsewhere: string;
	checkSelect: string;
	checkFailed: (error: string) => string;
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
	/** Links whose heading was converted and which were not selected, and the notes they are in. */
	lostLinks: (count: number, notes: readonly string[]) => string;
	notAligned: string;
	// Obsidian had not read the whole note yet, in time.
	notReady: string;
	failed: (error: string) => string;
	loading: string;

	// The settings page.
	settingStandard: string;
	settingStandardDesc: string;
	// Which conversions the menus show: a button that says how many, and a box for each.
	settingMenu: string;
	settingMenuDesc: string;
	settingMenuCount: (n: number) => string;
	conversions: Record<Command, string>;
	// The user dictionary.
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

// The first three of some names.
const some = (names: readonly string[], comma: string): string => names.slice(0, 3).join(comma);

const en: UiStrings = {
	command: {
		s: 'Convert selection to Simplified Chinese',
		t: 'Convert selection to Traditional Chinese',
		jp: 'Convert selection to Japanese shinjitai',
		old: 'Convert selection to Japanese kyujitai',
		kr: 'Convert selection to Korean hanja',
	},
	menu: { s: 'Convert to Simplified Chinese', t: s => `Convert to Traditional Chinese (${s})`, jp: 'Convert to Japanese shinjitai', old: 'Convert to Japanese kyujitai', kr: 'Convert to Korean hanja' },
	standards: { gov: 'Mainland China', tw: 'Taiwan', hk: 'Hong Kong', mo: 'Macao' },
	scripts: { s: 'Simplified Chinese', t: 'Traditional Chinese', j: 'Japanese' },
	targets: {
		s: 'Simplified Chinese',
		gov: 'Traditional Chinese (Mainland China)',
		tw: 'Traditional Chinese (Taiwan)',
		hk: 'Traditional Chinese (Hong Kong)',
		mo: 'Traditional Chinese (Macao)',
		jp: 'Japanese shinjitai',
		old: 'Japanese kyujitai',
		kr: 'Korean hanja',
	},
	direction: (sources, target) => `${sources.join(', ')} → ${target}`,
	askIntro: n => `${n} ${n === 1 ? 'case needs' : 'cases need'} your decision. The more likely form was used for now; change it where needed.`,
	askSummary: n => n ? `${n} ${n === 1 ? 'occurrence' : 'occurrences'} changed, written to the note when you close this window` : 'No changes',
	askMore: (n, open) => `${n} other ${n === 1 ? 'word' : 'words'} ${open ? 'that may be wrong, most likely errors first' : 'may be wrong (expand to review)'}`,
	askLeft: n => `${n} ${n === 1 ? 'case was' : 'cases were'} not confirmed. The more likely form was kept.`,
	reasonMeanings: list => `The context does not determine which of these is meant: ${list.map(([f, m]) => `${f} (${m})`).join(', ')}.`,
	reasonForms: 'More than one form is possible here, and the context does not determine which is right.',
	reasonWords: 'This passage can be divided into words in more than one way, and the form depends on the division.',
	reasonOwn: 'Set to “Ask each time” in the user dictionary.',
	meaning: {
		official: 'official form',
		dictionary: 'used in dictionaries',
		same: 'same meaning',
		surname: 'surname',
		name: 'given name',
		rare: 'rare',
		usual: char => `usually written ${char}`,
		words: words => words.join(', '),
		of: (char, text) => `${char}: ${text}`,
		and: '; ',
	},
	places: (n, together) => together ? `${n} occurrences, changed together (expand to choose individually)` : `${n} occurrences`,
	mixed: 'Mixed',
	edit: 'Enter another form',
	typed: ' (entered manually)',
	typeHan: n => `Not changed. Enter exactly ${n} Chinese ${n === 1 ? 'character' : 'characters'}.`,
	check: n => `Review ${n} ${n === 1 ? 'word' : 'words'}`,
	checkCommand: 'Review characters',
	checkTitle: 'Review characters',
	checkIntro: 'These words have more than one written form, most likely errors first. Change only what is wrong.',
	checkSummary: (rows, n) => `${rows} ${rows === 1 ? 'word' : 'words'} · ${n ? `${n} ${n === 1 ? 'occurrence' : 'occurrences'} changed, written to the note when you close this window` : 'no changes'}`,
	checkDone: 'Done',
	checkWritten: n => `Review characters: ${chars(n)} changed.`,
	checkNone: 'No characters to review.',
	checkSimplified: 'Nothing to review in the selection. Simplified Chinese can be reviewed only if it was converted since you last opened Obsidian.',
	checkChanged: 'The note changed while the window was open, so your choices were not applied. Open “Review characters” again.',
	checkElsewhere: 'Go back to the note you converted, in editing view, and run “Review characters” there.',
	checkSelect: 'Nothing in this note has been converted since you last opened Obsidian. To review other text, select it first.',
	checkFailed: e => `Could not open “Review characters”: ${e}`,
	noEditor: 'Open a note in editing view first.',
	done: (d, n) => `${d}: ${chars(n)} converted.`,
	nothingToChange: d => `${d}: nothing to convert.`,
	alreadyTarget: t => `The selection is already in ${t}.`,
	onlyKept: 'Nothing was converted. All Chinese characters in the selection are in code, URLs or other content that is not converted.',
	noSelection: 'Select the text to convert. To convert the whole note, select all of it first.',
	noHan: 'The selection contains no Chinese characters.',
	extensionForms: (forms, count) => `The result contains rare characters that some fonts cannot display: ${forms}${count > 5 ? ' and others' : ''}.`,
	keptProperties: 'Properties were not converted.',
	keptUnknown: n => `${chars(n)} in unrecognized Markdown ${n === 1 ? 'was' : 'were'} not converted.`,
	keptPartialLink: n => `${chars(n)} in partially selected internal links ${n === 1 ? 'was' : 'were'} not converted. Select the whole link to convert it.`,
	lostLinks: (n, notes) => `${n} ${n === 1 ? 'link' : 'links'} to converted headings ${n === 1 ? 'was' : 'were'} not selected and no longer ${n === 1 ? 'works' : 'work'}. Update ${n === 1 ? 'it' : 'them'} by hand${notes.length ? ` in: ${some(notes, ', ')}${notes.length > 3 ? ' and other notes' : ''}` : ''}.`,
	notAligned: 'Conversion stopped because an internal check failed. The note was not changed. Please report this on GitHub.',
	notReady: 'Obsidian has not finished reading the note. Try again in a moment',
	failed: e => `Conversion failed (${e}). The note was not changed.`,
	loading: 'Loading conversion tables…',
	settingStandard: 'Traditional Chinese standard',
	settingStandardDesc: 'The character standard used when converting to Traditional Chinese.',
	settingMenu: 'Menu items',
	settingMenuDesc: 'Shown in the right-click menu and the ribbon menu. The others remain available in the command palette.',
	settingMenuCount: n => `${n} selected`,
	conversions: { s: 'Simplified Chinese', t: 'Traditional Chinese', jp: 'Japanese shinjitai', old: 'Japanese kyujitai', kr: 'Korean hanja' },
	ownWords: 'User dictionary',
	ownWordsDesc: 'Names, terms and other words that need a fixed written form. Entries take precedence over the built-in tables. Enter one form; the other two are filled in automatically and can be edited. Choose “Ask each time” if the form depends on context.',
	ownWordAdd: 'Add entry',
	ownForms: { s: 'Simplified', t: 'Traditional', j: 'Japanese' },
	ownWordWrong: 'The three forms must have the same number of Chinese characters, and any other characters must match. This entry is not in use.',
	ownAsk: 'When converting',
	ownAsks: { always: 'Always apply', ask: 'Ask each time' },
};

const zh: UiStrings = {
	command: { s: '将所选文字转换为简体', t: '将所选文字转换为繁体', jp: '将所选文字转换为日本新字体', old: '将所选文字转换为日本旧字体', kr: '将所选文字转换为韩国汉字' },
	menu: { s: '转换为简体', t: s => `转换为繁体（${s}）`, jp: '转换为日本新字体', old: '转换为日本旧字体', kr: '转换为韩国汉字' },
	standards: { gov: '中国大陆', tw: '台湾', hk: '香港', mo: '澳门' },
	scripts: { s: '简体', t: '繁体', j: '日文' },
	targets: { s: '简体', gov: '繁体（中国大陆）', tw: '繁体（台湾）', hk: '繁体（香港）', mo: '繁体（澳门）', jp: '日本新字体', old: '日本旧字体', kr: '韩国汉字' },
	direction: (sources, target) => `${sources.join('、')} → ${target}`,
	askIntro: n => `有 ${n} 处无法确定用字，已暂取可能性较大的写法，请核对。`,
	askSummary: n => n ? `已改选 ${n} 处，关闭窗口时写入笔记` : '尚无改动',
	askMore: (n, open) => `另有 ${n} 个词可能有误，${open ? '按出错可能性从高到低排列' : '可展开核对'}`,
	askLeft: n => `尚有 ${n} 处未确认，目前采用可能性较大的写法。`,
	reasonMeanings: list => `上下文不足以判断字义：${list.map(([f, m]) => `“${f}”（${m}）`).join('；')}。`,
	reasonForms: '此处有多种写法，上下文不足以判断。',
	reasonWords: '此处可与前后文字组成不同的词，写法随之不同。',
	reasonOwn: '用户词表中已设为“每次确认”。',
	meaning: {
		official: '官方写法',
		dictionary: '辞书写法',
		same: '意义相同',
		surname: '姓氏',
		name: '人名',
		rare: '罕用',
		usual: char => `通常作“${char}”`,
		words: words => words.join('、'),
		of: (char, text) => `${char}：${text}`,
		and: '；',
	},
	places: (n, together) => together ? `共 ${n} 处，统一修改；展开可逐处选择` : `共 ${n} 处`,
	mixed: '各处不同',
	edit: '手动输入',
	typed: '（手动输入）',
	typeHan: n => `请输入 ${n} 个汉字。`,
	check: n => `核对用字（${n} 个词）`,
	checkCommand: '核对用字',
	checkTitle: '核对用字',
	checkIntro: '以下词语有多种写法，按出错可能性从高到低排列。只需修改有误之处，其余不必操作。',
	checkSummary: (rows, n) => `${rows} 个词 · ${n ? `已改选 ${n} 处，关闭窗口时写入笔记` : '尚无改动'}`,
	checkDone: '完成',
	checkWritten: n => `核对用字：已修改 ${n} 字。`,
	checkNone: '没有需要核对的用字。',
	checkSimplified: '所选文字中没有可核对的用字。简体文字须是本次启动 Obsidian 后由本插件转换的，才能核对。',
	checkChanged: '窗口打开期间笔记内容有变，所做选择未写入。请重新打开“核对用字”。',
	checkElsewhere: '请回到刚才转换的笔记，在编辑视图中运行“核对用字”。',
	checkSelect: '本次启动 Obsidian 后，尚未转换过此笔记中的文字。如需核对已有的繁体或日文，请先选中。',
	checkFailed: e => `无法打开“核对用字”：${e}`,
	noEditor: '请先在编辑视图中打开笔记。',
	done: (d, n) => `${d}：已转换 ${n} 字。`,
	nothingToChange: d => `${d}：无需转换。`,
	alreadyTarget: t => `所选文字已是${t}，无需转换。`,
	onlyKept: '所选汉字均位于代码、网址等不转换的内容中，未作转换。',
	noSelection: '请先选中要转换的文字。如需转换整篇笔记，请先全选。',
	noHan: '所选文字中没有汉字。',
	extensionForms: (forms, count) => `转换结果含生僻字：${forms}${count > 5 ? ' 等' : ''}。部分字体可能无法显示。`,
	keptProperties: '笔记属性未转换。',
	keptUnknown: n => `${n} 字位于无法识别的 Markdown 结构中，未转换。`,
	keptPartialLink: n => `${n} 字位于未完整选中的内部链接中，未转换。如需转换，请选中整个链接。`,
	lostLinks: (n, notes) => `有 ${n} 个指向已转换标题的链接不在所选文字中，现已失效，需手动更新${notes.length ? `。所在笔记：${some(notes, '、')}${notes.length > 3 ? '等' : ''}` : ''}。`,
	notAligned: '转换结果与原文无法逐字对应，已中止，笔记未改动。请在 GitHub 上反馈此问题。',
	notReady: '笔记尚未读取完成，请稍后重试',
	failed: e => `转换失败，笔记未改动：${e}`,
	loading: '正在加载内置词表…',
	settingStandard: '繁体标准',
	settingStandardDesc: '转换为繁体时依据的用字标准。',
	settingMenu: '菜单项',
	settingMenuDesc: '在右键菜单和左侧功能区图标中显示。未勾选的仍可从命令面板使用。',
	settingMenuCount: n => `已选 ${n} 项`,
	conversions: { s: '简体', t: '繁体', jp: '日本新字体', old: '日本旧字体', kr: '韩国汉字' },
	ownWords: '用户词表',
	ownWordsDesc: '收录需要固定写法的人名、地名、术语等，优先于内置词表。填写任意一种写法，其余两种自动补全，也可自行修改。写法因上下文而异的词，可设为“每次确认”。',
	ownWordAdd: '添加词条',
	ownForms: { s: '简体', t: '繁体', j: '日本新字体' },
	ownWordWrong: '三种写法的字数须一致，非汉字字符也须相同。此词条尚未生效。',
	ownAsk: '转换时',
	ownAsks: { always: '直接采用', ask: '每次确认' },
};

const ja: UiStrings = {
	command: { s: '選択範囲を簡体字に変換', t: '選択範囲を繁体字に変換', jp: '選択範囲を新字体に変換', old: '選択範囲を旧字体に変換', kr: '選択範囲を韓国の漢字に変換' },
	menu: { s: '簡体字に変換', t: s => `繁体字に変換（${s}）`, jp: '新字体に変換', old: '旧字体に変換', kr: '韓国の漢字に変換' },
	standards: { gov: '中国大陸', tw: '台湾', hk: '香港', mo: 'マカオ' },
	scripts: { s: '簡体字', t: '繁体字', j: '日本語' },
	targets: { s: '簡体字', gov: '繁体字（中国大陸）', tw: '繁体字（台湾）', hk: '繁体字（香港）', mo: '繁体字（マカオ）', jp: '新字体', old: '旧字体', kr: '韓国の漢字' },
	direction: (sources, target) => `${sources.join('・')} → ${target}`,
	askIntro: n => `${n} か所の用字を確定できませんでした。可能性の高い表記で変換してありますので、ご確認ください。`,
	askSummary: n => n ? `変更：${n} か所（画面を閉じるとノートに反映されます）` : '変更なし',
	askMore: (n, open) => `このほか、誤りの可能性がある語が ${n} 語あります${open ? '（可能性の高い順）' : '（展開して確認）'}`,
	askLeft: n => `${n} か所が未確認です。可能性の高い表記のままになっています。`,
	reasonMeanings: list => `文脈から意味を確定できません：${list.map(([f, m]) => `「${f}」（${m}）`).join('、')}。`,
	reasonForms: '複数の表記が考えられ、文脈からは確定できません。',
	reasonWords: '語の区切り方によって別の語になり、表記も異なります。文脈からは確定できません。',
	reasonOwn: 'ユーザー辞書で「毎回確認」に設定されています。',
	meaning: {
		official: '標準的な表記',
		dictionary: '辞典の表記',
		same: '同義',
		surname: '姓',
		name: '人名',
		rare: 'まれ',
		usual: char => `通常は「${char}」`,
		words: words => words.join('、'),
		of: (char, text) => `${char}：${text}`,
		and: '；',
	},
	places: (n, together) => together ? `全 ${n} か所に一括で適用（展開して個別に選択）` : `${n} か所`,
	mixed: '箇所ごとに異なる',
	edit: '手動で入力',
	typed: '（手動入力）',
	typeHan: n => `漢字を ${n} 字入力してください。`,
	check: n => `用字を確認（${n} 語）`,
	checkCommand: '用字を確認',
	checkTitle: '用字を確認',
	checkIntro: '複数の表記がある語を、誤りの可能性が高い順に示しています。誤っているものだけを修正してください。',
	checkSummary: (rows, n) => `${rows} 語（${n ? `変更：${n} か所、画面を閉じるとノートに反映されます` : '変更なし'}）`,
	checkDone: '完了',
	checkWritten: n => `用字を確認：${n} 字を変更しました。`,
	checkNone: '確認が必要な用字はありません。',
	checkSimplified: '選択した簡体字のテキストに、確認できる用字はありません。簡体字で確認できるのは、今回 Obsidian を起動してから変換したテキストだけです。',
	checkChanged: '画面を開いている間にノートの内容が変わったため、選択した表記は反映されませんでした。もう一度「用字を確認」を開いてください。',
	checkElsewhere: '変換したノートに戻り、編集ビューで「用字を確認」を実行してください。',
	checkSelect: '今回 Obsidian を起動してから、このノートで変換したテキストはありません。ほかのテキストを確認するには、先に選択してください。',
	checkFailed: e => `「用字を確認」を開けませんでした：${e}`,
	noEditor: '先にノートを編集ビューで開いてください。',
	done: (d, n) => `${d}：${n} 字を変換しました。`,
	nothingToChange: d => `${d}：変換が必要な文字はありません。`,
	alreadyTarget: t => `選択範囲はすでに${t}です。`,
	onlyKept: '選択範囲の漢字は、すべてコードや URL など変換対象外の部分にあるため、変換していません。',
	noSelection: '変換するテキストを選択してください。ノート全体を変換するには、先にすべて選択してください。',
	noHan: '選択範囲に漢字がありません。',
	extensionForms: (forms, count) => `変換結果に使用頻度の低い漢字が含まれています：${forms}${count > 5 ? ' など' : ''}。フォントによっては表示できません。`,
	keptProperties: 'プロパティは変換していません。',
	keptUnknown: n => `認識できない Markdown 構文内の ${n} 字は変換していません。`,
	keptPartialLink: n => `一部だけ選択された内部リンク内の ${n} 字は変換していません。変換するには、リンク全体を選択してください。`,
	lostLinks: (n, notes) => `変換した見出しへのリンクのうち、選択範囲外の ${n} 件がリンク切れになりました。手動で更新してください。${notes.length ? `該当ノート：${some(notes, '、')}${notes.length > 3 ? ' など' : ''}` : ''}`,
	notAligned: '変換結果が原文と一字ずつ対応しないため、変換を中止しました。ノートは変更されていません。GitHub でお知らせいただけると助かります。',
	notReady: 'ノートの読み込みが完了していません。しばらくしてからもう一度お試しください',
	failed: e => `変換に失敗しました。ノートは変更されていません：${e}`,
	loading: '変換表を読み込んでいます…',
	settingStandard: '繁体字の標準',
	settingStandardDesc: '繁体字に変換するときに準拠する字体標準です。',
	settingMenu: 'メニューの項目',
	settingMenuDesc: '右クリックメニューとリボンのメニューに表示します。選択していない変換も、コマンドパレットから使えます。',
	settingMenuCount: n => `${n} 件を選択中`,
	conversions: { s: '簡体字', t: '繁体字', jp: '新字体', old: '旧字体', kr: '韓国の漢字' },
	ownWords: 'ユーザー辞書',
	ownWordsDesc: '人名、地名、専門用語など、表記を固定したい語を登録します。登録した語は、内蔵の変換表より優先されます。簡体字、繁体字、新字体のいずれかを入力すると、残りの二つは自動で補完されます。補完された表記は修正できます。文脈によって表記が変わる語は「毎回確認」に設定してください。',
	ownWordAdd: '語を追加',
	ownForms: { s: '簡体字', t: '繁体字', j: '新字体' },
	ownWordWrong: '三つの表記の文字数をそろえ、漢字以外の文字は同じにしてください。そろうまで、この語は変換に使われません。',
	ownAsk: '変換時',
	ownAsks: { always: '自動で適用', ask: '毎回確認' },
};

const ko: UiStrings = {
	command: { s: '선택한 텍스트를 간체자로 변환', t: '선택한 텍스트를 번체자로 변환', jp: '선택한 텍스트를 일본 신자체로 변환', old: '선택한 텍스트를 일본 구자체로 변환', kr: '선택한 텍스트를 한국 한자로 변환' },
	menu: { s: '간체자로 변환', t: s => `번체자로 변환 (${s})`, jp: '일본 신자체로 변환', old: '일본 구자체로 변환', kr: '한국 한자로 변환' },
	standards: { gov: '중국 대륙', tw: '대만', hk: '홍콩', mo: '마카오' },
	scripts: { s: '간체자', t: '번체자', j: '일본어' },
	targets: { s: '간체자', gov: '번체자 (중국 대륙)', tw: '번체자 (대만)', hk: '번체자 (홍콩)', mo: '번체자 (마카오)', jp: '일본 신자체', old: '일본 구자체', kr: '한국 한자' },
	direction: (sources, target) => `${sources.join(', ')} → ${target}`,
	askIntro: n => `${n}곳은 문맥만으로 확정할 수 없어 가능성이 높은 표기를 적용했습니다. 확인해 주세요.`,
	askSummary: n => n ? `${n}곳 변경됨 (창을 닫으면 노트에 반영됩니다)` : '변경 없음',
	askMore: (n, open) => `그 밖에 오류일 수 있는 단어 ${n}개${open ? ' (가능성이 높은 순)' : ' (펼쳐서 확인)'}`,
	askLeft: n => `${n}곳을 확인하지 않아 가능성이 높은 표기를 그대로 두었습니다.`,
	reasonMeanings: list => `문맥만으로는 어느 뜻인지 판단할 수 없습니다: ${list.map(([f, m]) => `${f}(${m})`).join(', ')}.`,
	reasonForms: '여러 표기가 가능하지만 문맥만으로는 판단할 수 없습니다.',
	reasonWords: '앞뒤 글자와 어떻게 결합하느냐에 따라 다른 단어가 되며 표기도 달라집니다.',
	reasonOwn: '사용자 사전에서 ‘매번 확인’으로 설정한 단어입니다.',
	meaning: {
		official: '표준 표기',
		dictionary: '사전 표기',
		same: '같은 뜻',
		surname: '성씨',
		name: '인명',
		rare: '드물게 쓰임',
		usual: char => `보통 ‘${char}’`,
		words: words => words.join(', '),
		of: (char, text) => `${char}: ${text}`,
		and: '; ',
	},
	places: (n, together) => together ? `${n}곳에 일괄 적용 (펼쳐서 개별 선택)` : `${n}곳`,
	mixed: '곳마다 다름',
	edit: '직접 입력',
	typed: ' (직접 입력)',
	typeHan: n => `한자 ${n}자를 입력하세요.`,
	check: n => `한자 표기 확인 (단어 ${n}개)`,
	checkCommand: '한자 표기 확인',
	checkTitle: '한자 표기 확인',
	checkIntro: '표기가 여러 가지인 단어를 오류 가능성이 높은 순으로 표시합니다. 잘못된 것만 수정하세요.',
	checkSummary: (rows, n) => `단어 ${rows}개 · ${n ? `${n}곳 변경됨 (창을 닫으면 노트에 반영됩니다)` : '변경 없음'}`,
	checkDone: '완료',
	checkWritten: n => `한자 표기 확인: ${n}자를 변경했습니다.`,
	checkNone: '확인할 표기가 없습니다.',
	checkSimplified: '선택한 간체자 텍스트에는 확인할 표기가 없습니다. 간체자 텍스트는 이번에 Obsidian을 실행한 뒤 변환한 것만 확인할 수 있습니다.',
	checkChanged: '창이 열려 있는 동안 노트 내용이 바뀌어 수정한 표기를 적용하지 않았습니다. ‘한자 표기 확인’을 다시 실행하세요.',
	checkElsewhere: '변환한 노트로 돌아가 편집 화면에서 ‘한자 표기 확인’을 실행하세요.',
	checkSelect: '이번에 Obsidian을 실행한 뒤 이 노트에서 변환한 텍스트가 없습니다. 다른 텍스트를 확인하려면 먼저 선택하세요.',
	checkFailed: e => `‘한자 표기 확인’을 열 수 없습니다: ${e}`,
	noEditor: '먼저 노트를 편집 화면에서 여세요.',
	done: (d, n) => `${d}: ${n}자를 변환했습니다.`,
	nothingToChange: d => `${d}: 변환할 글자가 없습니다.`,
	alreadyTarget: t => `선택한 텍스트는 이미 ${t}입니다.`,
	onlyKept: '선택한 한자가 모두 코드, URL 등 변환하지 않는 부분에 있어 바뀐 내용이 없습니다.',
	noSelection: '변환할 텍스트를 선택하세요. 노트 전체를 변환하려면 먼저 전체를 선택하세요.',
	noHan: '선택한 텍스트에 한자가 없습니다.',
	extensionForms: (forms, count) => `변환 결과에 사용 빈도가 낮은 한자가 있습니다: ${forms}${count > 5 ? ' 등' : ''}. 일부 글꼴에서 표시되지 않을 수 있습니다.`,
	keptProperties: '속성은 변환하지 않았습니다.',
	keptUnknown: n => `인식할 수 없는 Markdown 구문에 있는 ${n}자는 변환하지 않았습니다.`,
	keptPartialLink: n => `일부만 선택된 내부 링크에 있는 ${n}자는 변환하지 않았습니다. 변환하려면 링크 전체를 선택하세요.`,
	lostLinks: (n, notes) => `변환한 제목을 가리키는 링크 중 선택 영역 밖의 ${n}개가 끊어졌습니다. 직접 수정하세요.${notes.length ? ` 해당 노트: ${some(notes, ', ')}${notes.length > 3 ? ' 등' : ''}` : ''}`,
	notAligned: '변환 결과가 원문과 한 글자씩 대응하지 않아 변환을 중단했습니다. 노트는 변경되지 않았습니다. GitHub에 알려 주세요.',
	notReady: 'Obsidian이 노트를 아직 다 읽지 못했습니다. 잠시 후 다시 시도하세요',
	failed: e => `변환에 실패했습니다. 노트는 변경되지 않았습니다. 오류: ${e}`,
	loading: '변환 표를 불러오는 중…',
	settingStandard: '번체자 표준',
	settingStandardDesc: '번체자로 변환할 때 따르는 자형 표준입니다.',
	settingMenu: '메뉴 항목',
	settingMenuDesc: '마우스 오른쪽 버튼 메뉴와 리본 메뉴에 표시합니다. 선택하지 않은 변환도 명령어 팔레트에서 사용할 수 있습니다.',
	settingMenuCount: n => `${n}개 선택됨`,
	conversions: { s: '간체자', t: '번체자', jp: '일본 신자체', old: '일본 구자체', kr: '한국 한자' },
	ownWords: '사용자 사전',
	ownWordsDesc: '인명, 지명, 전문 용어 등 표기를 고정할 단어를 등록합니다. 내장 변환 표보다 우선 적용됩니다. 세 가지 자형 중 하나를 입력하면 나머지는 자동으로 채워지며 수정할 수 있습니다. 문맥에 따라 표기가 달라지는 단어는 ‘매번 확인’으로 설정하세요.',
	ownWordAdd: '단어 추가',
	ownForms: { s: '간체자', t: '번체자', j: '일본 신자체' },
	ownWordWrong: '세 자형의 글자 수를 같게 맞추고, 한자가 아닌 글자는 똑같이 입력해 주세요. 그 전까지 이 단어는 적용되지 않습니다.',
	ownAsk: '변환 시',
	ownAsks: { always: '그대로 적용', ask: '매번 확인' },
};

export function uiStrings(language: string): UiStrings {
	const code = language.toLowerCase();
	if (code.startsWith('zh')) return zh;
	if (code === 'ja' || code.startsWith('ja-')) return ja;
	if (code === 'ko' || code.startsWith('ko-')) return ko;
	return en;
}

export const LANGUAGES: Readonly<Record<string, UiStrings>> = { en, zh, ja, ko };
