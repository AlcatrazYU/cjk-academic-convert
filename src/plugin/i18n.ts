// The plugin's interface text in its four interface languages (English, Chinese, Japanese, Korean),
// following Obsidian's language, as onenote-ferry's src/plugin/i18n.ts does. Simplified Chinese
// quotes with “ ” (「」 is for Traditional Chinese and Japanese). Traditional Chinese interfaces get
// the Chinese text. The words shown beside a form are data, as the target writes them, whatever the language.

import type { Extra } from '../core/own.ts';
import type { Standard } from '../core/tables.ts';
import type { Command, Script, Target } from './logic.ts';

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
		common: string;
		same: string;
		before: string;
		today: string;
		surname: string;
		me: string;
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
	/** Links whose heading was converted and which were not selected: the notice above the list of their notes, and what opens it again. */
	lostLinks: (count: number) => string;
	lostAgain: string;
	lostNone: string;
	lostMenu: (count: number) => string;
	lostCommand: string;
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
	ownForms: Record<Script | Extra, string>;
	ownWordWrong: string;
	// Written so at every place, or asked about.
	ownAsk: string;
	ownAsks: { always: string; ask: string };
	// The form in the browser for what was converted wrongly.
	feedback: string;
	feedbackDesc: string;
	feedbackOpen: string;
	feedbackForm: string;
	sources: string;
	sourcesDesc: string;
	sourcesOpen: string;
}

const chars = (n: number): string => `${n} ${n === 1 ? 'character' : 'characters'}`;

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
	askIntro: n => `The plugin was not sure about ${n} ${n === 1 ? 'place' : 'places'} and used the more likely form. Read each sentence and change only what is wrong.`,
	askSummary: n => n ? `${n} ${n === 1 ? 'occurrence' : 'occurrences'} changed, written to the note when you close this window` : 'No changes',
	askMore: (n, open) => `${n} other ${n === 1 ? 'word' : 'words'} ${open ? 'that may be wrong, most likely errors first' : 'may be wrong (expand to review)'}`,
	askLeft: n => `${n} ${n === 1 ? 'place was' : 'places were'} left with the more likely form. To check later, right-click and choose “Review characters”.`,
	reasonMeanings: list => `The sentence does not show which of these is meant: ${list.map(([f, m]) => `${f} (${m})`).join(', ')}.`,
	reasonForms: 'More than one form is possible here, and the sentence does not show which is right.',
	reasonWords: 'These characters can be read as different words, and each word is written differently. Choose the one that fits the sentence.',
	reasonOwn: 'Set to “Ask each time” in the user dictionary.',
	meaning: {
		official: 'official form',
		dictionary: 'used in dictionaries',
		common: 'common form',
		same: 'same meaning',
		before: 'written so before 1946',
		today: 'written so today',
		surname: 'surname',
		me: 'surname, or “I” in literary Chinese',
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
	checkSimplified: 'There is nothing to review in the selection. Simplified Chinese can be reviewed only if the plugin converted it since you last opened Obsidian.',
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
	lostLinks: n => `${n} ${n === 1 ? 'link points' : 'links point'} to a converted heading and no longer ${n === 1 ? 'works' : 'work'}. Please correct ${n === 1 ? 'it' : 'them'} by hand. Click a note to open it.`,
	lostAgain: 'To see this list again after closing it, right-click in a note and choose “Broken links”.',
	lostNone: 'There are no broken links to converted headings.',
	lostMenu: n => `Broken links (${n})`,
	lostCommand: 'Show broken links',
	notAligned: 'The conversion was stopped and your note was not changed. This is a fault in the plugin, not something you did. Please tell us which sentence it was: at the bottom of the plugin’s settings, “Report a wrong conversion”.',
	notReady: 'Obsidian has not finished reading the note. Try again in a moment',
	failed: e => `Conversion failed (${e}). The note was not changed.`,
	loading: 'Loading conversion tables…',
	settingStandard: 'Traditional Chinese standard',
	settingStandardDesc: 'Standards for Traditional Chinese differ by region. Choose the one you need. For example, 因为 is written 因爲 in Mainland China and 因為 in Taiwan, Hong Kong and Macao.',
	settingMenu: 'Menu items',
	settingMenuDesc: 'Choose which conversions appear in the right-click menu and in the menu of the ribbon icon. The others remain available in the command palette.',
	settingMenuCount: n => `${n} selected`,
	conversions: { s: 'Simplified Chinese', t: 'Traditional Chinese', jp: 'Japanese shinjitai', old: 'Japanese kyujitai', kr: 'Korean hanja' },
	ownWords: 'User dictionary',
	ownWordsDesc: 'Add names, places, terms and other words, and set how they are written. These forms are used first when converting. When you enter one form, the others are filled in automatically, and you can change them. If the form of a word depends on the sentence, you can set it to “Ask each time”. When Japanese kyujitai or Korean hanja is selected under “Menu items”, a field for it is added here.',
	ownWordAdd: 'Add entry',
	ownForms: { s: 'Simplified', t: 'Traditional', j: 'Shinjitai', old: 'Kyujitai', kr: 'Hanja' },
	ownWordWrong: 'All forms must have the same number of Chinese characters, and the same letters, punctuation and other characters. The entry takes effect once this is corrected.',
	ownAsk: 'When converting',
	ownAsks: { always: 'Always apply', ask: 'Ask each time' },
	feedback: 'Report a wrong conversion',
	feedbackDesc: 'If you find a wrong conversion, you can report it in an online form. The button opens the form in your browser, and no account is needed. Only the plugin version and the selected standard are attached, nothing from your notes.',
	feedbackOpen: 'Open form',
	feedbackForm: 'https://tally.so/r/dbPVQA',
	sources: 'Data sources and licenses',
	sourcesDesc: 'The built-in tables use data from OpenCC, ICU, Unihan, KANJIDIC2 and other projects. The button opens the full list of sources and licenses on GitHub in your browser.',
	sourcesOpen: 'Open list',
};

const zh: UiStrings = {
	command: { s: '将所选文字转换为简体', t: '将所选文字转换为繁体', jp: '将所选文字转换为日本新字体', old: '将所选文字转换为日本旧字体', kr: '将所选文字转换为韩国汉字' },
	menu: { s: '转换为简体', t: s => `转换为繁体（${s}）`, jp: '转换为日本新字体', old: '转换为日本旧字体', kr: '转换为韩国汉字' },
	standards: { gov: '中国大陆', tw: '台湾', hk: '香港', mo: '澳门' },
	scripts: { s: '简体', t: '繁体', j: '日文' },
	targets: { s: '简体', gov: '繁体（中国大陆）', tw: '繁体（台湾）', hk: '繁体（香港）', mo: '繁体（澳门）', jp: '日本新字体', old: '日本旧字体', kr: '韩国汉字' },
	direction: (sources, target) => `${sources.join('、')} → ${target}`,
	askIntro: n => `有 ${n} 处从上下文判断不了该用哪个字，先用了可能性最大的写法。请检查一下，写错的可以换成别的写法。`,
	askSummary: n => n ? `已修改 ${n} 处，关闭窗口后写入笔记` : '还没有修改',
	askMore: (n, open) => `另外 ${n} 个词也可能有误，${open ? '越靠前越容易出错' : '点击展开'}`,
	askLeft: n => `还有 ${n} 处没有确认，先保留插件选的写法。想再核对，点右键，选择“核对用字”。`,
	reasonMeanings: list => `从上下文看不出是哪个意思：${list.map(([f, m]) => `“${f}”（${m}）`).join('；')}。`,
	reasonForms: '这里有几种写法，从上下文看不出该用哪种。',
	reasonWords: '这句话有不同的断法，断法不同，写法也不同。请按句子的意思选择。',
	reasonOwn: '用户词表中已设为“每次确认”。',
	meaning: {
		official: '官方写法',
		dictionary: '词典写法',
		common: '通行写法',
		same: '意思相同',
		before: '战前的写法',
		today: '现在的写法',
		surname: '姓氏',
		me: '姓氏，或文言的“我”',
		name: '人名',
		rare: '罕用',
		usual: char => `通常作“${char}”`,
		words: words => words.join('、'),
		of: (char, text) => `${char}：${text}`,
		and: '；',
	},
	places: (n, together) => together ? `共 ${n} 处，会一起修改；展开后可以逐处选择` : `共 ${n} 处`,
	mixed: '各处不同',
	edit: '手动输入',
	typed: '（手动输入）',
	typeHan: n => `没有修改。请输入 ${n} 个汉字，与原来的字数相同。`,
	check: n => `核对用字（${n} 个词）`,
	checkCommand: '核对用字',
	checkTitle: '核对用字',
	checkIntro: '下面的词都有不止一种写法，越靠前越容易出错。只改写错的就可以。',
	checkSummary: (rows, n) => `${rows} 个词 · ${n ? `已修改 ${n} 处，关闭窗口后写入笔记` : '还没有修改'}`,
	checkDone: '完成',
	checkWritten: n => `核对用字：已修改 ${n} 字。`,
	checkNone: '没有需要核对的用字。',
	checkSimplified: '选中的文字里没有可以核对的词。如果是简体，只能核对这次打开 Obsidian 之后用本插件转换的内容。',
	checkChanged: '窗口打开期间笔记有改动，刚才的修改没有写入。请重新打开“核对用字”。',
	checkElsewhere: '请回到刚才转换的笔记，在编辑视图中运行“核对用字”。',
	checkSelect: '这次打开 Obsidian 之后，还没有转换过这篇笔记里的文字。想核对其他文字，请先选中。',
	checkFailed: e => `无法打开“核对用字”：${e}`,
	noEditor: '请先在编辑视图中打开笔记。',
	done: (d, n) => `${d}：已转换 ${n} 字。`,
	nothingToChange: d => `${d}：无需转换。`,
	alreadyTarget: t => `所选文字已是${t}，无需转换。`,
	onlyKept: '选中的汉字都在代码、网址等不转换的内容里，没有改动。',
	noSelection: '请先选中要转换的文字。要转换整篇笔记，请先全选。',
	noHan: '所选文字中没有汉字。',
	extensionForms: (forms, count) => `转换结果含生僻字：${forms}${count > 5 ? ' 等' : ''}。部分字体可能无法显示。`,
	keptProperties: '笔记属性未转换。',
	keptUnknown: n => `有 ${n} 个字在无法识别的 Markdown 里，没有转换。`,
	keptPartialLink: n => `有 ${n} 个字在没选完整的内部链接里，没有转换。要转换的话，请选中整个链接。`,
	lostLinks: n => `有 ${n} 个链接指向转换过的标题，现在失效了，需要手动修改。点一下笔记名，就可以打开那篇笔记。`,
	lostAgain: '关掉以后，如果想再看这个列表，可以在笔记里点右键，选择“失效的链接”。',
	lostNone: '指向转换过的标题的链接，现在都没有失效。',
	lostMenu: n => `失效的链接（${n} 个）`,
	lostCommand: '查看失效的链接',
	notAligned: '转换失败，笔记没有改动。这是插件的问题，请在插件设置最下方的“反馈转换错误”里告诉我们是哪一句。',
	notReady: '笔记尚未读取完成，请稍后重试',
	failed: e => `转换失败，笔记未改动：${e}`,
	loading: '正在加载内置词表…',
	settingStandard: '繁体标准',
	settingStandardDesc: '繁体字在不同地区有不同的标准，可以根据需要选择。例如“因为”，中国大陆写作“因爲”，台湾、香港和澳门写作“因為”。',
	settingMenu: '菜单项',
	settingMenuDesc: '选择在右键菜单和左侧功能区图标的菜单中显示哪些转换。未选择的转换仍可在命令面板中使用。',
	settingMenuCount: n => `已选 ${n} 项`,
	conversions: { s: '简体', t: '繁体', jp: '日本新字体', old: '日本旧字体', kr: '韩国汉字' },
	ownWords: '用户词表',
	ownWordsDesc: '添加人名、地名、术语等词语，并设置它们的写法，转换时会优先使用。输入一种写法后，其他写法会自动补全，也可以手动修改。如果一个词的写法要看上下文，可以设为“每次确认”。在“菜单项”中选择日本旧字体或韩国汉字后，这里会增加对应的输入框。',
	ownWordAdd: '添加词条',
	ownForms: { s: '简体', t: '繁体', j: '日本新字体', old: '日本旧字体', kr: '韩国汉字' },
	ownWordWrong: '各种写法的字数、标点和字母需要一致。修改后，词条才会生效。',
	ownAsk: '转换时',
	ownAsks: { always: '直接采用', ask: '每次确认' },
	feedback: '反馈转换错误',
	feedbackDesc: '如果发现转换错误，欢迎通过在线表单反馈。点击按钮会在浏览器中打开表单，无需登录。表单只附带插件版本和所选的繁体标准，不包含笔记内容。',
	feedbackOpen: '打开表单',
	feedbackForm: 'https://tally.so/r/M15yOA',
	sources: '数据来源与许可',
	sourcesDesc: '内置词表使用了 OpenCC、ICU、Unihan、KANJIDIC2 等项目的数据。点击按钮会在浏览器中打开 GitHub 上的清单（英文），列出全部来源和许可证。',
	sourcesOpen: '打开清单',
};

const ja: UiStrings = {
	command: { s: '選択範囲を簡体字に変換', t: '選択範囲を繁体字に変換', jp: '選択範囲を新字体に変換', old: '選択範囲を旧字体に変換', kr: '選択範囲を韓国の漢字に変換' },
	menu: { s: '簡体字に変換', t: s => `繁体字に変換（${s}）`, jp: '新字体に変換', old: '旧字体に変換', kr: '韓国の漢字に変換' },
	standards: { gov: '中国大陸', tw: '台湾', hk: '香港', mo: 'マカオ' },
	scripts: { s: '簡体字', t: '繁体字', j: '日本語' },
	targets: { s: '簡体字', gov: '繁体字（中国大陸）', tw: '繁体字（台湾）', hk: '繁体字（香港）', mo: '繁体字（マカオ）', jp: '新字体', old: '旧字体', kr: '韓国の漢字' },
	direction: (sources, target) => `${sources.join('・')} → ${target}`,
	askIntro: n => `${n} か所で、どの漢字を使うか決められませんでした。可能性の高い方で変換してあります。文を読んで、違っているものだけを直してください。`,
	askSummary: n => n ? `変更：${n} か所（画面を閉じるとノートに反映されます）` : '変更なし',
	askMore: (n, open) => `このほか、誤りの可能性がある語が ${n} 語あります${open ? '（可能性の高い順）' : '（展開して確認）'}`,
	askLeft: n => `${n} か所は未確認のため、可能性の高い表記のままにしました。後で確かめるには、右クリックして「用字を確認」を選んでください。`,
	reasonMeanings: list => `前後の文からは、どちらの意味か判断できません：${list.map(([f, m]) => `「${f}」（${m}）`).join('、')}。`,
	reasonForms: '複数の表記が考えられ、前後の文からは判断できません。',
	reasonWords: '区切り方によって別の語になり、漢字も変わります。文の意味に合う方を選んでください。',
	reasonOwn: 'ユーザー辞書で「毎回確認」に設定されています。',
	meaning: {
		official: '標準的な表記',
		dictionary: '辞典の表記',
		common: '一般的な表記',
		same: '同義',
		before: '戦前の表記',
		today: '現在の表記',
		surname: '姓',
		me: '姓、または漢文の「われ」',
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
	typeHan: n => `変更していません。元と同じ ${n} 字の漢字を入力してください。`,
	check: n => `用字を確認（${n} 語）`,
	checkCommand: '用字を確認',
	checkTitle: '用字を確認',
	checkIntro: '複数の表記がある語を、誤りの可能性が高い順に示しています。誤っているものだけを修正してください。',
	checkSummary: (rows, n) => `${rows} 語（${n ? `変更：${n} か所、画面を閉じるとノートに反映されます` : '変更なし'}）`,
	checkDone: '完了',
	checkWritten: n => `用字を確認：${n} 字を変更しました。`,
	checkNone: '確認が必要な用字はありません。',
	checkSimplified: '選択した文章に、確認できる語はありません。簡体字の場合、確認できるのは、今回 Obsidian を起動してから変換した文章だけです。',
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
	lostLinks: n => `変換した見出しへのリンクが ${n} 件、切れています。手動で直してください。ノート名をクリックすると、そのノートが開きます。`,
	lostAgain: '閉じたあとでもう一度見るには、ノートで右クリックし、「リンク切れ」を選んでください。',
	lostNone: '変換した見出しへのリンクに、切れているものはありません。',
	lostMenu: n => `リンク切れ（${n} 件）`,
	lostCommand: 'リンク切れを表示',
	notAligned: '変換を中止しました。ノートは変わっていません。操作の誤りではなく、プラグインの不具合です。プラグインの設定のいちばん下にある「変換の誤りを報告」から、どの文で起きたかをお知らせください。',
	notReady: 'ノートの読み込みが完了していません。しばらくしてからもう一度お試しください',
	failed: e => `変換に失敗しました。ノートは変更されていません：${e}`,
	loading: '変換表を読み込んでいます…',
	settingStandard: '繁体字の標準',
	settingStandardDesc: '繁体字の標準は地域によって異なります。必要に応じて選択できます。たとえば「因为」は、中国大陸では「因爲」、台湾、香港、マカオでは「因為」と書きます。',
	settingMenu: 'メニューの項目',
	settingMenuDesc: '右クリックメニューと、リボンのアイコンのメニューに表示する変換を選択します。選択していない変換も、コマンドパレットから使用できます。',
	settingMenuCount: n => `${n} 件を選択中`,
	conversions: { s: '簡体字', t: '繁体字', jp: '新字体', old: '旧字体', kr: '韓国の漢字' },
	ownWords: 'ユーザー辞書',
	ownWordsDesc: '人名、地名、専門用語などを追加し、表記を設定できます。変換時には、ここで設定した表記が優先されます。一つの表記を入力すると、残りは自動で補完され、手動で変更することもできます。文によって表記が変わる語は、「毎回確認」に設定できます。「メニューの項目」で旧字体や韓国の漢字を選択すると、その入力欄が追加されます。',
	ownWordAdd: '語を追加',
	ownForms: { s: '簡体字', t: '繁体字', j: '新字体', old: '旧字体', kr: '韓国の漢字' },
	ownWordWrong: '漢字の数と、句読点や英字などの文字は、どの表記でも同じにする必要があります。修正すると、この語が変換に使われます。',
	ownAsk: '変換時',
	ownAsks: { always: '自動で適用', ask: '毎回確認' },
	feedback: '変換の誤りを報告',
	feedbackDesc: '誤った変換を見つけた場合は、オンラインフォームから報告できます。ボタンを押すとブラウザでフォームが開きます。ログインは不要です。添付されるのはプラグインのバージョンと選択中の標準だけで、ノートの内容は含まれません。',
	feedbackOpen: 'フォームを開く',
	feedbackForm: 'https://tally.so/r/YjdyVd',
	sources: 'データの出どころとライセンス',
	sourcesDesc: '変換表には、OpenCC、ICU、Unihan、KANJIDIC2 などのデータを使用しています。ボタンを押すと、すべての出どころとライセンスをまとめた GitHub の一覧（英語）がブラウザで開きます。',
	sourcesOpen: '一覧を開く',
};

const ko: UiStrings = {
	command: { s: '선택한 텍스트를 간체자로 변환', t: '선택한 텍스트를 번체자로 변환', jp: '선택한 텍스트를 일본 신자체로 변환', old: '선택한 텍스트를 일본 구자체로 변환', kr: '선택한 텍스트를 한국 한자로 변환' },
	menu: { s: '간체자로 변환', t: s => `번체자로 변환 (${s})`, jp: '일본 신자체로 변환', old: '일본 구자체로 변환', kr: '한국 한자로 변환' },
	standards: { gov: '중국 대륙', tw: '대만', hk: '홍콩', mo: '마카오' },
	scripts: { s: '간체자', t: '번체자', j: '일본어' },
	targets: { s: '간체자', gov: '번체자 (중국 대륙)', tw: '번체자 (대만)', hk: '번체자 (홍콩)', mo: '번체자 (마카오)', jp: '일본 신자체', old: '일본 구자체', kr: '한국 한자' },
	direction: (sources, target) => `${sources.join(', ')} → ${target}`,
	askIntro: n => `${n}곳은 어느 한자를 써야 할지 확실하지 않아 가능성이 높은 쪽을 썼습니다. 문장을 보고 틀린 것만 바꾸세요.`,
	askSummary: n => n ? `${n}곳 변경됨 (창을 닫으면 노트에 반영됩니다)` : '변경 없음',
	askMore: (n, open) => `그 밖에 오류일 수 있는 단어 ${n}개${open ? ' (가능성이 높은 순)' : ' (펼쳐서 확인)'}`,
	askLeft: n => `확인하지 않은 ${n}곳은 가능성이 높은 표기로 두었습니다. 나중에 확인하려면 마우스 오른쪽 버튼을 클릭하고 ‘한자 표기 확인’을 고르세요.`,
	reasonMeanings: list => `문맥만으로는 어느 뜻인지 판단할 수 없습니다: ${list.map(([f, m]) => `${f}(${m})`).join(', ')}.`,
	reasonForms: '여러 표기가 가능하지만 문맥만으로는 판단할 수 없습니다.',
	reasonWords: '어디서 끊어 읽느냐에 따라 다른 단어가 되고 한자도 달라집니다. 문장의 뜻에 맞는 쪽을 고르세요.',
	reasonOwn: '사용자 사전에서 ‘매번 확인’으로 설정한 단어입니다.',
	meaning: {
		official: '표준 표기',
		dictionary: '사전 표기',
		common: '통용 표기',
		same: '같은 뜻',
		before: '1946년 이전 표기',
		today: '현재 표기',
		surname: '성씨',
		me: '성씨, 또는 한문의 “나”',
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
	typeHan: n => `변경하지 않았습니다. 원래와 같은 수의 한자 ${n}자를 입력하세요.`,
	check: n => `한자 표기 확인 (단어 ${n}개)`,
	checkCommand: '한자 표기 확인',
	checkTitle: '한자 표기 확인',
	checkIntro: '표기가 여러 가지인 단어를 오류 가능성이 높은 순으로 표시합니다. 잘못된 것만 수정하세요.',
	checkSummary: (rows, n) => `단어 ${rows}개 · ${n ? `${n}곳 변경됨 (창을 닫으면 노트에 반영됩니다)` : '변경 없음'}`,
	checkDone: '완료',
	checkWritten: n => `한자 표기 확인: ${n}자를 변경했습니다.`,
	checkNone: '확인할 표기가 없습니다.',
	checkSimplified: '선택한 텍스트에 확인할 단어가 없습니다. 간체자는 이번에 Obsidian을 실행한 뒤 변환한 텍스트만 확인할 수 있습니다.',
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
	lostLinks: n => `변환한 제목으로 연결된 링크 ${n}개가 끊어졌습니다. 직접 고쳐 주세요. 노트 이름을 클릭하면 그 노트가 열립니다.`,
	lostAgain: '닫은 뒤에 다시 보려면 노트에서 마우스 오른쪽 버튼을 클릭하고 ‘끊어진 링크’를 선택하세요.',
	lostNone: '변환한 제목으로 연결된 링크 가운데 끊어진 것은 없습니다.',
	lostMenu: n => `끊어진 링크 (${n}개)`,
	lostCommand: '끊어진 링크 보기',
	notAligned: '변환을 중단했으며 노트는 바뀌지 않았습니다. 사용자의 잘못이 아니라 플러그인의 문제입니다. 플러그인 설정 맨 아래의 ‘변환 오류 알리기’에서 어느 문장인지 알려 주세요.',
	notReady: 'Obsidian이 노트를 아직 다 읽지 못했습니다. 잠시 후 다시 시도하세요',
	failed: e => `변환에 실패했습니다. 노트는 변경되지 않았습니다. 오류: ${e}`,
	loading: '변환 표를 불러오는 중…',
	settingStandard: '번체자 표준',
	settingStandardDesc: '번체자의 표준은 지역마다 다릅니다. 필요에 따라 선택할 수 있습니다. 예를 들어 ‘因为’는 중국 대륙에서 ‘因爲’, 대만, 홍콩, 마카오에서 ‘因為’로 씁니다.',
	settingMenu: '메뉴 항목',
	settingMenuDesc: '마우스 오른쪽 버튼 메뉴와 리본 아이콘 메뉴에 표시할 변환을 선택합니다. 선택하지 않은 변환도 명령어 팔레트에서 사용할 수 있습니다.',
	settingMenuCount: n => `${n}개 선택됨`,
	conversions: { s: '간체자', t: '번체자', jp: '일본 신자체', old: '일본 구자체', kr: '한국 한자' },
	ownWords: '사용자 사전',
	ownWordsDesc: '인명, 지명, 전문 용어 등을 추가하고 표기를 설정할 수 있습니다. 변환할 때 여기에서 설정한 표기를 우선 사용합니다. 한 가지 표기를 입력하면 나머지는 자동으로 채워지며, 직접 수정할 수도 있습니다. 문장에 따라 표기가 달라지는 단어는 ‘매번 확인’으로 설정할 수 있습니다. ‘메뉴 항목’에서 일본 구자체나 한국 한자를 선택하면 해당 입력 칸이 추가됩니다.',
	ownWordAdd: '단어 추가',
	ownForms: { s: '간체자', t: '번체자', j: '일본 신자체', old: '일본 구자체', kr: '한국 한자' },
	ownWordWrong: '모든 표기의 한자 수와 문장 부호, 영문자 등이 같아야 합니다. 수정하면 이 단어가 적용됩니다.',
	ownAsk: '변환 시',
	ownAsks: { always: '그대로 적용', ask: '매번 확인' },
	feedback: '변환 오류 알리기',
	feedbackDesc: '잘못된 변환을 발견하면 온라인 양식으로 알려 주실 수 있습니다. 버튼을 누르면 브라우저에서 양식이 열리며, 로그인은 필요 없습니다. 플러그인 버전과 선택한 표준만 첨부되며 노트 내용은 포함되지 않습니다.',
	feedbackOpen: '양식 열기',
	feedbackForm: 'https://tally.so/r/laRZVW',
	sources: '데이터 출처와 라이선스',
	sourcesDesc: '변환 표에는 OpenCC, ICU, Unihan, KANJIDIC2 등의 데이터를 사용합니다. 버튼을 누르면 모든 출처와 라이선스를 정리한 GitHub 목록(영어)이 브라우저에서 열립니다.',
	sourcesOpen: '목록 열기',
};

export function uiStrings(language: string): UiStrings {
	const code = language.toLowerCase();
	if (code.startsWith('zh')) return zh;
	if (code === 'ja' || code.startsWith('ja-')) return ja;
	if (code === 'ko' || code.startsWith('ko-')) return ko;
	return en;
}

export const LANGUAGES: Readonly<Record<string, UiStrings>> = { en, zh, ja, ko };
