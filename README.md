# CJK Academic Convert

English | [中文](#中文) | [日本語](#日本語) | [한국어](#한국어)

An Obsidian plugin that converts text between Simplified Chinese, Traditional Chinese, Japanese kanji (today's shinjitai and the older kyūjitai) and Korean hanja, following official character standards.

CJK Academic Convert is for people who write in Chinese or Japanese and quote from both. Select a phrase, a few paragraphs or a whole note and choose a target. Only Chinese characters change, including those in link text and footnotes; link targets, code, formulas and other Markdown stay as they are. Where the context leaves more than one character possible, the plugin uses the more likely one and lists the case for you to review. One undo reverts a conversion.

[![Support me on Ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/alcatrazyu)

☕ CJK Academic Convert is free and will stay free. If it saves you time in your writing, you can [buy me a coffee](https://ko-fi.com/alcatrazyu).

![The Review characters window after a conversion, with the ambiguous cases at the top](docs/assets/review-characters.png)

## Why CJK Academic Convert

- **It converts between Chinese and Japanese, not only between Simplified and Traditional.** Chinese 艺术 becomes 芸術 in Japanese and 藝術 in Traditional Chinese, and each converts back.
- **It follows a named standard for each target.** Traditional Chinese is written differently in Mainland China, Taiwan, Hong Kong and Macao. You choose which standard your text has to meet.
- **It tells you where it is unsure.** One Simplified character can stand for several Traditional ones: 发 is 發 or 髮, 后 is 後 or 后. No converter can always choose correctly from context. This one lists the cases it could not decide, with the reason and what distinguishes the forms.

| Your situation | Suggested tool |
| --- | --- |
| You quote Chinese sources in Japanese writing, or Japanese sources in Chinese writing | CJK Academic Convert |
| You submit to a journal that requires the Traditional Chinese of Mainland China, Taiwan, Hong Kong or Macao | CJK Academic Convert |
| You want regional vocabulary changed as well (软件 to 軟體) | A converter with regional phrases, such as [OpenCC Selection Converter](https://github.com/soizo/obsidian-opencc-selection-converter) |

## Quick Start

1. Install CJK Academic Convert from Settings, Community plugins, and enable it. It requires the desktop app, Obsidian 1.13 or later.
2. In the plugin's settings, choose the `Traditional Chinese standard` you need: `Mainland China` (the default), `Taiwan`, `Hong Kong` or `Macao`.
3. Select text in a note, right-click it and choose `Convert to Simplified Chinese`, `Convert to Traditional Chinese` (with your standard after it) or `Convert to Japanese shinjitai`. The same commands are in the menu of the ribbon icon ![CJK Academic Convert ribbon icon](docs/assets/ribbon-icon.svg) and in the command palette, where their names begin with `Convert selection to`. `Convert selection to Japanese kyujitai` and `Convert selection to Korean hanja` are there too. To choose which conversions the two menus show, tick them under `Menu items` in the plugin's settings. You can assign hotkeys to them in Settings, Hotkeys.
4. The converted text is written to the note at once. If some cases are ambiguous, the `Review characters` window opens with those cases at the top. Choose another form where needed and click `Done`.

The source text can be in any of these scripts, or in several at once. The plugin detects the script of each passage.

## Standards

There is no single standard for Traditional Chinese. Taiwan and Hong Kong each have an official list of character forms. In Mainland China, the Table of General Standard Chinese Characters gives the traditional and variant forms of each character in an annex. Japan has its own simplified forms. The same word is therefore written differently:

| Simplified | Mainland China | Taiwan | Hong Kong | Japan |
| --- | --- | --- | --- | --- |
| 因为 | 因爲 | 因為 | 因為 | 因為 |
| 这里 | 這裏 | 這裡 | 這裏 | 這裏 |
| 群众 | 群衆 | 群眾 | 羣眾 | 群衆 |
| 说明 | 説明 | 說明 | 説明 | 説明 |
| 线索 | 綫索 | 線索 | 線索 | 線索 |
| 艺术 | 藝術 | 藝術 | 藝術 | 芸術 |

The Japan column shows character forms only; 這裏, for example, is not an everyday word in modern Japanese.

Each target follows these documents:

| Target | Character standard | Consulted for usage |
| --- | --- | --- |
| Simplified Chinese | 《通用规范汉字表》, Table of General Standard Chinese Characters, issued by the State Council of China, 2013 (8,105 characters) | |
| Traditional Chinese (Mainland China) | Annex 1 of the same table, 《规范字与繁体字、异体字对照表》, which pairs standard characters with their traditional and variant forms | 《规范字与繁体字、异体字辨析字典》, a dictionary that explains the annex sense by sense (ed. Lin Zhongxiang, The Commercial Press, 2021) |
| Traditional Chinese (Taiwan) | 《常用國字標準字體表》, Chart of Standard Forms of Common National Characters, Ministry of Education of Taiwan, 1982 (4,808 characters) | The Ministry's dictionaries 《重編國語辭典修訂本》 and 《國語辭典簡編本》 |
| Traditional Chinese (Hong Kong) | 《常用字字形表》, List of Graphemes of Commonly-Used Chinese Characters, Education Bureau of Hong Kong, 2007 edition (4,762 characters), the reference list for schools and editors | The Chinese text of Hong Kong's laws (Hong Kong e-Legislation) |
| Traditional Chinese (Macao) | No official list of character forms that we know of: Taiwan's forms, corrected to those the Official Gazette of Macao writes (see below) | The Official Gazette (Boletim Oficial) and the government's press releases |
| Japanese shinjitai | 常用漢字表, Jōyō Kanji Table, Cabinet Notice of 2010 (2,136 characters). For characters outside it, 人名用漢字, the characters permitted for given names (Ordinance for Enforcement of the Family Register Act, Appended Table 2), and 表外漢字字体表, National Language Council, 2000 (1,022 characters) | The text of Japanese laws (e-Gov) |
| Japanese kyūjitai | The older forms given in brackets in the same Jōyō Kanji Table (364 characters). For characters outside it, the headwords of the Kangxi Dictionary (《康熙字典》) | Books printed in the older forms (Aozora Bunko) and the minutes of the Imperial Diet (National Diet Library) |
| Korean hanja | The hanja of the national standard KS X 1001 (4,888 characters). Where it has several forms of a character, the one among the 1,800 basic hanja for schools (한문 교육용 기초 한자, Ministry of Education, 2000) | The word list of libhangul; the Korean constitutions and the official gazette in their hanja versions |

Mainland China also has GB/Z 40637-2021, a list of character forms for printing ancient books. It is a guidance document, so the plugin follows Annex 1, which was issued by the State Council.

**About Macao.** As far as we know, Macao has not published a standard for character forms. The `Macao` option starts from Taiwan's forms and corrects them to what the Official Gazette usually writes: 秘書, 平台 and 櫃枱, not 祕書, 平臺 and 櫃檯; and 公佈, 註冊, 僱員, 計劃, 每周 and 准照. In gazette texts not used to make the option (240,000 characters, converted to Simplified Chinese and back), 8.8 characters per 10,000 differ from the original, against 53.6 with the `Taiwan` option. The gazette is not uniform either; where it writes a word in two ways, the plugin takes the more frequent one, and the other form is listed in `Review characters`. If your publisher requires a different form of any word, add the word to the user dictionary: it is then always written your way.

How these are applied:

- **If the target's table includes a character, the table's form is used.** Otherwise the plugin uses the form customary in that region.
- **Where Annex 1 lists only variant forms for a character**, it does not say what a Traditional text should use. The plugin's own rule is to use the form on which Taiwan and Hong Kong agree (决 becomes 決, 减 becomes 減), and to keep the standard character where they differ (群: 群 in Taiwan, 羣 in Hong Kong).
- **于 and 於 are both standard characters**, and Annex 1 does not pair them. The plugin writes the preposition as 於 (關於), as Taiwan and Hong Kong do. Some publications keep 决 and 于, so check the house style before you submit.
- **A standard for characters does not settle every word.** Whether furniture is 家具 or 傢俱 is a question of usage. Here the plugin follows the dictionaries and official texts in the table above. For Mainland China and Japan, where these do not settle a word, it also refers to official texts from Taiwan and Hong Kong. The `Review characters` window shows the other form as well.
- **Characters are converted; vocabulary is not.** Even under the Taiwan standard, 软件 becomes 軟件, not 軟體. For the same reason, the replacements Japan recommended in 1956 (同音の漢字による書きかえ, such as 聯合 to 連合) are not made, except in a few established words such as 計画.
- **Kyūjitai restores the kanji, not the kana spelling.** Kana usage stays as you wrote it. Some words are written today with a different kanji, not a different form of the same one: 編集 was 編輯 before the war. The plugin does not replace these. It lists them in `Review characters` with the earlier spelling, for you to decide. Where one form of today stands for several older ones, the word decides: 弁 is 辯 in 弁護士, 辨 in 弁当 and 瓣 in 花弁. The table's 鬭 is written 鬪, as printed texts have it. A few forms, such as those of 神 and 福, are compatibility characters in Unicode, which some apps turn back into today's forms.
- **Korean hanja changes hanja only.** Hangul is never turned into hanja. Words are written with the hanja Korean uses (预算 becomes 豫算, 教育 becomes 敎育), not translated.

Scholars and publishers do not agree on every point, and house styles differ. The plugin aims to be consistent with the documents above, not to settle those questions. If you think it has misread one of them, please [open an issue](https://github.com/AlcatrazYU/cjk-academic-convert/issues) and name the source.

## Where the Word Tables Come From

A character standard says how a character is written, but not which character a word needs. For that, the plugin uses word tables. They build on the work of others:

| Source | Used for | License |
| --- | --- | --- |
| [OpenCC](https://github.com/BYVoid/OpenCC) 1.4.2 | Words and characters of Simplified, Traditional and Japanese text, the main basis of the tables | Apache License 2.0 |
| [TerryTian-tech's OpenCC tables](https://github.com/TerryTian-tech/OpenCC-Traditional-Chinese-characters-according-to-Chinese-government-standards) for the Chinese government standard | Words and characters of the Mainland China target. Based on OpenCC; its author notes that it does not match the official table in every point, so its characters were checked one by one | Apache License 2.0 |
| [ICU](https://github.com/unicode-org/icu) 77.1 | A list of ordinary Chinese words, to find where words begin and end in a sentence | Unicode License v3 and others |
| [libhangul](https://github.com/libhangul/libhangul) | A list of Korean words in hanja: which hanja Korean writes a word with, where Taiwan writes it with others | BSD 3-Clause |
| [MJ縮退マップ](https://moji.or.jp/mojikiban/map/) (IPA, Japan), [KANJIDIC2](https://www.edrdg.org/wiki/index.php/KANJIDIC_Project) and [Unihan](https://www.unicode.org/charts/unihan.html) | Variant forms in Japanese text | CC BY-SA 2.1 JP, CC BY-SA 4.0, Unicode License v3 |

Changes made to these sources:

1. **The character tables were checked against the standards above, one character at a time.** Where a source table disagreed with the official one, the official one was followed.
2. **About 43,000 rows of corrections were added**, for about 16,000 different words and characters. A word has one row for each direction of conversion, and about a fifth of the rows only protect a word from being changed by mistake. Every row in [`corrections.tsv`](src/data/corrections.tsv) names the kind of evidence behind it, and most also give the reason (in Chinese), so that anyone can verify or challenge it.
3. **Each word is read the same way for every target.** If 复 means "again" in a word, the character for "again" is used everywhere (復 or its equivalent), never 復 for one region and 複 for another.
4. **For characters that no word settles, the plugin looks at the surrounding characters.** The patterns it uses were derived statistically from official texts and software localizations. The plugin contains only the resulting statistics. It contains no definitions or passages from these texts or dictionaries; the corrections cite them only by headword, page or a few characters of an example.

Full details and license texts are in [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).

## Accuracy

No converter of this kind is free of errors. To measure this one, Simplified text was converted to Traditional and compared with the official original, character by character. The figures are differences per 10,000 characters:

| Text | CJK Academic Convert | OpenCC 1.4.2 |
| --- | --- | --- |
| Modern Chinese: 《國語辭典簡編本》, a dictionary of Taiwan's Ministry of Education (1.62 million characters) | 12.5 | 32.4 |
| With many Classical quotations: 《重編國語辭典修訂本》, the Ministry's larger dictionary (one sixth, 1.47 million characters) | 38.5 | 56.7 |
| Laws of Hong Kong (16.2 million characters) | 30.3 | 48.3 |
| Laws of Hong Kong, not counting forms absent from the Education Bureau's list | 2.2 | 22.5 |

- **Where the Simplified text came from.** The laws of Hong Kong are also published in Simplified Chinese. The dictionaries are not, so OpenCC was used to make their Simplified text. If this plugin makes it instead, the figures are 14.9 and 50.9 for this plugin, and 36.7 and 70.9 for OpenCC.
- **Not every difference is an error.** Most of those in Hong Kong are characters that the Education Bureau's list and the laws write differently, such as 税 and 稅. The last row leaves these out.
- **Part of these texts was consulted while the tables were made**: about a third of the first text and three quarters of the Hong Kong laws. (On the remaining quarter of the laws the figure is also 30.3.) Expect more errors in other writing, and more still in Classical Chinese.
- **There are no figures for Japanese shinjitai or for the Traditional Chinese of Mainland China**, because we have no independent official text to compare with.
- **Kyūjitai and Korean hanja were measured by converting there and back.** Texts printed in the older forms (1.30 million kanji, not consulted while the tables were made) were converted to shinjitai by this plugin and back: 16.7 per 10,000 differ, most of them variant forms that the originals themselves use side by side. For 227 works that Aozora Bunko has in both forms, the edition in today's forms was converted and compared with the older one: 9.0. Korean magazines of 1896 to 1942 (4.49 million hanja, not consulted either) were converted to Simplified Chinese and back: 12.7 per 10,000 come back as another character, variant forms not counted. For Korean constitutions and gazettes (69,000 hanja, partly consulted), the figure is 21.7 with variant forms counted. Forms missing from the character set the texts were typed in are not counted.

## Reviewing the Result

`Review characters` lists the words of the converted text that have more than one written form.

- **Ambiguous cases** come first, each with its sentence, the reason and what distinguishes the forms. If there are any, the window opens by itself.
- **Other words that may be wrong** are collapsed below, most likely errors first. If a text has only these, the window stays closed and the notice after the conversion has a button that opens it.
- **Each form has a short note.** `official form` is the form used in the region's official standard or official texts, `used in dictionaries` the form of a dictionary; `same meaning` marks another way to write the same word. The other notes give common words written with that form.
- You can choose another form, enter your own, or change each occurrence separately. Your changes are written to the note when you close the window, whether or not you click `Done`. They are a separate undo step.
- To review again, run `Review characters` from the right-click menu, the ribbon icon or the command palette. With nothing selected, it covers everything converted in the note since you last opened Obsidian. To review other Traditional Chinese or Japanese text, select it first. Simplified Chinese converted in an earlier session cannot be reviewed.

The list covers known risks, not every possible error. Proofread a text before you publish it.

## User Dictionary

Names, terms and other words that need a fixed written form can be added under `User dictionary` in the plugin's settings. Enter the Simplified, Traditional or Japanese form; the other two are filled in automatically and can be edited. All three forms must have the same number of characters.

- **Your entries take precedence over the built-in tables.** Where an entry matches, it is written as you entered it and is not listed for review, unless you chose `Ask each time`.
- **For kyūjitai and Korean hanja, the Traditional form of the entry is used**, in the character forms of the target.
- **An entry does not break up other words.** With the name 于国强 in the dictionary, 作者于国强 becomes 作者于國強, while 由于国强盛, where the same three characters only happen to meet, still becomes 由於國強盛.
- **A single-character entry applies only where the character stands alone**, not inside a word. The exception is an entry that differs from the standard only in shape, such as 裏 instead of 裡 under the Taiwan standard; it applies everywhere.
- **For a word whose form depends on context, choose `Ask each time`.** Each occurrence is then listed in `Review characters`.

## What Is Left Unchanged

Link targets, embeds, footnote markers, code, formulas, tags, properties and HTML tags are never converted; the text around and between them is. If the visible text of an internal link changes, the plugin adds an alias so that the link still opens the same note. If a heading is converted, the links to it in the selected text are updated too. If part of the selection was not converted, the notice says so.

## Privacy

Everything runs on your computer. The plugin makes no network requests and collects no data. It changes only the text you convert or review. Your settings and user dictionary are stored in your vault, in the plugin's `data.json` file.

## Known Limits

- Kyūjitai conversion does not change kana usage, and Korean hanja conversion does not turn hangul into hanja.
- Hanja in Korean text are converted like other Chinese characters if they are in the selection. Leave out those you want to keep.
- Some differences between regions lie in the font, not in the character. For these, use a font made for the region.
- A short Japanese phrase without kana may be mistaken for Chinese, and vice versa.
- When a heading is converted, links to it outside the selected text or in other notes (`[[Note#历史]]`) are not changed and stop working. The notice says how many there are and in which notes. Update them by hand.
- Personal names are recognized only if they are well known. Add others to the `User dictionary`.
- Desktop app only; phones and tablets are not supported.

Less common cases are described in [docs/requirements.md](docs/requirements.md) (in Chinese).

## Feedback

If a word is converted wrongly, please [open an issue](https://github.com/AlcatrazYU/cjk-academic-convert/issues) with the sentence, the target and the form you expected. A dictionary, standard or publication that supports the form helps most. Please do not include private text.

# 中文

Obsidian 汉字转换插件，依据各地官方用字标准，在简体、繁体、日文汉字（新字体与旧字体）和韩国汉字之间相互转换。

CJK Academic Convert 面向需要同时使用中文和日文写作、引用资料的人。选中一个词、几段文字或整篇笔记，再选择转换目标即可。插件只改变汉字的写法，链接地址、脚注编号、代码、公式等 Markdown 结构保持原样，撤销一次即可还原。上下文不足以确定用字时，插件先采用可能性较大的写法，并逐一列出，由你决定。

☕ CJK Academic Convert 免费，今后也将保持免费。如果它为你的写作节省了时间，可以[请我喝杯咖啡](https://ko-fi.com/alcatrazyu)。

![转换后的“核对用字”窗口，列出根据上下文无法确定用字的地方](docs/assets/review-characters-zh.png)

## 为什么用 CJK Academic Convert

- **除简繁转换外，还支持中文与日文之间的汉字转换。** 中文的“艺术”转为日本新字体是“芸術”，转为繁体是“藝術”，反向转换同样支持。
- **每个转换目标都有明确的依据。** 中国大陆、台湾、香港、澳门的繁体写法各不相同，可按文稿要求选择。
- **标明无法确定之处。** 一个简体字可能对应几个繁体字：“发”是“發”或“髮”，“后”是“後”或“后”。任何转换工具都难免在此出错。本插件列出无法确定的地方，并说明原因和各种写法的区别。

| 你的情况 | 适合的工具 |
| --- | --- |
| 在日文文章中引用中文资料，或在中文文章中引用日文资料 | CJK Academic Convert |
| 投稿的刊物要求使用中国大陆、台湾、香港或澳门的繁体 | CJK Academic Convert |
| 需要同时转换地区用词（“软件”改为“軟體”） | 带地区词汇转换的工具，如 [OpenCC Selection Converter](https://github.com/soizo/obsidian-opencc-selection-converter) |

## 快速上手

1. 在 Obsidian 设置的“第三方插件”中打开社区插件市场，搜索、安装并启用 CJK Academic Convert。需要桌面版 Obsidian 1.13 或更高版本。
2. 在插件设置中选择`繁体标准`：`中国大陆`（默认）、`台湾`、`香港`或`澳门`。
3. 在笔记中选中文字，点击右键，选择`转换为简体`、`转换为繁体`（后面注明所选标准）或`转换为日本新字体`。点击左侧功能区的图标 ![CJK Academic Convert 功能区图标](docs/assets/ribbon-icon.svg) 可打开同样的菜单；命令面板中也有相应的命令，另有`将所选文字转换为日本旧字体`和`将所选文字转换为韩国汉字`两项。菜单中显示哪些转换，可在插件设置的`菜单项`中勾选。命令均可在 Obsidian 设置的“快捷键”中指定快捷键。
4. 转换结果立即写入笔记。如果有无法确定用字的地方，`核对用字`窗口会自动打开，并把它们排在最前面。需要时改选其他写法，然后点击`完成`。

原文可以是简体、繁体或日文，也可以混用；插件会逐段判断，无需事先指定。

## 用字标准

繁体字没有统一的标准。台湾和香港各有官方编订的字形表；中国大陆的《通用规范汉字表》以规范字为主，另以附件列出对应的繁体字和异体字；日本则使用自己的新字体。同一个词，各地写法不同：

| 简体 | 中国大陆（繁体） | 台湾 | 香港 | 日本 |
| --- | --- | --- | --- | --- |
| 因为 | 因爲 | 因為 | 因為 | 因為 |
| 这里 | 這裏 | 這裡 | 這裏 | 這裏 |
| 群众 | 群衆 | 群眾 | 羣眾 | 群衆 |
| 说明 | 説明 | 說明 | 説明 | 説明 |
| 线索 | 綫索 | 線索 | 線索 | 線索 |
| 艺术 | 藝術 | 藝術 | 藝術 | 芸術 |

日本一列只表示字形，例如“這裏”并非现代日语的常用词。

各转换目标依据的文件如下：

| 转换目标 | 依据的标准 | 用字参考 |
| --- | --- | --- |
| 简体 | 《通用规范汉字表》，教育部、国家语言文字工作委员会制定，国务院 2013 年公布，收 8,105 字 | |
| 繁体（中国大陆） | 上表附件 1《规范字与繁体字、异体字对照表》，列出规范字与繁体字、异体字的对应关系 | 《规范字与繁体字、异体字辨析字典》（林仲湘主编，商务印书馆，2021 年），逐义项辨析附件 1 |
| 繁体（台湾） | 《常用國字標準字體表》，台湾教育部 1982 年公布，收 4,808 字 | 台湾教育部《重編國語辭典修訂本》《國語辭典簡編本》 |
| 繁体（香港） | 《常用字字形表》，香港教育局 2007 年重排本，收 4,762 字，供学校和编辑参考 | 香港法例中文文本（电子版香港法例） |
| 繁体（澳门） | 未见官方字形表。以台湾字形为基础，按《澳门特别行政区公报》的实际用字修正（见下文） | 《澳门特别行政区公报》和澳门政府新闻稿 |
| 日本新字体 | 《常用漢字表》，2010 年日本内阁告示，收 2,136 字；表外字依“人名用漢字”（《戸籍法施行規則》附表第二，可用于人名的汉字）和《表外漢字字体表》（国语审议会 2000 年答申，收 1,022 字） | 日本法令文本（e-Gov） |
| 日本旧字体 | 《常用漢字表》中括号内所附的旧字形，共 364 字；表外字依《康熙字典》字头 | 以旧字体排印的书籍（青空文库）和帝国议会会议录（日本国立国会图书馆） |
| 韩国汉字 | 韩国国家标准 KS X 1001 所收汉字，共 4,888 字；同一个字收有几种字形的，以“汉文教育用基础汉字”1,800 字（韩国教育部，2000 年）所用字形为先 | libhangul 的韩语汉字词表，韩国历次宪法和官报的汉字文本 |

中国大陆另有《古籍印刷通用字规范字形表》（GB/Z 40637-2021），用于古籍印刷。它是指导性文件，本插件以国务院公布的附件 1 为准。

**关于澳门。** 据我们所知，澳门没有公布过字形标准。`澳门`这一选项以台湾字形为基础，再按政府公报的通常写法修正：“秘書”“平台”“櫃枱”，不作“祕書”“平臺”“櫃檯”；“公佈”“註冊”“僱員”“計劃”“每周”“准照”等词也依公报书写。取未参与编制的公报 24 万字，转为简体再转回，每一万字有 8.8 字与原文不同；选择`台湾`则为 53.6 字。公报本身的用字也不完全统一，同一个词有两种写法时，插件取较常见的一种，并把另一种列入`核对用字`，供你改选。如果刊物或单位对某个词另有要求，请把这个词加入用户词表，此后一律按你的写法转换。

具体原则：

- **所选标准收录的字，按标准的字形书写。** 标准未收录的字，采用当地通行的写法。
- **附件 1 只列异体字、未列繁体字的规范字**，附件没有说明繁体文本应当怎样写，以下是本插件的处理办法：台湾与香港写法一致时采用该写法（“决”写作“決”，“减”写作“減”）；不一致时保留规范字（“群”，台湾作“群”，香港作“羣”）。
- **“于”和“於”都是规范字**，附件 1 没有把它们列为一组。介词“于”按台湾、香港的通行写法写作“於”（關於）。有的出版物保留“决”和“于”，投稿前请查看刊物体例。
- **官方字表不能决定每个词的写法。** 例如应写“家具”还是“傢俱”，字表没有规定，取决于当地的用字习惯。插件依据上表所列的辞书和官方文本选择写法；中国大陆和日本的材料不足以确定时，参照台湾和香港的官方文本。`核对用字`中同时列出另一种写法。
- **只转换字形，不改动用词。** “软件”转为“軟件”，不会改成“軟體”。同理，原则上也不套用日本 1956 年《同音の漢字による書きかえ》的替换（如“聯合”改作“連合”），只有“計画”等少数通行的词例外。
- **转换为日本旧字体时，只恢复汉字，不改假名拼写。** 有些词战后改用了另一个字，并非同一个字的新旧字形，例如“編集”在战前写作“編輯”。这类词插件不自动替换，只在`核对用字`中列出战前的写法，由你决定。一个新字体对应几个旧字体的，依词语判断：“弁護士”作“辯”，“弁当”作“辨”，“花弁”作“瓣”。官方字表所附的“鬭”，依当时书刊的通行写法作“鬪”。“神”“福”等少数旧字形在 Unicode 中属于兼容汉字，某些软件会自动将其改回今天的字形。
- **转换为韩国汉字时，只改变汉字。** 韩文字母不会转换为汉字；词语按韩语的用字书写（“预算”作“豫算”，“教育”作“敎育”），但不作翻译。

学界和出版界对部分用字看法不一，各刊物的体例也不尽相同。本插件力求与上述文件保持一致，无意为这些分歧下定论。如果你认为插件对某份文件的理解有误，欢迎[提交 issue](https://github.com/AlcatrazYU/cjk-academic-convert/issues)并注明依据。

## 词表来源

官方字表规定每个字的写法，但不规定某个词该用哪个字，后者须由词表解决。插件的词表以下列开放资源为基础：

| 来源 | 用途 | 许可 |
| --- | --- | --- |
| [OpenCC](https://github.com/BYVoid/OpenCC) 1.4.2 | 简体、繁体、日文的词语和单字，是词表的主要基础 | Apache License 2.0 |
| [TerryTian-tech 的中国大陆繁体词表](https://github.com/TerryTian-tech/OpenCC-Traditional-Chinese-characters-according-to-Chinese-government-standards) | 中国大陆繁体的词语和单字。以 OpenCC 为基础，原作者说明与官方字表不完全一致，本插件已逐字核对 | Apache License 2.0 |
| [ICU](https://github.com/unicode-org/icu) 77.1 | 常用中文词列表，用来判断句子中词语的起止 | Unicode License v3 等 |
| [libhangul](https://github.com/libhangul/libhangul) | 韩语汉字词列表，用来确定韩语与台湾用字不同的词 | BSD 3-Clause |
| [MJ縮退マップ](https://moji.or.jp/mojikiban/map/)（日本 IPA 的异体汉字归并表）、[KANJIDIC2](https://www.edrdg.org/wiki/index.php/KANJIDIC_Project)、[Unihan](https://www.unicode.org/charts/unihan.html) | 日文中的异体字 | CC BY-SA 2.1 JP、CC BY-SA 4.0、Unicode License v3 |

在此基础上，我们做了以下修订：

1. **逐字核对字形。** 将原有字表与上述官方标准逐字比对，不一致处以官方标准为准。
2. **增加约 4.3 万行修订**，涉及约 1.6 万个不同的词和字。同一个词在每个转换方向各占一行，其中约五分之一用来防止误改。每一行都在 [`corrections.tsv`](src/data/corrections.tsv) 中标明依据的类别，大多数还写有理由，可供查验和讨论。
3. **同一个词，在各转换目标中取同一意义。** 例如某个词中的“复”表示“再次”，则各地都写作“復”或与之对应的字形，不会一处作“復”、另一处作“複”。
4. **仅凭词语无法确定的字，参考上下文判断。** 哪些上下文可作为依据，根据官方文本和软件的多语言界面文字统计得出。插件只收录统计结果，不收录这些文本和辞书的释义或段落；修订表引用辞书时，只写词目、页码或几个字的例子。

详细说明和许可证全文见 [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md)。

## 准确度

任何转换工具都做不到完全无误。我们把简体文本转换为繁体，再与官方繁体原文逐字比较。下表为每万字中的不同之处：

| 文本 | CJK Academic Convert | OpenCC 1.4.2 |
| --- | --- | --- |
| 现代文：台湾教育部《國語辭典簡編本》（162 万字） | 12.5 | 32.4 |
| 含大量古文引文：台湾教育部《重編國語辭典修訂本》（抽取六分之一，147 万字） | 38.5 | 56.7 |
| 香港法例（1,621 万字） | 30.3 | 48.3 |
| 香港法例，不计教育局字形表未收的字形 | 2.2 | 22.5 |

- **简体文本的来源。** 香港法例有官方发布的简体版。两部辞典没有简体版，简体文本由 OpenCC 从繁体原文转换得到；如果改用本插件转换，结果分别为 14.9 和 50.9，OpenCC 为 36.7 和 70.9。
- **不同之处未必都是错误。** 香港法例的不同之处，大部分是教育局字形表与法例的字形不同，如“税”与“稅”。最后一行已将这类情况除外。
- **编制词表时参考过其中一部分文本**：第一部辞典约三分之一，香港法例约四分之三（未参考的四分之一，结果同为 30.3）。因此在其他文章中，错误会比上表多，文言文更多。
- **日本新字体和中国大陆繁体未列数据**，因为没有可供比较的独立官方文本。
- **日本旧字体和韩国汉字以往返转换测试。** 取以旧字体排印的文本（130 万汉字，制作词表时未曾参看），用本插件转为新字体再转回，每一万字有 16.7 字与原文不同，其中多数是原文自身并用的异体字。青空文库中有 227 篇作品同时提供新旧两种版本，将新字体版转换后与旧字体版比较，每一万字相差 9.0 字。1896 年至 1942 年的韩国杂志（449 万汉字，同样未曾参看）转为简体再转回，每一万字有 12.7 字变成了别的字（异体字不计）。韩国宪法和官报（6.9 万汉字，制作词表时参看过一部分）相差 21.7 字（异体字计入）。原文所用字符集中没有的字形不计入。

## 核对用字

`核对用字`列出转换后文字中存在其他写法的词语。

- **上下文无法确定用字的地方**排在最前，每处附所在的句子、无法确定的原因和各种写法的区别。有这类地方时，窗口会自动打开。
- **其他可能有误的词语**折叠在下方，最可能有误的排在前面。如果只有这类词语，窗口不会自动打开，可通过转换后提示中的按钮打开。
- **每种写法后附有简短说明。**`官方写法`见于当地的官方字表或官方文本，`辞书写法`以辞书为据，`意义相同`表示只是写法不同；其余列出用该写法的常见词语，供比较字义。
- 可以改选其他写法，也可以自行输入；同一个词出现多次时，可以逐处选择。无论点击`完成`、按 Esc 还是直接关闭窗口，所有改动都会一次写入笔记。撤销一次还原这些改动，再撤销一次还原转换。
- 之后想再次核对，可从右键菜单、功能区图标或命令面板运行`核对用字`。不选文字时，列出此笔记中本次启动 Obsidian 后转换过的全部文字。其他繁体或日文文字，请先选中再核对。简体文字在退出 Obsidian 后无法再核对，请在退出前完成。

该列表涵盖已知容易出错的地方，但不能保证列出所有错误。正式发表前，请通读校对。

## 用户词表

需要固定写法的人名、地名、术语等，可以在插件设置的`用户词表`中添加。填写简体、繁体、日本新字体中的任意一种，其余两种自动补全，也可自行修改。三种写法的字数须一致。

- **用户词表优先于内置词表。** 除设为`每次确认`的词条外，符合词条的地方一律采用你填写的写法，不再列入核对。
- **转换为日本旧字体和韩国汉字时，采用词条的繁体写法**，并按目标的字形书写。
- **词条不会拆开其他词语。** 添加人名“于国强”后，“作者于国强”转为“作者于國強”；而“由于国强盛”中的“于国强”只是碰巧相连，仍转为“由於國強盛”。
- **单字词条只在该字独立成词时采用**，不影响含有该字的其他词语。例外：词条与所选标准仅字形不同时（如在台湾标准下以“裏”代“裡”），所有词语均采用你的写法。
- **写法因上下文而异的词，可以设为`每次确认`。** 每次转换后，这些地方都会列在`核对用字`中。

## 哪些内容不转换

链接地址、嵌入内容、脚注编号、代码、公式、标签、笔记属性和 HTML 标签本身不转换；其前后的文字，以及成对 HTML 标签之间的文字，照常转换。内部链接的显示文字需要改变时，插件会为链接添加别名，因此链接仍指向原来的笔记。标题转换后，所选文字中指向该标题的链接会一并更新。如果选中的内容有一部分没有转换，提示中会说明。

## 隐私

所有处理都在你的电脑上完成。插件不联网，不收集任何数据，只改动你转换或核对的文字。设置和用户词表保存在笔记库中本插件的 `data.json` 文件里。

## 已知局限

- 转换为日本旧字体时不改假名拼写；转换为韩国汉字时不会把韩文字母转换为汉字。
- 韩文中夹用的汉字如在选中范围内，也会一并转换。需要保留的，请不要选中。
- 部分地区差异源于字体（font）的设计，在 Unicode 中是同一个字，如“辶”的点数。这类差异须使用相应地区的字体才能呈现。
- 没有假名的简短日文可能被判断为中文，反之亦然。
- 标题转换后，所选文字以外以及其他笔记中指向该标题的链接（如 `[[笔记#历史]]`）不会改动，因而失效。提示中会说明有几个、在哪些笔记中，需要手动更新。
- 只能识别较为知名的人名，其他人名请添加到用户词表。
- 仅支持 Obsidian 桌面版，不支持手机和平板。

其他较少见的情况见 [docs/requirements.md](docs/requirements.md)。

## 反馈

如果发现转换错误，请[提交 issue](https://github.com/AlcatrazYU/cjk-academic-convert/issues)，写明原句、转换目标和你认为正确的写法。如能附上支持该写法的辞书、标准或出版物，会更有帮助。请勿附上私人内容。

# 日本語

簡体字、繁体字、日本の漢字（新字体と旧字体）、韓国の漢字を、各地域の公的な字体標準に従って相互に変換する Obsidian プラグインです。

CJK Academic Convert は、中国語と日本語の両方で文章を書き、両方の資料を引用する方のためのプラグインです。語句、数段落、またはノート全体を選択し、変換先を選ぶだけです。変わるのは漢字の字体だけで、リンク先、脚注番号、コード、数式などの Markdown はそのまま残り、一度の取り消しで元に戻ります。文脈だけでは用字を確定できない箇所は、可能性の高い表記で変換したうえで一覧に表示します。最終的な判断はご自身で行えます。

☕ CJK Academic Convert は無料で、今後も無料で提供します。執筆のお役に立ちましたら、[コーヒー一杯分のご支援](https://ko-fi.com/alcatrazyu)をいただけると幸いです。

![変換後の「用字を確認」画面。文脈から用字を確定できない箇所が並ぶ](docs/assets/review-characters-ja.png)

## CJK Academic Convert の特長

- **簡体字と繁体字の間だけでなく、日本の新字体との間でも変換します。** 中国語の「艺术」は新字体では「芸術」、繁体字では「藝術」になり、逆方向にも変換できます。
- **変換先ごとに、準拠する標準を明示しています。** 繁体字の字体は、中国大陸、台湾、香港、マカオでそれぞれ異なります。原稿に必要な標準を選べます。
- **用字を確定できない箇所を示します。** 一つの簡体字が複数の繁体字に対応することがあります（「发」は「發」か「髮」、「后」は「後」か「后」）。どの変換ツールでも誤りが起こりうる箇所です。本プラグインは、確定できなかった箇所を、理由と各表記の意味を添えて一覧に示します。

| 目的 | 適したツール |
| --- | --- |
| 日本語の文章に中国語の資料を、または中国語の文章に日本語の資料を引用する | CJK Academic Convert |
| 中国大陸、台湾、香港、マカオのいずれかの繁体字を求める学術誌に投稿する | CJK Academic Convert |
| 地域ごとの語彙も変換する（「软件」を「軟體」に） | 地域語彙の変換に対応したツール（[OpenCC Selection Converter](https://github.com/soizo/obsidian-opencc-selection-converter) など） |

## クイックスタート

1. Obsidian のコミュニティプラグインから CJK Academic Convert をインストールし、有効にします。デスクトップ版の Obsidian 1.13 以降が必要です。
2. 繁体字に変換する場合は、プラグインの設定の`繁体字の標準`で、`中国大陸`（初期設定）、`台湾`、`香港`、`マカオ`のいずれかを選びます。
3. ノートの文字を選択して右クリックし、`簡体字に変換`、`繁体字に変換`（選んだ標準が併記されます）、`新字体に変換`のいずれかを選びます。同じ項目は、リボンのアイコン ![CJK Academic Convert のリボンアイコン](docs/assets/ribbon-icon.svg) のメニューとコマンドパレットにもあります。`選択範囲を旧字体に変換`と`選択範囲を韓国の漢字に変換`はコマンドパレットから使えます。メニューに表示する変換は、プラグインの設定の`メニューの項目`で選べます。コマンドにはホットキーを設定できます。
4. 変換結果はすぐにノートに反映されます。用字を確定できない箇所があると、`用字を確認`画面が開き、その箇所が先頭に表示されます。必要に応じて別の表記を選び、`完了`をクリックします。

変換元の字体は問いません。簡体字、繁体字、日本語が混在していても、段落や文の区切りごとに自動で判別します。

## 準拠する標準

繁体字に統一された標準はありません。台湾と香港には、それぞれ公的な字形の表があります。中国大陸の「通用规范汉字表」は規範字を主とし、対応する繁体字と異体字を付属資料に示しています。日本には独自の新字体があります。そのため、同じ語でも字体は次のように異なります。

| 簡体字 | 中国大陸（繁体字） | 台湾 | 香港 | 日本 |
| --- | --- | --- | --- | --- |
| 因为 | 因爲 | 因為 | 因為 | 因為 |
| 这里 | 這裏 | 這裡 | 這裏 | 這裏 |
| 群众 | 群衆 | 群眾 | 羣眾 | 群衆 |
| 说明 | 説明 | 說明 | 説明 | 説明 |
| 线索 | 綫索 | 線索 | 線索 | 線索 |
| 艺术 | 藝術 | 藝術 | 藝術 | 芸術 |

日本の列は字体だけを示しています。たとえば「這裏」は、現代日本語で普通に使われる語ではありません。

変換先ごとに準拠する資料は次のとおりです。

| 変換先 | 字体の標準 | 用字の参考資料 |
| --- | --- | --- |
| 簡体字 | 「通用规范汉字表」（中国国務院、2013 年公布、8,105 字） | |
| 繁体字（中国大陸） | 同表の付属資料 1「规范字与繁体字、异体字对照表」（規範字と繁体字、異体字の対照表） | 『规范字与繁体字、异体字辨析字典』（林仲湘主編、商務印書館、2021 年）。付属資料 1 を字義ごとに解説 |
| 繁体字（台湾） | 「常用國字標準字體表」（台湾教育部、1982 年公布、4,808 字） | 台湾教育部『重編國語辭典修訂本』『國語辭典簡編本』 |
| 繁体字（香港） | 「常用字字形表」（香港教育局、2007 年重排本、4,762 字）。学校や編集者向けの参考字形 | 香港の法令の中国語版（電子版香港法例） |
| 繁体字（マカオ） | 公的な字形の表は確認できていません。台湾の字体を基に、マカオ政府公報の実際の用字に合わせて修正（下記参照） | マカオ政府公報、政府の報道発表 |
| 日本の新字体 | 「常用漢字表」（2010 年内閣告示、2,136 字）。同表にない字は「人名用漢字」（戸籍法施行規則別表第二）と「表外漢字字体表」（2000 年国語審議会答申、印刷標準字体 1,022 字） | 日本の法令（e-Gov 法令検索） |
| 日本の旧字体 | 「常用漢字表」で括弧に入れて示されている、いわゆる康熙字典体（364 字）。表外の字は『康熙字典』の見出し字 | 旧字体で組まれた書籍（青空文庫）、帝国議会会議録（国立国会図書館） |
| 韓国の漢字 | 韓国の国家規格 KS X 1001 の漢字（4,888 字）。同じ字に複数の字体がある場合は、「漢文教育用基礎漢字」1,800 字（韓国教育部、2000 年）の字体を優先 | libhangul の漢字語リスト、韓国の歴代憲法と官報の漢字表記の本文 |

中国大陸には、古籍の印刷を対象とする「古籍印刷通用字规范字形表」（GB/Z 40637-2021）もあります。これは指導的な文書のため、本プラグインは国務院が公布した付属資料 1 に従います。

**マカオについて。** 確認できた限り、マカオは字体の標準を公布していません。`マカオ`を選ぶと、台湾の字体を基に、政府公報で一般的な用字に合わせて変換します。「祕書」「平臺」「櫃檯」ではなく「秘書」「平台」「櫃枱」とし、「公佈」「註冊」「僱員」「計劃」「每周」「准照」なども公報に従います。作成時に参照しなかった公報 24 万字を簡体字に変換して戻したところ、原文との相違は 1 万字あたり 8.8 字で、`台湾`を選んだ場合は 53.6 字でした。公報の用字も完全には統一されていないため、一つの語に二通りの表記がある場合は、より多く使われている方を採り、もう一方を`用字を確認`に示します。提出先が特定の語について別の表記を求めている場合は、その語をユーザー辞書に追加してください。追加した語は、常に入力した表記で変換されます。

適用の原則は次のとおりです。

- **変換先の標準に収録されている字は、その標準の字体に変換します。** 収録されていない字は、その地域で通用している字体を用います。
- **付属資料 1 に異体字だけが示されている規範字**については、繁体字の文章でどの字体を用いるべきかが示されていません。本プラグインでは、台湾と香港の字体が一致する場合はその字体を用い（「决」は「決」、「减」は「減」）、一致しない場合は規範字のままとします（「群」は、台湾では「群」、香港では「羣」）。
- **「于」と「於」はどちらも規範字**で、付属資料 1 では対応づけられていません。前置詞の「于」は、台湾と香港の慣用に従って「於」とします（關於）。「决」や「于」をそのまま用いる出版物もありますので、投稿の前に執筆要領をご確認ください。
- **字体の標準だけでは、すべての語の用字は決まりません。** たとえば中国語で「家具」と書くか「傢俱」と書くかは、表記の慣用の問題です。本プラグインは、上の表に挙げた辞典と公的な文書に従って用字を選びます。中国大陸と日本については、それだけで決まらない場合に台湾と香港の公的な文書も参照します。もう一方の表記も`用字を確認`に示します。
- **変換するのは字体だけで、語彙は変えません。** 「软件」は「軟件」になり、「軟體」にはなりません。同じ理由から、「同音の漢字による書きかえ」（1956 年国語審議会報告）による置き換えも、「計画」など定着した一部の語を除いて行いません（「聯合」は「連合」になりません）。
- **旧字体への変換で変わるのは漢字だけで、仮名遣いは変わりません。** 戦後に別の漢字で書かれるようになった語もあります。たとえば「編集」は、戦前には「編輯」と書かれました。これは同じ字の新旧の字体ではないため、自動では置き換えず、戦前の表記を`用字を確認`に示します。どちらを使うかはご自身で選べます。一つの新字体に複数の旧字体が対応する場合は、語によって書き分けます。「弁護士」は「辯」、「弁当」は「辨」、「花弁」は「瓣」です。常用漢字表に示されている「鬭」は、当時の出版物で一般的だった「鬪」とします。「神」「福」などの旧字体は Unicode の互換漢字に当たるため、アプリによっては新字体に戻されることがあります。
- **韓国の漢字への変換で変わるのは漢字だけです。** ハングルを漢字に変換することはありません。語は韓国語で使われる漢字で表記しますが（「预算」は「豫算」、「教育」は「敎育」）、翻訳はしません。

用字については研究者や出版社の間でも見解の分かれる点があり、学術誌ごとの規定も異なります。本プラグインは上記の資料に忠実であることを目指しており、こうした議論に結論を出すものではありません。資料の解釈に誤りがあると思われる場合は、根拠を添えて [issue](https://github.com/AlcatrazYU/cjk-academic-convert/issues) でお知らせください。

## 変換表の出典

字体の標準は、ある字をどう書くかを定めますが、ある語にどの字を使うかまでは定めません。それを補うのが語の変換表です。本プラグインの変換表は、次の公開資料を基にしています。

| 出典 | 用途 | ライセンス |
| --- | --- | --- |
| [OpenCC](https://github.com/BYVoid/OpenCC) 1.4.2 | 簡体字、繁体字、日本語の語と字。変換表の主な基礎 | Apache License 2.0 |
| [TerryTian-tech による中国政府標準の変換表](https://github.com/TerryTian-tech/OpenCC-Traditional-Chinese-characters-according-to-Chinese-government-standards) | 中国大陸の繁体字の語と字。OpenCC を基にしたもので、公的な表と完全には一致しないと作者が明記しているため、一字ずつ照合 | Apache License 2.0 |
| [ICU](https://github.com/unicode-org/icu) 77.1 | 一般的な中国語の単語一覧。文中の語の区切りの判定に使用 | Unicode License v3 ほか |
| [libhangul](https://github.com/libhangul/libhangul) | 韓国語の漢字語の一覧。台湾と異なる漢字を用いる語の判定に使用 | BSD 3-Clause |
| [MJ縮退マップ](https://moji.or.jp/mojikiban/map/)（IPA）、[KANJIDIC2](https://www.edrdg.org/wiki/index.php/KANJIDIC_Project)、[Unihan](https://www.unicode.org/charts/unihan.html) | 日本語の文章に現れる異体字 | CC BY-SA 2.1 JP、CC BY-SA 4.0、Unicode License v3 |

これに次の修正を加えています。

1. **変換表の字体を、公的な標準と一字ずつ照合しました。** 相違がある場合は、公的な標準に従いました。
2. **約 43,000 行の修正を加えました。** 対象は約 16,000 の語と字です。一つの語が変換の方向ごとに一行を占め、約 5 分の 1 は誤変換を防ぐための行です。どの行にも根拠の種類を、大半の行には理由（中国語）も [`corrections.tsv`](src/data/corrections.tsv) に記録しており、どなたでも検証できます。
3. **一つの語は、どの変換先でも同じ意味に解釈します。** たとえば、ある語の「复」が「ふたたび」の意味であれば、どの地域でも「復」またはそれに当たる字体で書き、地域によって「複」になることはありません。
4. **語だけでは決まらない字は、前後の文字から判断します。** どの前後関係が手がかりになるかは、公的な文書と、ソフトウェアの各言語版の表示文を集計して求めました。プラグインに含まれるのは集計結果だけで、文書や辞典の語釈や本文は含まれません。修正の根拠として、辞典の見出し語、ページ、数文字の用例を示している場合があります。

詳細とライセンス全文は [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) をご覧ください。

## 精度

この種の変換ツールに、誤りがまったくないものはありません。本プラグインの精度は、簡体字のテキストを繁体字に変換し、公的な原文と一字ずつ比較して測定しました。数値は 1 万字あたりの相違字数です。

| 文書 | CJK Academic Convert | OpenCC 1.4.2 |
| --- | --- | --- |
| 現代文：台湾教育部『國語辭典簡編本』（162 万字） | 12.5 | 32.4 |
| 漢文の引用を多く含む文書：台湾教育部『重編國語辭典修訂本』（6 分の 1 を抽出、147 万字） | 38.5 | 56.7 |
| 香港の法令（1,621 万字） | 30.3 | 48.3 |
| 香港の法令（教育局の表にない字体を除く） | 2.2 | 22.5 |

- **簡体字のテキストの出どころ。** 香港の法令には公式の簡体字版があります。二つの辞典には簡体字版がないため、OpenCC で原文を簡体字にしました。代わりに本プラグインで簡体字にした場合の相違は、本プラグインが 14.9 と 50.9、OpenCC が 36.7 と 70.9 です。
- **相違のすべてが誤りとは限りません。** 香港の法令の相違の大半は、教育局の表と法令とで字体が異なるものです（「税」と「稅」など）。最後の行では、これを除いています。
- **変換表の作成時に、これらの文書の一部を参照しています。** 一行目の辞典では約 3 分の 1、香港の法令では約 4 分の 3 です（参照していない残りの 4 分の 1 でも、数値は同じ 30.3 です）。ほかの文章では誤りがこれより多くなり、漢文（文言文）ではさらに多くなります。
- **新字体への変換と中国大陸の繁体字への変換については、数値を示していません。** 比較できる独立した公的文書がないためです。
- **旧字体と韓国の漢字については、往復変換で測定しました。** 旧字体で組まれた文章（漢字 130 万字、変換表の作成時に参照しなかったもの）を本プラグインで新字体に変換し、再び旧字体に戻したところ、原文との相違は 1 万字あたり 16.7 字でした。その多くは、原文自体が併用している異体字です。また、青空文庫で新旧両方の版が公開されている 227 作品について、新字体の版を変換して旧字体の版と比べると、相違は 1 万字あたり 9.0 字でした。1896 年から 1942 年までの韓国の雑誌（漢字 449 万字、同じく参照しなかったもの）を簡体字に変換して戻すと、1 万字あたり 12.7 字が別の漢字になりました（異体字の違いは除く）。韓国の憲法と官報（漢字 6.9 万字、一部は変換表の作成時に参照）では、異体字の違いも含めて 1 万字あたり 21.7 字です。原文の文字コードに含まれない字体は数えていません。

## 結果の確認

`用字を確認`には、変換後の文章のうち、別の表記もありうる語が表示されます。

- **文脈から用字を確定できなかった箇所**が先頭に並びます。前後の文、確定できなかった理由、各表記の違いが表示されます。該当する箇所があれば、画面は自動的に開きます。
- **そのほかの誤りの可能性がある語**は、可能性の高い順に、下に折りたたまれています。この種の語だけの場合、画面は自動では開かず、変換後の通知のボタンから開けます。
- **各表記には短い説明が付きます。**`標準的な表記`はその地域の公的な標準や文書に見られる表記、`辞典の表記`は辞典に基づく表記、`同義`は同じ語の別の表記です。そのほかは、その表記を使う一般的な語を示します。
- 別の表記を選ぶことも、手動で入力することもできます。同じ語が複数回現れる場合は、箇所ごとに選べます。変更は、画面を閉じるときにまとめてノートに書き込まれます（`完了`を押さずに閉じた場合も同様です）。変換とは別に取り消せます。
- 後から確認するには、右クリックメニュー、リボンのアイコン、コマンドパレットから`用字を確認`を実行します。変換した文章は、Obsidian を終了するまで、いつでも確認できます。それ以外の繁体字や日本語の文章は、先に選択してから実行してください。それ以外の簡体字の文章は確認できません。

この一覧は既知の誤りやすい箇所を示すもので、すべての誤りを網羅するものではありません。公表する前に、必ず全文を校正してください。

## ユーザー辞書

人名、地名、専門用語など、表記を固定したい語は、プラグイン設定の`ユーザー辞書`に登録できます。簡体字、繁体字、新字体のいずれか一つを入力すると、残りの二つは自動で補完されます。補完された表記は修正できます。三つの表記の文字数は同じにしてください。

- **登録した語は、内蔵の変換表より優先されます。** 該当する箇所は登録したとおりに変換され、`毎回確認`に設定した語を除き、確認の一覧には表示されません。
- **旧字体と韓国の漢字への変換では、登録した語の繁体字の表記を用い**、それぞれの字体で書きます。
- **登録した語が、ほかの語を分断することはありません。** 人名「于国强」を登録すると、「作者于国强」は「作者于國強」になりますが、同じ三字が偶然続いているだけの「由于国强盛」は、通常どおり「由於國強盛」になります。
- **一字だけの登録は、その字が単独で現れる場合にのみ適用され**、ほかの語の中の字には影響しません。ただし、台湾の標準では「裡」となる字を「裏」と登録した場合のように、標準との違いが字体だけの登録は、すべての箇所に適用されます。
- **文脈によって表記が変わる語は、`毎回確認`に設定できます。** 該当する箇所は、変換のたびに`用字を確認`に表示されます。

## 変換しない部分

リンク先、埋め込み、脚注番号、コード、数式、タグ、プロパティ、HTML タグは変換しません。その前後や間の文章は変換します。内部リンクの表示文字が変わる場合は、エイリアスを追加するため、リンクは元のノートを指したままです。見出しを変換すると、選択範囲内にあるその見出しへのリンクも更新します。選択範囲に変換しなかった部分があれば、通知でお知らせします。

## プライバシー

処理はすべてお使いのパソコンの中で行われます。通信やデータの収集は行いません。変更するのは、変換または確認した文章だけです。設定とユーザー辞書は、保管庫内にある本プラグインの `data.json` に保存されます。

## 既知の制限

- 旧字体への変換では仮名遣いは変わりません。韓国の漢字への変換では、ハングルは漢字になりません。
- 韓国語の文章に含まれる漢字も、選択範囲にあれば変換されます。残したい漢字は選択しないでください。
- 地域による違いの中には、字体の違いではなく、字形（フォントのデザイン）の違いにとどまるものがあります。その場合は、各地域向けのフォントをお使いください。
- 仮名を含まない短い日本語が、中国語と判定されることがあります。逆の場合もあります。
- 見出しを変換しても、選択範囲外や他のノートにあるその見出しへのリンク（`[[ノート#历史]]` など）は変更しないため、リンク切れになります。件数と該当するノートは通知に表示されるので、手動で更新してください。
- 認識できる人名は、よく知られたものに限られます。そのほかの人名はユーザー辞書に登録してください。
- デスクトップ版でのみ動作します。スマートフォンとタブレットには対応していません。

そのほかのまれな場合については、[docs/requirements.md](docs/requirements.md)（中国語）をご覧ください。

## フィードバック

変換の誤りを見つけた場合は、原文、変換先、正しいと思われる表記を添えて [issue](https://github.com/AlcatrazYU/cjk-academic-convert/issues) でお知らせください。その表記の根拠となる辞典、標準、出版物を示していただけると、たいへん助かります。私的な内容は含めないでください。

# 한국어

Obsidian에서 각 지역의 공식 자형 표준에 따라 간체자, 번체자, 일본 한자(신자체와 구자체), 한국 한자를 서로 변환합니다.

CJK Academic Convert는 중국어와 일본어로 글을 쓰고 두 언어의 자료를 함께 인용하는 분들을 위한 플러그인입니다. 단어, 몇 단락 또는 노트 전체를 선택하고 목표 자형을 고르기만 하면 됩니다. 바뀌는 것은 한자의 자형뿐이며, 링크 대상, 각주 번호, 코드, 수식 등의 Markdown은 그대로 유지되고, 실행 취소 한 번으로 원래대로 돌아갑니다. 문맥만으로 어느 한자를 써야 할지 정할 수 없는 곳은 가능성이 높은 한자로 변환한 뒤 목록으로 보여 주므로, 직접 판단할 수 있습니다.

☕ CJK Academic Convert는 무료이며 앞으로도 무료입니다. 글 쓰는 시간을 줄이는 데 도움이 되었다면 [커피 한 잔](https://ko-fi.com/alcatrazyu)으로 응원해 주세요.

![변환 후의 "한자 표기 확인" 창. 문맥으로 정할 수 없는 곳이 표시됩니다](docs/assets/review-characters-ko.png)

## CJK Academic Convert의 특징

- **간체자와 번체자뿐 아니라 중국어와 일본어 사이도 변환합니다.** 중국어 "艺术"은 일본 신자체로 "芸術", 번체자로 "藝術"이 되며, 반대로도 변환됩니다.
- **목표 자형마다 따르는 표준을 분명히 밝힙니다.** 번체자의 자형은 중국 대륙, 대만, 홍콩, 마카오에서 각각 다릅니다. 원고에 필요한 표준을 고를 수 있습니다.
- **확실하지 않은 곳을 알려 줍니다.** 간체자 하나가 여러 번체자에 대응하기도 합니다. "发"은 "發" 또는 "髮", "后"는 "後" 또는 "后"입니다. 어떤 변환 도구든 여기서 오류가 생길 수 있습니다. 이 플러그인은 정하지 못한 곳마다 그 이유와 각 표기의 뜻을 함께 보여 줍니다.

| 상황 | 적합한 도구 |
| --- | --- |
| 일본어 글에 중국어 자료를, 또는 중국어 글에 일본어 자료를 인용할 때 | CJK Academic Convert |
| 중국 대륙, 대만, 홍콩, 마카오 중 한 곳의 번체자를 요구하는 학술지에 투고할 때 | CJK Academic Convert |
| 지역별 어휘까지 바꾸고 싶을 때("软件"을 "軟體"로) | 지역 어휘 변환을 지원하는 도구(예: [OpenCC Selection Converter](https://github.com/soizo/obsidian-opencc-selection-converter)) |

## 빠른 시작

1. Obsidian의 커뮤니티 플러그인에서 CJK Academic Convert를 설치하고 활성화합니다. 데스크톱용 Obsidian 1.13 이상이 필요합니다.
2. 플러그인 설정의 `번체자 표준`에서 `중국 대륙`, `대만`, `홍콩`, `마카오` 중 필요한 것을 선택합니다. 기본값은 `중국 대륙`입니다.
3. 노트에서 텍스트를 선택하고 마우스 오른쪽 버튼을 클릭한 뒤 `간체자로 변환`, `번체자로 변환`(선택한 표준이 함께 표시됨), `일본 신자체로 변환` 중 하나를 고릅니다. 같은 항목이 리본 아이콘 ![CJK Academic Convert 리본 아이콘](docs/assets/ribbon-icon.svg) 메뉴와 명령어 팔레트에도 있습니다. `선택한 텍스트를 일본 구자체로 변환`과 `선택한 텍스트를 한국 한자로 변환`은 명령어 팔레트에서 사용할 수 있습니다. 메뉴에 표시할 변환은 플러그인 설정의 `메뉴 항목`에서 선택합니다. 명령어에는 단축키를 지정할 수 있습니다.
4. 변환 결과는 바로 노트에 반영됩니다. 정하지 못한 곳이 있으면 `한자 표기 확인` 창이 열리고 해당하는 곳이 맨 위에 표시됩니다. 필요하면 다른 표기를 고른 뒤 `완료`를 클릭합니다.

원문은 어떤 자형이든, 여러 자형이 섞여 있든 상관없습니다. 플러그인이 구간마다 자형을 자동으로 판별합니다.

## 따르는 표준

번체자에는 통일된 표준이 없습니다. 대만과 홍콩에는 각각 공식 자형표가 있습니다. 중국 대륙의 《通用规范汉字表》는 규범자를 중심으로 하고, 대응하는 번체자와 이체자를 부록에 싣고 있습니다. 일본에는 고유한 신자체가 있습니다. 그래서 같은 단어도 다음과 같이 다르게 씁니다.

| 간체자 | 중국 대륙(번체자) | 대만 | 홍콩 | 일본 |
| --- | --- | --- | --- | --- |
| 因为 | 因爲 | 因為 | 因為 | 因為 |
| 这里 | 這裏 | 這裡 | 這裏 | 這裏 |
| 群众 | 群衆 | 群眾 | 羣眾 | 群衆 |
| 说明 | 説明 | 說明 | 説明 | 説明 |
| 线索 | 綫索 | 線索 | 線索 | 線索 |
| 艺术 | 藝術 | 藝術 | 藝術 | 芸術 |

일본 열은 자형만 보여 줍니다. 예를 들어 "這裏"는 현대 일본어에서 일상적으로 쓰는 단어가 아닙니다.

목표 자형별로 따르는 문서는 다음과 같습니다.

| 목표 자형 | 자형 표준 | 용례 참고 자료 |
| --- | --- | --- |
| 간체자 | 《通用规范汉字表》(통용규범한자표). 중국 국무원 2013년 공포, 8,105자 | |
| 번체자(중국 대륙) | 같은 표의 부록 1 《规范字与繁体字、异体字对照表》(규범자와 번체자, 이체자 대조표) | 《规范字与繁体字、异体字辨析字典》(린중샹 주편, 상무인서관, 2021년). 부록 1을 뜻별로 풀이한 자전 |
| 번체자(대만) | 《常用國字標準字體表》(상용국자표준자체표). 대만 교육부 1982년 공포, 4,808자 | 대만 교육부 《重編國語辭典修訂本》, 《國語辭典簡編本》 |
| 번체자(홍콩) | 《常用字字形表》(상용자자형표). 홍콩 교육국 2007년판, 4,762자. 학교와 편집자를 위한 참고 자형 | 홍콩 법령의 중국어판(전자판 홍콩 법례) |
| 번체자(마카오) | 확인된 공식 자형표 없음. 대만 자형을 바탕으로 마카오 정부 공보의 실제 표기에 맞추어 수정(아래 참조) | 마카오 정부 공보와 정부 보도 자료 |
| 일본 신자체 | 「常用漢字表」(상용한자표). 2010년 일본 내각 고시, 2,136자. 표에 없는 한자는 「人名用漢字」(인명용 한자, 일본 호적법 시행규칙 별표 제2)와 「表外漢字字体表」(표외한자자체표, 일본 국어심의회, 2000년, 1,022자)를 따름 | 일본 법령(e-Gov) |
| 일본 구자체 | 「常用漢字表」에서 괄호 안에 제시한 옛 자형(364자). 표에 없는 한자는 『강희자전』의 표제자 | 구자체로 인쇄된 책(아오조라 문고)과 제국의회 회의록(일본 국립국회도서관) |
| 한국 한자 | 국가 표준 KS X 1001의 한자(4,888자). 같은 글자의 자형이 여럿이면 한문 교육용 기초 한자 1,800자(교육부, 2000년)의 자형을 우선함 | libhangul의 한자어 목록, 역대 대한민국 헌법과 관보의 한자 표기본 |

중국 대륙에는 고서 인쇄를 위한 《古籍印刷通用字规范字形表》(GB/Z 40637-2021)도 있습니다. 지침 성격의 문서이므로 이 플러그인은 국무원이 공포한 부록 1을 따릅니다.

**마카오에 대하여.** 확인한 바로는 마카오가 자형 표준을 공포한 적은 없습니다. `마카오`를 선택하면 대만 자형을 바탕으로 하되, 정부 공보에서 일반적으로 쓰는 표기에 맞춥니다. "祕書", "平臺", "櫃檯"가 아니라 "秘書", "平台", "櫃枱"로 쓰고, "公佈", "註冊", "僱員", "計劃", "每周", "准照" 등도 공보를 따릅니다. 이 선택 항목을 만들 때 참고하지 않은 공보 24만 자를 간체자로 바꾸었다가 되돌리면 1만 자당 8.8자가 원문과 다르며, `대만`을 선택하면 53.6자가 다릅니다. 공보의 표기도 완전히 통일되어 있지는 않아서, 한 단어에 두 가지 표기가 있으면 더 자주 쓰이는 쪽을 따르고, 다른 표기는 `한자 표기 확인`에 보여 줍니다. 학술지나 기관에서 어떤 단어에 다른 표기를 요구하면 그 단어를 사용자 사전에 추가하세요. 추가한 단어는 항상 입력한 표기대로 변환됩니다.

적용 원칙은 다음과 같습니다.

- **표준에 실린 한자는 표준 자형으로 씁니다.** 실리지 않은 한자는 그 지역에서 통용되는 자형을 씁니다.
- **부록 1에 번체자 없이 이체자만 실린 규범자**의 경우, 번체자 글에서 어떤 자형을 써야 하는지 부록에 나와 있지 않습니다. 이 플러그인은 대만과 홍콩의 자형이 같으면 그 자형을 쓰고("决"은 "決", "减"은 "減"), 다르면 규범자를 그대로 둡니다("群": 대만은 "群", 홍콩은 "羣").
- **"于"와 "於"는 모두 규범자**이며, 부록 1은 둘을 짝짓지 않습니다. 전치사 "于"는 대만과 홍콩의 관례에 따라 "於"로 씁니다(關於). "决"과 "于"를 그대로 쓰는 간행물도 있으므로, 투고하기 전에 해당 학술지의 표기 규정을 확인하세요.
- **자형 표준만으로 모든 단어의 표기가 정해지지는 않습니다.** 예를 들어 "家具"로 쓸지 "傢俱"로 쓸지는 표기 관습의 문제입니다. 플러그인은 위 표에 나온 사전과 공식 문서를 따릅니다. 중국 대륙과 일본의 경우 그것만으로 정해지지 않으면 대만과 홍콩의 공식 문서도 참고합니다. 다른 표기도 `한자 표기 확인`에 함께 보여 줍니다.
- **자형만 변환하며 어휘는 바꾸지 않습니다.** "软件"은 "軟件"이 되며 "軟體"로 바뀌지 않습니다. 같은 이유로 일본이 1956년에 권장한 대체 표기(同音の漢字による書きかえ, 예: "聯合"을 "連合"으로)도 "計画"처럼 정착된 일부 단어를 제외하면 적용하지 않습니다.
- **일본 구자체로 변환할 때는 한자만 바꾸며 가나 표기법은 바꾸지 않습니다.** 전후에 아예 다른 한자로 쓰게 된 단어도 있습니다. 예를 들어 "編集"은 전쟁 전에 "編輯"으로 썼습니다. 같은 글자의 신구 자형이 아니므로 자동으로 바꾸지 않고, 전쟁 전의 표기를 `한자 표기 확인`에 보여 주어 직접 고를 수 있게 합니다. 하나의 신자체가 여러 구자체에 대응하면 단어에 따라 구별합니다. "弁護士"는 "辯", "弁当"은 "辨", "花弁"은 "瓣"으로 씁니다. 상용한자표에 제시된 "鬭"은 당시 출판물에서 널리 쓰인 "鬪"로 씁니다. "神", "福" 등 일부 구자체는 유니코드의 호환용 한자여서, 앱에 따라 오늘날의 자형으로 되돌아갈 수 있습니다.
- **한국 한자로 변환할 때는 한자만 바꿉니다.** 한글을 한자로 바꾸지 않습니다. 단어는 한국어에서 쓰는 한자로 적지만("预算"은 "豫算", "教育"은 "敎育") 번역하지는 않습니다.

학계와 출판계에서도 의견이 갈리는 부분이 있고, 학술지마다 표기 규정도 다릅니다. 이 플러그인은 위의 문서를 충실히 따르고자 할 뿐, 그러한 논의에 결론을 내리려는 것은 아닙니다. 문서를 잘못 이해한 부분이 있다면 근거와 함께 [이슈](https://github.com/AlcatrazYU/cjk-academic-convert/issues)로 알려 주세요.

## 변환 표의 출처

자형 표준은 한 글자를 어떻게 쓰는지를 정하지만, 어떤 단어에 어느 글자를 쓰는지는 정하지 않습니다. 이를 보완하는 것이 단어 변환 표입니다. 이 플러그인의 변환 표는 다음 공개 자료를 바탕으로 합니다.

| 출처 | 용도 | 라이선스 |
| --- | --- | --- |
| [OpenCC](https://github.com/BYVoid/OpenCC) 1.4.2 | 간체자, 번체자, 일본어의 단어와 글자. 변환 표의 주된 바탕 | Apache License 2.0 |
| [TerryTian-tech의 중국 정부 표준 변환 표](https://github.com/TerryTian-tech/OpenCC-Traditional-Chinese-characters-according-to-Chinese-government-standards) | 중국 대륙 번체자의 단어와 글자. OpenCC를 바탕으로 한 것으로, 공식 표와 완전히 일치하지는 않는다고 작성자가 밝혀 한 글자씩 대조함 | Apache License 2.0 |
| [ICU](https://github.com/unicode-org/icu) 77.1 | 일반적인 중국어 단어 목록. 문장에서 단어의 경계를 찾는 데 사용 | Unicode License v3 등 |
| [libhangul](https://github.com/libhangul/libhangul) | 한국어 한자어 목록. 대만과 다른 한자를 쓰는 단어를 정하는 데 사용 | BSD 3-Clause |
| [MJ縮退マップ](https://moji.or.jp/mojikiban/map/)(일본 IPA), [KANJIDIC2](https://www.edrdg.org/wiki/index.php/KANJIDIC_Project), [Unihan](https://www.unicode.org/charts/unihan.html) | 일본어 텍스트의 이체자 | CC BY-SA 2.1 JP, CC BY-SA 4.0, Unicode License v3 |

여기에 다음과 같은 수정을 더했습니다.

1. **자형을 한 글자씩 대조했습니다.** 원래 표가 공식 표준과 다르면 공식 표준을 따랐습니다.
2. **약 43,000행의 수정 사항을 더했습니다.** 대상은 서로 다른 단어와 글자 약 16,000개입니다. 한 단어가 변환 방향마다 한 행을 차지하며, 약 5분의 1은 잘못 바뀌는 것을 막기 위한 행입니다. [`corrections.tsv`](src/data/corrections.tsv)의 모든 행에 근거의 종류를, 대부분의 행에는 이유(중국어)도 적어 두어 누구나 검증할 수 있습니다.
3. **한 단어는 어느 목표 자형에서든 같은 뜻으로 해석합니다.** 예를 들어 어떤 단어에서 "复"의 뜻이 "다시"이면 모든 지역에서 "復" 또는 그에 해당하는 자형으로 쓰며, 지역에 따라 "複"으로 쓰는 일은 없습니다.
4. **단어만으로 정해지지 않는 글자는 앞뒤 글자를 보고 판단합니다.** 어떤 앞뒤 글자가 근거가 되는지는 공식 문서와 소프트웨어 번역문을 집계해 구했습니다. 플러그인에는 집계 결과만 들어 있으며, 문서나 사전의 뜻풀이와 본문은 들어 있지 않습니다. 수정 근거로 사전의 표제어, 쪽수, 몇 글자의 용례를 밝힌 경우는 있습니다.

자세한 설명과 라이선스 전문은 [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md)에 있습니다.

## 정확도

이런 변환에서 오류가 전혀 없는 도구는 없습니다. 간체자 텍스트를 번체자로 변환한 뒤 공식 원문과 한 글자씩 비교했습니다. 수치는 1만 자당 차이입니다.

| 문서 | CJK Academic Convert | OpenCC 1.4.2 |
| --- | --- | --- |
| 현대 중국어: 대만 교육부 《國語辭典簡編本》(162만 자) | 12.5 | 32.4 |
| 한문 인용이 많은 문서: 대만 교육부 《重編國語辭典修訂本》(6분의 1 추출, 147만 자) | 38.5 | 56.7 |
| 홍콩 법령(1,621만 자) | 30.3 | 48.3 |
| 홍콩 법령(교육국 표에 없는 자형 제외) | 2.2 | 22.5 |

- **간체자 텍스트의 출처.** 홍콩 법령에는 공식 간체자판이 있습니다. 두 사전에는 간체자판이 없어 OpenCC로 원문을 간체자로 바꾸었습니다. 대신 이 플러그인으로 바꾸면 차이는 이 플러그인이 14.9와 50.9, OpenCC가 36.7와 70.9입니다.
- **차이가 모두 오류인 것은 아닙니다.** 홍콩 법령에서는 차이의 대부분이 교육국 표와 법령의 자형이 서로 다른 데서 생깁니다("税"와 "稅" 등). 마지막 행은 이를 제외한 수치입니다.
- **변환 표를 만들 때 이 문서의 일부를 참고했습니다.** 첫 행의 사전은 약 3분의 1, 홍콩 법령은 약 4분의 3입니다(참고하지 않은 나머지 4분의 1에서도 수치는 30.3으로 같습니다). 다른 글에서는 오류가 이보다 많고, 한문에서는 더 많습니다.
- **일본 신자체와 중국 대륙 번체자는 수치를 제시하지 않습니다.** 비교할 만한 독립된 공식 문서가 없기 때문입니다.
- **일본 구자체와 한국 한자는 왕복 변환으로 측정했습니다.** 구자체로 인쇄된 텍스트(한자 130만 자, 변환 표를 만들 때 참고하지 않은 것)를 이 플러그인으로 신자체로 바꾸었다가 되돌리면 1만 자당 16.7자가 원문과 다르며, 대부분은 원문 자체가 함께 쓰는 이체자입니다. 아오조라 문고에 신구 두 판이 모두 있는 227편은 신자체판을 변환해 구자체판과 비교했을 때 1만 자당 9.0자가 달랐습니다. 1896년부터 1942년까지의 한국 잡지(한자 449만 자, 역시 참고하지 않은 것)를 간체자로 바꾸었다가 되돌리면 1만 자당 12.7자가 다른 한자로 바뀝니다(이체자 차이는 제외). 대한민국 헌법과 관보(한자 6.9만 자, 일부는 변환 표를 만들 때 참고함)는 이체자 차이를 포함해 1만 자당 21.7자가 다릅니다. 원문의 문자 집합에 없는 자형은 세지 않았습니다.

## 결과 확인

`한자 표기 확인`에는 변환된 텍스트에서 다른 표기도 가능한 단어가 표시됩니다.

- **문맥으로 정할 수 없었던 곳**이 맨 위에 표시됩니다. 원문, 정하지 못한 이유, 각 표기의 차이를 함께 보여 줍니다. 이런 곳이 있으면 창이 자동으로 열립니다.
- **그 밖에 오류일 수 있는 단어**는 가능성이 높은 순서로 아래에 접혀 있습니다. 이런 단어만 있으면 창이 자동으로 열리지 않으며, 변환 후 알림의 버튼으로 열 수 있습니다.
- **각 표기에는 짧은 설명이 붙습니다.** `표준 표기`는 해당 지역의 공식 표준이나 공식 문서에 나오는 표기, `사전 표기`는 사전에 따른 표기, `같은 뜻`은 같은 단어의 다른 표기입니다. 나머지는 그 표기를 쓰는 흔한 단어를 보여 줍니다.
- 다른 표기를 고르거나 직접 입력할 수 있습니다. 같은 단어가 여러 번 나오면 곳마다 따로 고를 수 있습니다. 변경한 내용은 `완료`를 누르지 않아도 창을 닫을 때 한꺼번에 노트에 반영되며, 변환과 따로 실행 취소할 수 있습니다.
- 나중에 다시 확인하려면 마우스 오른쪽 버튼 메뉴, 리본 아이콘 또는 명령어 팔레트에서 `한자 표기 확인`을 실행합니다. 이번에 Obsidian을 실행한 뒤 변환한 텍스트는 Obsidian을 종료하기 전까지 언제든지 확인할 수 있습니다. 그 밖의 번체자나 일본어 텍스트는 먼저 선택하면 확인할 수 있습니다. 이전에 변환한 간체자 텍스트는 확인할 수 없습니다.

이 목록은 오류가 생기기 쉬운 것으로 알려진 곳을 보여 줄 뿐, 모든 오류를 담고 있지는 않습니다. 발표하기 전에 반드시 전체를 교정해 주세요.

## 사용자 사전

인명, 지명, 전문 용어처럼 표기를 고정할 단어는 플러그인 설정의 `사용자 사전`에 등록할 수 있습니다. 간체자, 번체자, 일본 신자체 중 하나를 입력하면 나머지 둘은 자동으로 채워지며, 고칠 수도 있습니다. 세 자형의 글자 수는 같아야 합니다.

- **등록한 단어는 내장 변환 표보다 우선 적용됩니다.** 해당하는 곳은 등록한 대로 변환되며, `매번 확인`으로 설정한 단어가 아니면 확인 목록에 나타나지 않습니다.
- **일본 구자체와 한국 한자로 변환할 때는 등록한 단어의 번체자 표기를 사용하며**, 각 자형에 맞게 적습니다.
- **등록한 단어 때문에 다른 단어가 잘못 나뉘지 않습니다.** 인명 "于国强"을 등록하면 "作者于国强"은 "作者于國強"이 되지만, 같은 세 글자가 우연히 이어졌을 뿐인 "由于国强盛"은 평소대로 "由於國強盛"이 됩니다.
- **한 글자만 등록하면 그 글자가 단독으로 나올 때만 적용되며**, 다른 단어 속의 글자에는 영향을 주지 않습니다. 다만 대만 표준에서 "裡"를 "裏"로 쓰는 경우처럼 표준과 자형만 다를 때는 모든 곳에 적용됩니다.
- **문맥에 따라 표기가 달라지는 단어는 `매번 확인`으로 설정할 수 있습니다.** 해당하는 곳은 변환할 때마다 `한자 표기 확인`에 표시됩니다.

## 변환하지 않는 내용

링크 대상, 임베드, 각주 번호, 코드, 수식, 태그, 속성, HTML 태그는 변환하지 않습니다. 그 앞뒤와 사이의 텍스트는 변환합니다. 내부 링크에 표시되는 텍스트를 변환할 때는 별칭을 추가하므로, 링크는 계속 같은 노트로 연결됩니다. 제목을 변환하면 선택한 범위 안에서 그 제목을 가리키는 링크도 함께 바꿉니다. 선택한 범위에 변환하지 않은 부분이 있으면 알림으로 알려 줍니다.

## 개인정보 보호

모든 처리는 사용자의 컴퓨터에서 이루어집니다. 네트워크에 접속하거나 데이터를 수집하지 않으며, 변환하거나 확인한 텍스트만 변경합니다. 설정과 사용자 사전은 보관함 안에 있는 이 플러그인의 `data.json` 파일에 저장됩니다.

## 알려진 한계

- 일본 구자체로 변환해도 가나 표기법은 바뀌지 않으며, 한국 한자로 변환해도 한글은 한자로 바뀌지 않습니다.
- 한국어 글에 섞인 한자도 선택 범위에 있으면 목표 자형으로 바뀝니다(예: 대만 표준에서 "硏究"는 "研究"). 그대로 두려는 한자는 선택하지 마세요.
- 지역 간 차이 중에는 글자가 아니라 글꼴 디자인에 따른 것이 있습니다. 이 경우 해당 지역용 글꼴을 사용해야 합니다.
- 가나가 없는 짧은 일본어는 중국어로 판별될 수 있으며, 그 반대도 마찬가지입니다.
- 제목을 변환해도 선택 영역 밖이나 다른 노트에서 그 제목을 가리키는 링크(`[[노트#历史]]` 등)는 바꾸지 않으므로 링크가 끊어집니다. 몇 개인지, 어느 노트에 있는지는 알림에 표시되므로 직접 수정하세요.
- 잘 알려진 인명만 인식합니다. 그 밖의 인명은 사용자 사전에 등록해 주세요.
- 데스크톱 앱에서만 작동하며 휴대전화와 태블릿은 지원하지 않습니다.

그 밖의 드문 경우는 [docs/requirements.md](docs/requirements.md)(중국어)에 설명되어 있습니다.

## 피드백

잘못 변환된 단어가 있으면 원문, 목표 자형, 올바르다고 생각하는 표기를 적어 [이슈](https://github.com/AlcatrazYU/cjk-academic-convert/issues)로 알려 주세요. 그 표기를 뒷받침하는 사전, 표준 또는 출판물을 함께 알려 주시면 큰 도움이 됩니다. 개인적인 내용은 포함하지 말아 주세요.

## License

CJK Academic Convert is released under the [MIT License](LICENSE). The word tables and the sources they were made from keep their own licenses: see [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).
