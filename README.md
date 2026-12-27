# CJK Academic Convert

English | [中文](#中文) | [日本語](#日本語) | [한국어](#한국어)

CJK Academic Convert is an Obsidian plugin that converts the Chinese characters in your notes between Simplified and Traditional. It also supports Japanese kanji and Korean hanja.

Select some text in a note, right-click and choose `Convert to Traditional Chinese`, and 艺术 (art) becomes 藝術. You can convert a single word, a few paragraphs or a whole note.

- Traditional Chinese is not written in exactly the same way in Mainland China, Taiwan, Hong Kong and Macao, so you can choose which one to use in the settings.
- Some Simplified characters stand for several Traditional ones, and the plugin decides from the context. For example, 头发 (hair) becomes 頭髮, while 出发 (set out) becomes 出發.
- When the context is not enough to decide, the plugin lists the characters and asks you to check them.
- You can add the names and terms you often use to the user dictionary, and the plugin will then always write them your way.
- Only the Chinese characters are changed. Link addresses, footnote numbers, code and formulas stay as they are. If you are not happy with the result, a single undo restores the original text.

This plugin aims to be an “anywhere door” for Chinese characters: whichever form your text is in, it takes you to the one you need. The icon ![CJK Academic Convert ribbon icon](docs/assets/ribbon-icon.svg) is a door too. Its left half comes from Traditional 門 and its right half from Simplified 门, and both mean “door”.

[![Support me on Ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/alcatrazyu)

☕ CJK Academic Convert is free and will stay free. If it saves you time, you can [buy me a coffee](https://ko-fi.com/alcatrazyu).

![The Review characters window, listing the characters to check](docs/assets/review-characters.png)

## Quick Start

1. Install and enable CJK Academic Convert from Obsidian's Community plugins. It needs Obsidian 1.13 or later on a computer.
2. Open the plugin's settings and choose the `Traditional Chinese standard` you need. If you are not sure which one to choose, see [the next section](#which-script-to-choose).
3. Go back to your note, select the text in editing view, right-click and choose `Convert to Traditional Chinese`. To convert a whole note, select everything first.
4. If the `Review characters` window opens, look through the characters it lists, correct any that are wrong and click `Done`.

Whether the original is Simplified Chinese, Traditional Chinese, or the characters in Japanese or Korean text, you can convert it directly, even when they are mixed.

Besides the right-click menu, you can click the icon ![CJK Academic Convert ribbon icon](docs/assets/ribbon-icon.svg) in the ribbon on the left, or search for `Convert selection to` in the command palette. If you often use one of the conversions, you can give it a hotkey in Obsidian's settings.

`Japanese shinjitai` are the kanji used in Japan today, such as 芸術. `Japanese kyujitai` are the forms used before the reforms that followed the Second World War, such as 藝術. Kyujitai and `Korean hanja` are not in the menus at first. If you need them, you can tick them under `Menu items` in the plugin's settings.

There is one thing to keep in mind before you convert a whole note. If the characters in a heading change, links to that heading from other notes, such as `[[Note#历史]]`, stop working and have to be corrected by hand. After the conversion, the plugin tells you how many links are affected and lists the notes they are in. Click a note to open it at the link. Once a link is corrected, it disappears from the list. To see the list again after closing it, right-click in a note and choose `Broken links`. The list is kept until you quit Obsidian.

## Which Script to Choose

You can choose the standard that matches the region where your work will be submitted or published. For example, choose `Taiwan` if you are submitting to a journal in Taiwan, or `Mainland China` if you are publishing a book in Traditional characters there. If your journal or school has its own rules, please follow those.

The official standards for each script are listed under [Standards](#standards) below.

Here is how a few common words are written in each place:

| Simplified | Mainland China | Taiwan | Hong Kong | Macao | Japan (shinjitai) | Japan (kyujitai) | Korea (hanja) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 因为 (because) | 因爲 | 因為 | 因為 | 因為 | 因為 | 因爲 | 因爲 |
| 这里 (here) | 這裏 | 這裡 | 這裏 | 這裡 | 這裏 | 這裏 | 這裏 |
| 群众 (the public) | 群衆 | 群眾 | 羣眾 | 群眾 | 群衆 | 群衆 | 群衆 |
| 说明 (explain) | 説明 | 說明 | 説明 | 說明 | 説明 | 說明 | 說明 |
| 线索 (clue) | 綫索 | 線索 | 線索 | 線索 | 線索 | 線索 | 線索 |
| 计划 (plan) | 計劃 | 計畫 | 計劃 | 計劃 | 計画 | 計畫 | 計劃 |
| 艺术 (art) | 藝術 | 藝術 | 藝術 | 藝術 | 芸術 | 藝術 | 藝術 |
| 教育 (education) | 教育 | 教育 | 教育 | 教育 | 教育 | 敎育 | 敎育 |

Some of these words are not used in Japanese or Korean.

**The plugin is set to `Mainland China` by default.** If you are writing for Taiwan, Hong Kong or Macao, please change this setting first. Otherwise 因为 will become 因爲, and 线索 will become 綫索. If you have already converted with the wrong setting, undo it, change the setting and convert again.

With `Mainland China`, there are two more characters to watch for, 於 and 決. The plugin turns 关于 and 决定 into 關於 and 決定, but China's official table does not say clearly how these two characters should be written in Traditional Chinese, and some publications keep 于 and 决. It is best to check the journal's guidelines before you submit.

## Reviewing Characters

When the context does not show how a character should be written, the plugin uses the most likely form and lists the place in the `Review characters` window, so that you can check it.

- If the plugin got it right, you can leave it as it is. If not, click it and choose another form, or type your own.
- Most forms come with example words. See which example has the same meaning as in your sentence, and choose that form.
- Some forms have a label instead. `official form` means that the region's official list or official texts write it this way. `used in dictionaries` means that dictionaries write it this way. `common form` means that it differs from the dictionaries but is what most people write today. `same meaning` means that the two forms mean the same.
- At the bottom of the window there are more words, folded up, that may also be wrong. The ones most likely to be wrong come first. If a conversion leaves only words of this kind, the window does not open by itself, but you can open it with the button in the notice.
- If a word occurs several times, all of them are changed together. You can also expand the word and choose for each place.
- Your changes are written to the note when you close the window, even if you do not click `Done`. If you made a mistake, undo once to take these changes back, and once more to restore the original text.

If you want to check again later, right-click and choose `Review characters`. It lists what you have converted in this note since you opened Obsidian. To check other Traditional Chinese or Japanese text, or hanja in Korean text, select it first and then open the window. Text converted to Simplified Chinese can no longer be checked after you quit Obsidian.

There may also be mistakes in places that the plugin does not list, so please read the whole text through before you hand it in.

## User Dictionary

You can add names, places and terms to the `User dictionary` in the plugin's settings, and the plugin will then always write them your way. You only need to fill in one form. The others are completed for you, and you can edit them. All forms of a word must have the same number of characters.

- If the right form of a word depends on the sentence, you can set it to `Ask each time`. It will then appear in `Review characters` after every conversion.
- Entries usually leave the words beside them alone. For example, after you add the name 于国强 (Yu Guoqiang), 作者于国强 ("the author Yu Guoqiang") becomes 作者于國強, while 由于国强盛 ("because the country is strong") still becomes 由於國強盛. A name that begins with 于 can now and then be found where none is meant: in 至于国强民富 ("as for the country being strong and its people rich"), 于 would be taken for the surname as well. If you add such a name, look over the text after converting it.
- If you add a single character, it applies only where that character stands alone, not inside words. If it is only a different shape of the same character, however, it applies to every word. For example, Taiwan's standard writes 裡. If you add 裏, every word will be written with 裏.
- Once you tick kyujitai or Korean hanja under `Menu items`, the user dictionary has a column for it as well.

## What Is Not Converted

The following are left as they are:

- Code, formulas, tags, embeds, link addresses, footnote numbers, properties and HTML tags.
- Dataview field names (`status::`) and citation keys (`[@zhang2020]`).

The visible text of a link is converted, but the link still opens the same note. If you select a heading together with the links to it and convert them, the links are updated too.

If your selection includes properties, an internal link that is only partly selected, or Markdown the plugin does not recognize, the plugin tells you after the conversion that these parts were not converted.

## Known Limits

- **Please check every personal name.** The plugin knows some well-known people and can recognize some names from the context, but it treats the rest as ordinary words. It is best to add the names you use often to the user dictionary first.
- Classical Chinese is converted with more errors than modern Chinese.
- The plugin does not replace words that differ from region to region. For example, 软件 (software) becomes 軟件, not 軟體 as people say in Taiwan. If you want the vocabulary converted too, you can use [OpenCC Selection Converter](https://github.com/soizo/obsidian-opencc-selection-converter).
- A very short piece of Japanese without kana may be taken for Chinese, and the other way round. The plugin recognizes the language better if you select the whole sentence.
- Hanja in Korean text are converted as well. Hangul is not changed.
- Sometimes the character itself is right and only the computer font makes it look different, for example whether 辶 has one dot or two. A font made for that region solves this.

For more details, see [docs/requirements.md](docs/requirements.md) (in Chinese).

## Accuracy

No tool can convert between Simplified and Traditional entirely without errors, so here are some test results for your reference. Simplified texts were converted to Traditional and compared, character by character, with the Traditional originals, to see how many characters in every 10,000 differ. The lower the number, the more accurate the conversion. OpenCC in the table is a widely used open source converter, and this plugin's word tables are based on it.

| Text | This plugin | OpenCC 1.4.2 |
| --- | --- | --- |
| Modern Chinese: 《國語辭典簡編本》, a dictionary by Taiwan's Ministry of Education | 12.2 | 32.4 |
| Many Classical quotations: 《重編國語辭典修訂本》, the Ministry's larger dictionary | 38.3 | 56.7 |
| Laws of Hong Kong | 30.3 | 48.3 |
| Everyday sentences from Taiwan, in [Common Voice](https://commonvoice.mozilla.org/), Mozilla's open speech dataset | 60.9 | 67.1 |

- A difference from the original is not always a mistake. In the laws of Hong Kong, more than nine tenths of the differences are the same character in another shape: the plugin writes 税, following the Education Bureau's list, and the laws have 稅. Without these, the figures are 2.1 for this plugin and 22.5 for OpenCC. In the everyday sentences, two thirds of the differences are only 臺 and 台. Most of these sentences have 台, while the plugin writes 臺, following the standard of Taiwan's Ministry of Education.
- Some of these texts were used while the word tables were being made, so your own texts may have somewhat more errors than the table shows.
- There are no figures for the Traditional Chinese of `Mainland China` or for Japanese shinjitai, because no official text was found to compare with.

For the test method, and for the results on kyujitai, Korean hanja and Macao, see [Accuracy in detail](docs/accuracy.md).

## Standards

For each script, the plugin follows these standards and sources:

| Target | Standard for character forms | Reference for usage |
| --- | --- | --- |
| Simplified Chinese | 《通用规范汉字表》, Table of General Standard Chinese Characters, State Council of China, 2013 (8,105 characters) | 《第一批异形词整理表》 (GF 1001-2001), a national list of words written in more than one way; 《现代汉语规范词典》 |
| Traditional Chinese (Mainland China) | Annex 1 of the same table, which lists traditional and variant forms | 《规范字与繁体字、异体字辨析字典》, ed. Lin Zhongxiang, The Commercial Press, 2021 |
| Traditional Chinese (Taiwan) | 《常用國字標準字體表》, Chart of Standard Forms of Common National Characters, Ministry of Education of Taiwan, 1982 (4,808 characters) | The Ministry's dictionaries 《重編國語辭典修訂本》 and 《國語辭典簡編本》 |
| Traditional Chinese (Hong Kong) | 《常用字字形表》, List of Graphemes of Commonly-Used Chinese Characters, Education Bureau of Hong Kong, 2007 edition (4,762 characters) | The Chinese text of Hong Kong's laws |
| Traditional Chinese (Macao) | No official list found | The Official Gazette and government press releases |
| Japanese shinjitai | 常用漢字表, Jōyō Kanji Table, 2010 (2,136 characters); for other characters, 人名用漢字 (kanji for given names) and 表外漢字字体表 | The text of Japanese laws (e-Gov) |
| Japanese kyujitai | The older forms in brackets in the Jōyō Kanji Table (364 characters); for other characters, the Kangxi Dictionary | Books in the older forms (Aozora Bunko) and the minutes of the Imperial Diet |
| Korean hanja | The national standard KS X 1001 (4,888 characters); where it has several forms, the one among the 1,800 basic hanja for schools | The word list of libhangul; the Korean constitutions and the official gazette |

No standard for character forms published by Macao has been found so far, so the plugin first converts to Taiwan's forms and then adjusts them to the usage of Macao's Official Gazette. For example, 祕書 becomes 秘書, 平臺 becomes 平台, and 櫃檯 becomes 櫃枱.

Opinions differ on how some characters should be written, for example 克服 or 剋服, and 沖洗 or 衝洗, in Mainland China. Which form the plugin uses, and why, is explained in [Notes on usage](docs/standards.md). If your journal asks for something else, or you are used to another form, you can add it to the user dictionary.

The word tables are based on [OpenCC](https://github.com/BYVoid/OpenCC), with about 18,000 words and characters revised. Every revision is listed in [`corrections.tsv`](src/data/corrections.tsv), most of them with the kind of source it rests on. For all sources and licenses, see [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).

## Privacy

All conversion takes place on your computer. The plugin does not connect to the internet or collect any data, and it changes only the text you convert or review. Its settings and your user dictionary are stored in the plugin's `data.json` file in your vault.

## Feedback

If you find a wrong conversion, please let me know. Click the button next to `Report a wrong conversion` at the bottom of the plugin's settings, and a short form opens in your browser. You can fill it in without signing in. The address of the form contains only the plugin version and the Traditional Chinese standard you chose, and nothing from your notes.

You can also open an issue on [GitHub](https://github.com/AlcatrazYU/cjk-academic-convert/issues). Issues are public, so please do not paste private notes. If you think the plugin handles a character wrongly, please include your source.

---

# 中文

CJK Academic Convert 是一个 Obsidian 插件，可以把笔记里的汉字在简体和繁体之间互相转换，也支持日本汉字和韩国汉字。

在笔记里选中一段文字，点右键，再选择`转换为繁体`，其中的“艺术”就会变成“藝術”。你可以只转换一个词，也可以转换几段话，或者整篇笔记。

- 中国大陆、台湾、香港和澳门的繁体，写法不完全一样，你可以在设置里选择要用哪一种。
- 有些简体字对应好几个繁体字，插件会根据上下文来判断。例如“头发”会转成“頭髮”，“出发”会转成“出發”。
- 如果从上下文判断不出来，插件会把这些字列出来，请你确认。
- 你可以把常用的人名和术语加进用户词表，插件以后都会按你的写法来转换。
- 插件只改汉字，链接地址、脚注编号、代码和公式都会保持原样。如果对结果不满意，撤销一次就能恢复原文。

希望这个插件能成为汉字转换的“任意门”：不管原文是哪种字体，都能转换成你需要的那一种。图标 ![CJK Academic Convert 功能区图标](docs/assets/ribbon-icon.svg) 画的也是一扇门，左边取自繁体的“門”，右边取自简体的“门”。

![“核对用字”窗口，列出需要确认的字](docs/assets/review-characters-zh.png)

## 快速开始

1. 在 Obsidian 的第三方插件中安装并启用 CJK Academic Convert。它需要电脑上的 Obsidian 1.13 或更高版本。
2. 打开插件设置，在`繁体标准`里选择你要用的繁体。如果不知道该选哪一种，可以先看[下一节](#选哪种字体)。
3. 回到笔记，在编辑视图里选中要转换的文字，点右键，选择`转换为繁体`。如果要转换整篇笔记，请先全选。
4. 如果弹出了`核对用字`窗口，请看一下列出来的字，把不对的改过来，然后点`完成`。

原文不管是简体、繁体，还是日文、韩文里的汉字，都可以直接转换，几种文字混在一起也没有关系。

除了右键菜单，你也可以点击左侧功能区的图标 ![CJK Academic Convert 功能区图标](docs/assets/ribbon-icon.svg)，或者在命令面板里搜索“将所选文字转换为”。如果经常用到某一种转换，还可以在 Obsidian 设置里给它指定一个快捷键。

`日本新字体`是日本现在使用的汉字，例如“芸術”；`日本旧字体`是二战后文字改革以前使用的汉字，例如“藝術”。日本旧字体和韩国汉字默认没有放进菜单，如果需要，可以在插件设置的`菜单项`里勾选。

转换整篇笔记之前，有一点需要留意：如果标题里的字变了，其他笔记里指向这个标题的链接（例如 `[[笔记#历史]]`）就会失效，需要你手动修改。转换完成后，插件会提示有几个链接失效，并列出它们所在的笔记。点一下笔记名，就可以打开那篇笔记，跳到失效的链接那里；改好一个，列表里就会少一个。如果把提示关掉了，可以在笔记里点右键，选择`失效的链接`，再打开这个列表。退出 Obsidian 之前，这个列表会一直保留。

## 选哪种字体

你可以按照出版物的投稿发表地区选择对应的字体标准。例如，给台湾的期刊投稿，可以选`台湾`；准备在中国大陆出版繁体书，可以选`中国大陆`。如果期刊或学校对用字有自己的规定，请按照它们的规定来写。

各种字体所依据的官方标准，列在下文的[依据的标准](#依据的标准)里。

下面用几个常用词，来对比一下各地的写法：

| 简体 | 中国大陆（繁体） | 台湾 | 香港 | 澳门 | 日本（新字体） | 日本（旧字体） | 韩国（汉字） |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 因为 | 因爲 | 因為 | 因為 | 因為 | 因為 | 因爲 | 因爲 |
| 这里 | 這裏 | 這裡 | 這裏 | 這裡 | 這裏 | 這裏 | 這裏 |
| 群众 | 群衆 | 群眾 | 羣眾 | 群眾 | 群衆 | 群衆 | 群衆 |
| 说明 | 説明 | 說明 | 説明 | 說明 | 説明 | 說明 | 說明 |
| 线索 | 綫索 | 線索 | 線索 | 線索 | 線索 | 線索 | 線索 |
| 计划 | 計劃 | 計畫 | 計劃 | 計劃 | 計画 | 計畫 | 計劃 |
| 艺术 | 藝術 | 藝術 | 藝術 | 藝術 | 芸術 | 藝術 | 藝術 |
| 教育 | 教育 | 教育 | 教育 | 教育 | 教育 | 敎育 | 敎育 |

其中有些词，日语和韩语里并不使用。

**插件默认选择的是`中国大陆`。** 如果你的文章是写给台湾、香港或澳门的，请先修改这项设置，否则“因为”会转成“因爲”，“线索”会转成“綫索”。如果已经转错了，可以先撤销，改好设置以后再转换一次。

选择`中国大陆`时，还有“於”和“決”这两个字需要留意。插件会把“关于”和“决定”转成“關於”和“決定”，但国家字表并没有明确规定这两个字在繁体里应该怎么写，有些出版物仍然写作“于”和“决”。投稿之前，最好先了解一下期刊的要求。

## 核对用字

有些字从上下文判断不出该怎么写，插件会先用可能性最大的写法，同时把这些地方列在`核对用字`窗口里，方便你检查。

- 如果插件写对了，就不用管它；如果写错了，可以点开换成另一种写法，也可以自己输入。
- 大部分写法后面都附有例词。看看哪个例词和你句子里的意思一样，就选哪一个。
- 有些写法后面附的是说明。`官方写法`表示当地的官方字表或官方文本是这样写的；`词典写法`表示词典里是这样写的；`通行写法`表示虽然和词典不同，但现在一般都这样写；`意思相同`表示两种写法的意思是一样的。
- 窗口下方还有一些折叠起来的词，它们也可能有误，排得越靠前，越容易出错。如果转换以后只有这一类词，窗口不会自动弹出，你可以点击提示里的按钮来打开。
- 同一个词如果出现了好几次，会一起修改。展开以后，你也可以逐处选择。
- 关掉窗口时，你的修改就会写进笔记，不点`完成`也是一样。如果改错了，撤销一次可以取消这些修改，再撤销一次可以恢复原文。

如果想再核对一遍，可以点右键，选择`核对用字`，里面会列出这次打开 Obsidian 以后，你在这篇笔记里转换过的内容。如果想核对其他的繁体、日文或韩文里的汉字，请先选中那段文字，再打开窗口。转换成简体的内容，在退出 Obsidian 以后就不能再核对了。

插件没有列出来的地方，也有可能出错，所以交稿之前，请把全文再通读一遍。

## 用户词表

你可以把人名、地名和术语加到插件设置的`用户词表`里，插件以后都会按你的写法来转换。添加的时候只需要填一种写法，其他写法会自动补全，你也可以自己修改。同一个词的各种写法，字数要一样。

- 如果一个词要看上下文才知道该怎么写，可以把它设为`每次确认`。这样每次转换以后，它都会出现在`核对用字`里。
- 词表里的词一般不会影响到旁边的词。例如，加入人名“于国强”以后，“作者于国强”会转成“作者于國強”，而“由于国强盛”仍然会转成“由於國強盛”。不过，姓“于”的人名有时会认错，例如“至于国强民富”里的“于”也会被当成姓。加了这样的人名以后，转换完请多看一眼。
- 如果只加入一个字，它只对单独出现的这个字有效，不会影响词语里的字。不过，如果只是同一个字的字形不同，它就会对所有词语生效。例如台湾标准写“裡”，而你加入的是“裏”，那么所有词语都会改用“裏”。
- 在`菜单项`里勾选日本旧字体或韩国汉字以后，用户词表里也会多出对应的一栏。

## 哪些内容不转换

下面这些内容，转换时会保持原样：

- 代码、公式、标签、嵌入内容、链接地址、脚注编号、笔记属性和 HTML 标签。
- Dataview 的字段名（`状态::`）和文献引用标记（`[@张三2020]`）。

链接显示出来的文字会转换，不过点开以后还是原来的那篇笔记。如果把标题和指向它的链接一起选中转换，链接也会自动更新。

如果选中的内容里有笔记属性、没有选完整的内部链接，或者插件识别不了的 Markdown，转换以后，插件会提示你这些部分没有转换。

## 已知局限

- **人名需要逐个检查。** 插件认得一些名人，也能根据上下文认出一部分人名，但认不出来的，就会当成普通词语来转换。经常用到的人名，最好先加进用户词表。
- 古文比现代文更容易出错。
- 插件不会替换各地不同的用词。例如“软件”会转成“軟件”，而不会转成台湾说的“軟體”。如果你希望连用词也一起转换，可以使用 [OpenCC Selection Converter](https://github.com/soizo/obsidian-opencc-selection-converter)。
- 很短、又没有假名的日文，可能会被当成中文，反过来也是一样。选中完整的句子，插件会识别得更准确。
- 韩文里夹着的汉字也会转换，韩文字母则不会改变。
- 有时候字本身没有错，只是电脑字体显示出来的样子不同，例如“辶”上面是一点还是两点。换成当地的字体就可以了。

更详细的说明，请看 [docs/requirements.md](docs/requirements.md)。

## 准确度

没有哪个简繁转换工具能做到完全不出错，所以这里给出实际测试的结果，供你参考。测试的方法是把简体文章转成繁体，再和繁体原文逐字对比，看看每一万字里有几个字不一样。数字越小，说明转换得越准确。表里的 OpenCC 是使用很广泛的开源简繁转换工具，本插件的词表就是在它的基础上修订的。

| 文章 | 本插件 | OpenCC 1.4.2 |
| --- | --- | --- |
| 现代文：台湾教育部《國語辭典簡編本》 | 12.2 | 32.4 |
| 古文引文较多：台湾教育部《重編國語辭典修訂本》 | 38.3 | 56.7 |
| 香港法例 | 30.3 | 48.3 |
| 日常句子：Mozilla 公开语音数据集 [Common Voice](https://commonvoice.mozilla.org/) 里的台湾句子 | 60.9 | 67.1 |

- 和原文不一样，并不一定就是转错了。香港法例的差别，九成以上只是同一个字的字形不同：插件按照香港教育局的《常用字字形表》写“税”，而法例里印的是“稅”。不算这一类的话，本插件是 2.1，OpenCC 是 22.5。日常句子也是这样，有三分之二的差别只是“臺”和“台”：这些句子大多写“台”，而插件按照台湾教育部的标准写“臺”。
- 编制词表的时候，参考过上面的一部分文章。所以在转换你自己的文章时，错误可能会比表里多一些。
- `中国大陆`繁体和日本新字体没有测试数据，因为没有找到可以用来对照的官方文本。

测试的具体方法，以及日本旧字体、韩国汉字和澳门的测试结果，请看[准确度的详细说明](docs/accuracy.md#中文)。

## 依据的标准

插件转换各种字体时，依据的是下面这些标准和资料：

| 转换目标 | 字形标准 | 用字参考 |
| --- | --- | --- |
| 简体 | 《通用规范汉字表》，国务院 2013 年公布，8,105 字 | 《第一批异形词整理表》（GF 1001-2001）、《现代汉语规范词典》 |
| 繁体（中国大陆） | 上表附件 1《规范字与繁体字、异体字对照表》 | 《规范字与繁体字、异体字辨析字典》，林仲湘主编，商务印书馆，2021 年 |
| 繁体（台湾） | 《常用國字標準字體表》，台湾教育部 1982 年公布，4,808 字 | 台湾教育部《重編國語辭典修訂本》《國語辭典簡編本》 |
| 繁体（香港） | 《常用字字形表》，香港教育局 2007 年重排本，4,762 字 | 香港法例中文文本 |
| 繁体（澳门） | 没有查到官方字形表 | 《澳门特别行政区公报》、澳门政府新闻稿 |
| 日本新字体 | 《常用漢字表》，2010 年日本内阁告示，2,136 字；表外字按“人名用漢字”和《表外漢字字体表》 | 日本法令文本（e-Gov） |
| 日本旧字体 | 《常用漢字表》括号里的旧字形，364 字；表外字按《康熙字典》 | 青空文库的旧字体书籍、日本帝国议会会议录 |
| 韩国汉字 | 韩国国家标准 KS X 1001，4,888 字；有多种字形的，优先用“汉文教育用基础汉字”1,800 字的字形 | libhangul 汉字词表、韩国宪法和官报 |

目前没有查到澳门公布过字形标准，所以插件会先按照台湾的写法转换，再根据《澳门特别行政区公报》的习惯做一些调整。例如，“祕書”会改成“秘書”，“平臺”会改成“平台”，“櫃檯”会改成“櫃枱”。

有些字应该怎么写，各方的看法并不一致，例如中国大陆的“克服”和“剋服”、“沖洗”和“衝洗”。插件选择了哪一种写法，理由是什么，都写在[用字说明](docs/standards.md#中文)里。如果期刊有不同的要求，或者你习惯用另一种写法，可以把它加进用户词表。

插件的词表以 [OpenCC](https://github.com/BYVoid/OpenCC) 为基础，在上面修订了约 1.8 万个词和字，每一条修订都列在 [`corrections.tsv`](src/data/corrections.tsv) 里，大多写明了依据哪类资料。全部的资料来源和许可证，请看 [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md)。

## 隐私

所有的转换都在你的电脑上完成。插件不联网，也不收集任何数据，只会修改你转换或核对的那些文字。插件的设置和用户词表，保存在笔记库里本插件的 `data.json` 文件中。

## 反馈

如果发现有转错的字，欢迎告诉我。点击插件设置最下方`反馈转换错误`旁边的按钮，浏览器会打开一张简短的表单，不用登录就可以填写。表单的网址里只带有插件版本和你选择的繁体标准，不会包含笔记内容。

你也可以在 [GitHub](https://github.com/AlcatrazYU/cjk-academic-convert/issues) 上提 issue。那里的内容是公开的，请不要贴出私人笔记。如果你认为插件对某个字的处理不对，请附上你的依据。

## 请我喝杯咖啡

CJK Academic Convert 永久免费。如果它帮你省下了时间，欢迎在 [Ko-fi](https://ko-fi.com/alcatrazyu) 上请我喝杯咖啡。

---

# 日本語

CJK Academic Convert は、漢字を簡体字、繁体字、日本の新字体の間で変換する Obsidian プラグインです。旧字体と韓国の漢字にも対応しています。

文字を選択して右クリックし、変換先を選びます。中国語の「艺术」は、`新字体に変換`で「芸術」、`繁体字に変換`で「藝術」になります。一語でも、数段落でも、ノート全体でも変換できます。

- 繁体字の書き方は、中国大陸、台湾、香港、マカオで少しずつ違います。どれを使うかは設定で選べます。
- 一つの簡体字に複数の繁体字があるときは、文脈から判断します。「头发」（髪）は「頭髮」、「出发」（出発）は「出發」になります。
- 文脈だけでは決められない字は一覧に表示されますので、ご確認ください。
- 人名や専門用語はユーザー辞書に登録でき、以後は登録したとおりに変換されます。
- 変わるのは漢字だけです。リンク先、脚注番号、コード、数式はそのまま残ります。取り消しを一度行えば、元の文章に戻ります。

漢字変換の「どこでもドア」のような存在を目指しています。元の文章がどの字体でも、必要な字体に変換できます。アイコン ![CJK Academic Convert のリボンアイコン](docs/assets/ribbon-icon.svg) も扉の形で、左は繁体字の「門」、右は簡体字の「门」をもとにしています。

![「用字を確認」画面。確認が必要な字の一覧](docs/assets/review-characters-ja.png)

## クイックスタート

1. Obsidian のコミュニティプラグインから CJK Academic Convert をインストールし、有効にします。パソコンの Obsidian 1.13 以降で使えます。
2. 繁体字に変換する場合は、プラグインの設定の`繁体字の標準`で種類を選びます。選び方は[次の節](#字体の選び方)をご覧ください。
3. 編集ビューで変換したい文字を選択し、右クリックして`新字体に変換`や`繁体字に変換`を選びます。ノート全体を変換する場合は、先にすべて選択します。
4. `用字を確認`画面が開いたら、表示された字を確かめ、必要なら直して`完了`をクリックします。

元の文章が簡体字でも繁体字でも、日本語や韓国語の中の漢字でも、そのまま変換できます。混ざっていても構いません。

左側のリボンのアイコン ![CJK Academic Convert のリボンアイコン](docs/assets/ribbon-icon.svg) や、コマンドパレット（「選択範囲を」で検索）からも実行できます。よく使う変換には、Obsidian の設定でホットキーを割り当てられます。

旧字体と韓国の漢字は、初期設定ではメニューに表示されません。使う場合は、プラグインの設定の`メニューの項目`で選んでください。

ノート全体を変換する前に、一つご注意ください。見出しの漢字が変わると、ほかのノートからその見出しへのリンク（`[[ノート#历史]]` など）が切れ、手動で直す必要があります。変換後の通知に、切れたリンクの件数と、そのリンクがあるノートの一覧が表示されます。ノート名をクリックすると、そのノートが開き、リンクの位置に移動します。直したリンクは一覧から消えます。通知を閉じたあとも、ノートで右クリックして`リンク切れ`を選べば、もう一度表示できます。一覧は Obsidian を終了するまで残ります。

## 字体の選び方

原稿を投稿・発表する地域に合わせて、対応する字体の標準を選べます。たとえば、台湾の学術誌に投稿する場合は`台湾`、中国大陸で繁体字の本を出版する場合は`中国大陸`を選びます。学術誌や大学が用字を定めている場合は、その規定に従ってください。

それぞれの字体が準拠する公的な標準は、後の[準拠する標準](#準拠する標準)にまとめています。

よく使う語を例に、地域ごとの書き方を比べてみます。

| 簡体字 | 中国大陸（繁体字） | 台湾 | 香港 | マカオ | 日本（新字体） | 日本（旧字体） | 韓国（漢字） |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 因为（なぜなら） | 因爲 | 因為 | 因為 | 因為 | 因為 | 因爲 | 因爲 |
| 这里（ここ） | 這裏 | 這裡 | 這裏 | 這裡 | 這裏 | 這裏 | 這裏 |
| 群众（大衆） | 群衆 | 群眾 | 羣眾 | 群眾 | 群衆 | 群衆 | 群衆 |
| 说明（説明） | 説明 | 說明 | 説明 | 說明 | 説明 | 說明 | 說明 |
| 线索（手がかり） | 綫索 | 線索 | 線索 | 線索 | 線索 | 線索 | 線索 |
| 计划（計画） | 計劃 | 計畫 | 計劃 | 計劃 | 計画 | 計畫 | 計劃 |
| 艺术（芸術） | 藝術 | 藝術 | 藝術 | 藝術 | 芸術 | 藝術 | 藝術 |
| 教育 | 教育 | 教育 | 教育 | 教育 | 教育 | 敎育 | 敎育 |

この中には、日本語や韓国語では使わない語もあります。

**初期設定は`中国大陸`です。** 台湾、香港、マカオ向けの文章では、先に設定を変えてください。そのままでは「因为」が「因爲」に、「线索」が「綫索」になります。間違えて変換したときは、取り消して設定を変え、もう一度変換してください。

`中国大陸`では、「於」と「決」にもご注意ください。本プラグインは「关于」「决定」を「關於」「決定」に変換しますが、中国の公的な字表にはこの二字についての明確な定めがなく、「于」「决」のまま使う出版物もあります。投稿の前に執筆要領をご確認ください。

## 用字の確認

どの字を使うかが文脈から決められないときは、最も可能性の高い字で変換し、その箇所を`用字を確認`画面に表示します。

- 正しければ、そのままで構いません。違っていれば、クリックして別の表記を選ぶか、直接入力します。
- 多くの表記には、その字を使う語の例が付いています。文の意味に合う例の方を選んでください。
- 例の代わりに説明が付く表記もあります。`標準的な表記`はその地域の公的な字表や文書の表記、`辞典の表記`は辞典の表記、`一般的な表記`は辞典とは違うものの広く使われている表記、`同義`は意味が同じ表記です。
- そのほかの誤りかもしれない語は、可能性の高い順に、下に折りたたまれています。この種の語しかないときは画面が自動では開かないので、通知のボタンから開いてください。
- 同じ語が何度も出てくる場合は、まとめて変わります。展開すると、箇所ごとに選べます。
- 画面を閉じると、`完了`を押さなくても変更がノートに書き込まれます。取り消しを一度行うと変更前に、もう一度行うと元の文章に戻ります。

あとで確認し直すには、右クリックして`用字を確認`を選びます。Obsidian を起動してから、このノートで変換した部分が表示されます。ほかの繁体字や日本語の文章、韓国語の中の漢字を確認するときは、先に選択してください。簡体字に変換した文章は、Obsidian を終了すると確認できなくなります。

表示されない箇所にも誤りがあるかもしれません。提出する前に、全体を読み直してください。

## ユーザー辞書

人名、地名、専門用語をプラグインの設定の`ユーザー辞書`に登録すると、いつも登録したとおりに変換されます。一つの表記を入力すれば残りは自動で補完され、あとから直せます。文字数は、どの表記も同じにしてください。

- 文によって書き方が変わる語は、`毎回確認`に設定できます。変換のたびに`用字を確認`に表示されます。
- 登録した語は、ふつう隣の語には影響しません。人名「于国强」を登録すると、「作者于国强」（著者の于国強）は「作者于國強」になりますが、「由于国强盛」（国が強く盛んなので）は「由於國強盛」のままです。ただし、「于」で始まる人名は、人名でない箇所で認識されることがあります。たとえば「至于国强民富」（国が強く民が豊かなことについては）の「于」も、姓とみなされます。こうした人名を登録したときは、変換後に目を通してください。
- 一字だけ登録した場合は、その字が単独で使われている箇所にだけ適用されます。ただし、同じ字の形違いは例外です。台湾の標準は「裡」ですが、「裏」と登録すると、すべての語で「裏」になります。
- `メニューの項目`で旧字体や韓国の漢字を選ぶと、辞書にもその欄が加わります。

## 変換しない部分

次の部分は、変換してもそのまま残ります。

- コード、数式、タグ、埋め込み、リンク先、脚注番号、プロパティ、HTML タグ
- Dataview のフィールド名（`状态::`）と引用キー（`[@张三2020]`）

リンクの表示文字は変換されますが、開くノートは変わりません。見出しと、その見出しへのリンクを一緒に変換すると、リンクも更新されます。

選択範囲にプロパティ、途中までしか選択していない内部リンク、認識できない Markdown があると、変換しなかったことを通知でお知らせします。

## 既知の制限

- **人名は一つずつ確かめてください。** 一部の著名人と、文脈から人名と分かる名前は認識しますが、それ以外はふつうの語として変換します。よく使う人名は、先にユーザー辞書に登録しておくと安心です。
- 漢文は現代文より誤りが多くなります。
- 地域ごとの言葉の違いは変換しません。「软件」（ソフトウェア）は「軟件」になり、台湾で使う「軟體」にはなりません。言葉も変えたい場合は、[OpenCC Selection Converter](https://github.com/soizo/obsidian-opencc-selection-converter) をお使いください。
- 仮名を含まない短い日本語は、中国語と判定されることがあります。逆の場合もあります。文ごと選択すると、判定が確実になります。
- 韓国語の文章に含まれる漢字も変換されます。ハングルは変わりません。
- 字は合っていても、フォントの違いで形が少し違って見えることがあります（「辶」の点の数など）。その地域向けのフォントをお使いください。

詳しくは [docs/requirements.md](docs/requirements.md)（中国語）をご覧ください。

## 精度

誤りがまったくない変換ツールはありませんので、参考として実際に測った結果を載せます。簡体字の文章を繁体字に変換し、繁体字の原文と一字ずつ比べて、1 万字あたり何字違うかを数えたものです。数値が小さいほど正確に変換できています。表の OpenCC は広く使われているオープンソースの変換ツールで、本プラグインの変換表の基になっています。

| 文書 | 本プラグイン | OpenCC 1.4.2 |
| --- | --- | --- |
| 現代文：台湾教育部『國語辭典簡編本』 | 12.2 | 32.4 |
| 漢文の引用が多い文書：台湾教育部『重編國語辭典修訂本』 | 38.3 | 56.7 |
| 香港の法令 | 30.3 | 48.3 |
| 日常の文：Mozilla の公開音声データセット [Common Voice](https://commonvoice.mozilla.org/) にある台湾の文 | 60.9 | 67.1 |

- 原文との違いが、すべて誤りとは限りません。香港の法令では、違いの九割以上が、同じ字の形の違いです。本プラグインは香港教育局の「常用字字形表」に従って「税」と書きますが、法令では「稅」と印刷されています。これを除くと、本プラグインは 2.1、OpenCC は 22.5 です。日常の文でも、違いの三分の二が「臺」と「台」だけです。原文の多くは「台」ですが、本プラグインは台湾教育部の標準に従って「臺」と書きます。
- 変換表を作るときに上の文書の一部を使ったため、ご自身の文章では誤りがこれより多くなることがあります。
- `中国大陸`の繁体字と日本の新字体は、比べられる公的な文書が見つからず、数値がありません。

測定方法と、旧字体、韓国の漢字、マカオの結果は、[精度の詳細](docs/accuracy.md#日本語)をご覧ください。

## 準拠する標準

本プラグインは、字体ごとに次の標準と資料に準拠しています。

| 変換先 | 字体の標準 | 用字の参考資料 |
| --- | --- | --- |
| 簡体字 | 「通用规范汉字表」（中国国務院、2013 年、8,105 字） | 『第一批异形词整理表』（GF 1001-2001、表記が複数ある語の国の一覧）、『现代汉语规范词典』 |
| 繁体字（中国大陸） | 同表の付属資料 1「规范字与繁体字、异体字对照表」 | 『规范字与繁体字、异体字辨析字典』（林仲湘主編、商務印書館、2021 年） |
| 繁体字（台湾） | 「常用國字標準字體表」（台湾教育部、1982 年、4,808 字） | 台湾教育部『重編國語辭典修訂本』『國語辭典簡編本』 |
| 繁体字（香港） | 「常用字字形表」（香港教育局、2007 年重排本、4,762 字） | 香港の法令の中国語版 |
| 繁体字（マカオ） | 公的な字形表は見つかっていません | マカオ政府公報、政府の報道発表 |
| 日本の新字体 | 「常用漢字表」（2010 年内閣告示、2,136 字）。表外の字は「人名用漢字」と「表外漢字字体表」 | 日本の法令（e-Gov 法令検索） |
| 日本の旧字体 | 「常用漢字表」の括弧内に示された、いわゆる康熙字典体（364 字）。表外の字は『康熙字典』 | 旧字体の書籍（青空文庫）、帝国議会会議録 |
| 韓国の漢字 | 韓国の国家規格 KS X 1001（4,888 字）。複数の字形がある場合は「漢文教育用基礎漢字」1,800 字の字形を優先 | libhangul の漢字語リスト、韓国の歴代憲法と官報 |

マカオが字体の標準を公布した記録は、今のところ見つかっていません。そのため、まず台湾の書き方で変換し、それをマカオ政府公報の慣用に合わせて直します。たとえば「祕書」は「秘書」、「平臺」は「平台」、「櫃檯」は「櫃枱」になります。

資料によって書き方が分かれる字もあります。中国大陸の「克服」と「剋服」、「沖洗」と「衝洗」などです。本プラグインがどちらを採るか、その理由は[用字についての説明](docs/standards.md#日本語)にまとめています。投稿規定などで別の書き方が必要なら、ユーザー辞書に登録してください。

変換表は [OpenCC](https://github.com/BYVoid/OpenCC) を基に、約 18,000 の語と字を修正したものです。修正はすべて [`corrections.tsv`](src/data/corrections.tsv) に載せてあり、その多くに、どのような資料に基づくかも記しています。出典とライセンスの一覧は [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) にあります。

## プライバシー

変換はすべてお使いのパソコンの中で行われます。プラグインは通信もデータの収集も行わず、変更するのは変換または確認した文章だけです。設定とユーザー辞書は、保管庫内にある本プラグインの `data.json` に保存されます。

## フィードバック

変換の誤りを見つけたら、プラグインの設定のいちばん下にある`変換の誤りを報告`のボタンをクリックしてください。ブラウザで短いフォームが開きます。ログインは不要です。アドレスに含まれるのはプラグインのバージョンと選択中の繁体字の標準だけで、ノートの内容は含まれません。

[GitHub](https://github.com/AlcatrazYU/cjk-academic-convert/issues) の issue でも受け付けています。日本語で構いません。issue は誰でも読めるため、私的なノートの内容は貼り付けないでください。字の扱いについてのご指摘には、根拠となる資料を添えていただけると助かります。

## 開発を応援する

CJK Academic Convert は無料で、今後も無料で提供します。お役に立ちましたら、[Ko-fi](https://ko-fi.com/alcatrazyu) でコーヒー一杯分のご支援をいただけると幸いです。

---

# 한국어

CJK Academic Convert는 한자를 간체자, 번체자, 일본 한자, 한국 한자로 바꾸어 주는 Obsidian 플러그인입니다.

텍스트를 선택하고 마우스 오른쪽 버튼을 클릭한 뒤 `번체자로 변환`을 고르면 "艺术"(예술)이 "藝術"로 바뀝니다. 단어 하나, 몇 단락, 노트 전체 모두 변환할 수 있습니다.

- 번체자는 중국 대륙, 대만, 홍콩, 마카오에서 쓰는 법이 조금씩 다릅니다. 어느 것을 쓸지 설정에서 고를 수 있습니다.
- 간체자 하나가 여러 번체자에 해당하면 문맥을 보고 정합니다. "头发"(머리카락)는 "頭髮", "出发"(출발)는 "出發"이 됩니다.
- 문맥만으로 정할 수 없는 글자는 목록으로 보여 주므로 직접 확인할 수 있습니다.
- 인명과 전문 용어는 사용자 사전에 등록해 두면 늘 등록한 대로 변환됩니다.
- 한자만 바뀝니다. 한글, 링크 주소, 각주 번호, 코드, 수식은 그대로입니다. 실행 취소를 한 번 하면 원문으로 돌아갑니다.

이 플러그인은 한자 변환의 "어디로든 문"을 꿈꿉니다. 원문이 어떤 자체이든 필요한 자체로 바꿀 수 있습니다. 아이콘 ![CJK Academic Convert 리본 아이콘](docs/assets/ribbon-icon.svg)도 문 모양이며, 왼쪽은 번체자 "門", 오른쪽은 간체자 "门"에서 따왔습니다.

!["한자 표기 확인" 창. 확인할 글자가 표시됩니다](docs/assets/review-characters-ko.png)

## 빠른 시작

1. Obsidian의 커뮤니티 플러그인에서 CJK Academic Convert를 설치하고 활성화합니다. 컴퓨터의 Obsidian 1.13 이상에서 쓸 수 있습니다.
2. 번체자로 바꾸려면 플러그인 설정의 `번체자 표준`에서 지역을 고릅니다. 무엇을 고를지 모르겠으면 [다음 절](#자체-고르기)을 보세요. 한국 한자로 바꾸려면 `메뉴 항목`에서 `한국 한자`를 선택합니다.
3. 편집 화면에서 텍스트를 선택하고 마우스 오른쪽 버튼을 클릭한 뒤 `번체자로 변환`이나 `한국 한자로 변환`을 고릅니다. 노트 전체를 바꾸려면 먼저 전체를 선택하세요.
4. `한자 표기 확인` 창이 열리면 표시된 글자를 확인하고, 틀린 것이 있으면 고친 뒤 `완료`를 클릭합니다.

원문이 간체자든 번체자든, 일본어나 한국어 속의 한자든 바로 변환할 수 있습니다. 섞여 있어도 됩니다.

왼쪽 리본의 아이콘 ![CJK Academic Convert 리본 아이콘](docs/assets/ribbon-icon.svg)을 클릭하거나 명령어 팔레트에서 "선택한 텍스트를"을 검색해도 됩니다. 자주 쓰는 변환에는 Obsidian 설정에서 단축키를 지정할 수 있습니다.

`일본 신자체`는 오늘날 일본에서 쓰는 한자("芸術"), `일본 구자체`는 제2차 세계 대전 뒤의 한자 개혁 이전에 쓰던 한자("藝術")입니다. 구자체도 `메뉴 항목`에서 선택해야 메뉴에 나타납니다.

노트 전체를 변환하기 전에 알아 두세요. 제목의 한자가 바뀌면 다른 노트에서 그 제목으로 연결한 링크(`[[노트#历史]]` 등)가 끊어져 직접 고쳐야 합니다. 변환이 끝나면 끊어진 링크의 수와 그 링크가 있는 노트의 목록이 알림에 표시됩니다. 노트 이름을 클릭하면 그 노트가 열리고 링크가 있는 곳으로 이동합니다. 고친 링크는 목록에서 사라집니다. 알림을 닫은 뒤에도 노트에서 마우스 오른쪽 버튼을 클릭하고 `끊어진 링크`를 선택하면 다시 볼 수 있습니다. 목록은 Obsidian을 종료할 때까지 유지됩니다.

## 자체 고르기

글을 투고하거나 발표할 지역에 맞추어 해당하는 자체 표준을 고르면 됩니다. 예를 들어 대만 학술지에 투고한다면 `대만`을, 중국 대륙에서 번체자로 책을 펴낸다면 `중국 대륙`을 고르면 됩니다. 학술지나 학교에 표기 규정이 따로 있으면 그 규정을 따르세요.

각 자체가 따르는 공식 표준은 아래 [따르는 표준](#따르는-표준)에 정리했습니다.

자주 쓰는 단어로 지역마다 어떻게 쓰는지 비교해 보겠습니다.

| 간체자 | 중국 대륙(번체자) | 대만 | 홍콩 | 마카오 | 일본(신자체) | 일본(구자체) | 한국(한자) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 因为(왜냐하면) | 因爲 | 因為 | 因為 | 因為 | 因為 | 因爲 | 因爲 |
| 这里(여기) | 這裏 | 這裡 | 這裏 | 這裡 | 這裏 | 這裏 | 這裏 |
| 群众(군중) | 群衆 | 群眾 | 羣眾 | 群眾 | 群衆 | 群衆 | 群衆 |
| 说明(설명) | 説明 | 說明 | 説明 | 說明 | 説明 | 說明 | 說明 |
| 线索(단서) | 綫索 | 線索 | 線索 | 線索 | 線索 | 線索 | 線索 |
| 计划(계획) | 計劃 | 計畫 | 計劃 | 計劃 | 計画 | 計畫 | 計劃 |
| 艺术(예술) | 藝術 | 藝術 | 藝術 | 藝術 | 芸術 | 藝術 | 藝術 |
| 教育(교육) | 教育 | 教育 | 教育 | 教育 | 教育 | 敎育 | 敎育 |

이 가운데에는 일본어나 한국어에서 쓰지 않는 단어도 있습니다.

**기본 설정은 `중국 대륙`입니다.** 대만, 홍콩, 마카오에 낼 글이라면 먼저 설정을 바꾸세요. 그대로 두면 "因为"가 "因爲"로, "线索"가 "綫索"로 바뀝니다. 잘못 변환했으면 실행 취소를 하고 설정을 바꾼 뒤 다시 변환하세요.

`중국 대륙`을 고를 때는 "於"와 "決"도 살펴보세요. 이 플러그인은 "关于", "决定"을 "關於", "決定"으로 바꾸지만, 중국의 공식 글자표에는 이 두 글자에 대한 명확한 규정이 없어 "于", "决"을 그대로 쓰는 간행물도 있습니다. 투고하기 전에 학술지의 규정을 확인하세요.

## 한자 표기 확인

문맥만으로 어느 글자를 쓸지 정할 수 없으면 가능성이 가장 높은 글자로 바꾼 뒤 그곳을 `한자 표기 확인` 창에 표시합니다.

- 맞으면 그대로 두세요. 틀리면 클릭해서 다른 표기를 고르거나 직접 입력합니다.
- 대부분의 표기에는 그 한자를 쓰는 단어가 예로 붙어 있습니다. 문장의 뜻과 맞는 예가 있는 쪽을 고르세요.
- 예 대신 설명이 붙은 표기도 있습니다. `표준 표기`는 그 지역의 공식 글자표나 공식 문서의 표기, `사전 표기`는 사전의 표기, `통용 표기`는 사전과 다르지만 널리 쓰는 표기, `같은 뜻`은 뜻이 같은 표기입니다.
- 그 밖에 틀렸을 수도 있는 단어는 가능성이 높은 순서로 아래에 접혀 있습니다. 이런 단어만 있으면 창이 저절로 열리지 않으므로 알림의 버튼으로 여세요.
- 같은 단어가 여러 번 나오면 한꺼번에 바뀝니다. 펼치면 곳마다 따로 고를 수 있습니다.
- 창을 닫으면 `완료`를 누르지 않아도 고친 내용이 노트에 저장됩니다. 실행 취소를 한 번 하면 고치기 전으로, 한 번 더 하면 원문으로 돌아갑니다.

나중에 다시 확인하려면 마우스 오른쪽 버튼을 클릭하고 `한자 표기 확인`을 고르세요. Obsidian을 연 뒤 이 노트에서 변환한 내용이 나옵니다. 그 밖의 번체자나 일본어 텍스트, 한국어 속의 한자는 먼저 선택하세요. 간체자로 변환한 텍스트는 Obsidian을 종료하면 더 이상 확인할 수 없습니다.

목록에 없는 곳에도 오류가 있을 수 있으니 제출하기 전에 글 전체를 다시 읽어 보세요.

## 사용자 사전

인명, 지명, 전문 용어를 플러그인 설정의 `사용자 사전`에 등록하면 늘 등록한 대로 변환됩니다. 한 가지 표기를 입력하면 나머지는 자동으로 채워지며, 고칠 수도 있습니다. 모든 표기의 글자 수는 같아야 합니다.

- 문장에 따라 표기가 달라지는 단어는 `매번 확인`으로 설정하세요. 변환할 때마다 `한자 표기 확인`에 나옵니다.
- 등록한 단어는 보통 옆에 있는 단어에 영향을 주지 않습니다. 인명 "于国强"(위궈창)을 등록하면 "作者于国强"(저자 위궈창)은 "作者于國強"이 되지만, "由于国强盛"(나라가 강성하기 때문에)은 그대로 "由於國強盛"이 됩니다. 다만 "于"로 시작하는 인명은 이름이 아닌 곳에서 인식될 때가 있습니다. 예를 들어 "至于国强民富"(나라가 강하고 백성이 부유한 것에 관해서는)의 "于"도 성으로 봅니다. 이런 이름을 등록했다면 변환한 뒤 한번 살펴보세요.
- 한 글자만 등록하면 그 글자가 홀로 쓰인 곳에만 적용됩니다. 다만 같은 글자의 다른 모양이면 예외입니다. 대만 표준은 "裡"이지만 "裏"를 등록하면 모든 단어에 "裏"를 씁니다.
- `메뉴 항목`에서 일본 구자체나 한국 한자를 선택하면 사전에도 해당 칸이 생깁니다.

## 변환하지 않는 내용

다음 내용은 변환해도 그대로 남습니다.

- 코드, 수식, 태그, 임베드, 링크 주소, 각주 번호, 속성, HTML 태그
- Dataview의 필드 이름(`状态::`)과 인용 키(`[@张三2020]`)

링크에 표시되는 텍스트는 변환되지만 열리는 노트는 그대로입니다. 제목과 그 제목으로 연결한 링크를 함께 변환하면 링크도 바뀝니다.

선택한 내용에 속성, 일부만 선택한 내부 링크, 인식할 수 없는 Markdown이 있으면 그 부분은 변환하지 않았다고 알림으로 알려 줍니다.

## 알려진 한계

- **인명은 하나하나 확인하세요.** 일부 유명인과 문맥에서 인명임을 알 수 있는 이름은 알아보지만, 나머지는 일반 단어로 보고 변환합니다. 자주 쓰는 이름은 사용자 사전에 등록해 두는 것이 좋습니다.
- 한문은 현대 중국어보다 오류가 많습니다.
- 지역마다 다른 단어는 바꾸지 않습니다. "软件"(소프트웨어)은 "軟件"이 되며, 대만에서 쓰는 "軟體"로 바뀌지 않습니다. 단어까지 바꾸려면 [OpenCC Selection Converter](https://github.com/soizo/obsidian-opencc-selection-converter)를 쓰세요.
- 가나가 없는 아주 짧은 일본어는 중국어로 판별될 수 있고, 그 반대도 마찬가지입니다. 문장 전체를 선택하면 더 정확합니다.
- 한글은 바뀌지 않지만, 한국어 글에 섞인 한자는 선택 범위에 있으면 바뀝니다(예: 대만 표준에서 "硏究"는 "研究"). 그대로 두려는 한자는 선택하지 마세요.
- 글자는 맞는데 글꼴 때문에 조금 달라 보일 때도 있습니다("辶"의 점 개수 등). 그 지역용 글꼴을 사용하세요.

자세한 내용은 [docs/requirements.md](docs/requirements.md)(중국어)에 있습니다.

## 정확도

오류가 전혀 없는 변환 도구는 없으므로, 참고하실 수 있도록 실제로 시험한 결과를 싣습니다. 간체자 글을 번체자로 바꾼 뒤 번체자 원문과 한 글자씩 비교해 1만 자에 몇 자가 다른지 센 것입니다. 숫자가 작을수록 정확합니다. 표에 있는 OpenCC는 널리 쓰이는 오픈 소스 변환 도구이며, 이 플러그인의 변환 표도 이를 바탕으로 합니다.

| 문서 | 이 플러그인 | OpenCC 1.4.2 |
| --- | --- | --- |
| 현대 중국어: 대만 교육부 《國語辭典簡編本》 | 12.2 | 32.4 |
| 한문 인용이 많은 문서: 대만 교육부 《重編國語辭典修訂本》 | 38.3 | 56.7 |
| 홍콩 법령 | 30.3 | 48.3 |
| 일상 문장: Mozilla의 공개 음성 데이터셋 [Common Voice](https://commonvoice.mozilla.org/)에 실린 대만 문장 | 60.9 | 67.1 |

- 원문과 다르다고 모두 오류는 아닙니다. 홍콩 법령에서는 다른 글자의 90% 이상이 같은 글자의 모양 차이입니다. 이 플러그인은 홍콩 교육국 《常用字字形表》에 따라 "税"로 쓰지만, 법령에는 "稅"로 인쇄되어 있습니다. 이를 빼면 이 플러그인은 2.1, OpenCC는 22.5입니다. 일상 문장에서도 다른 글자의 3분의 2는 "臺"와 "台"뿐입니다. 원문은 대부분 "台"이지만, 이 플러그인은 대만 교육부 표준에 따라 "臺"로 씁니다.
- 변환 표를 만들 때 위 문서의 일부를 사용했으므로, 직접 쓰신 글에서는 오류가 더 많을 수 있습니다.
- `중국 대륙` 번체자와 일본 신자체는 비교할 만한 공식 문서를 찾지 못해 수치가 없습니다.
- 한국 한자는 1896년부터 1942년까지의 한국 잡지를 간체자로 바꾸었다가 되돌려 시험했습니다. 1만 자에 12.7자가 다른 한자로 바뀌었습니다(같은 글자의 모양 차이는 제외).

측정 방법과 일본 구자체, 마카오의 결과는 [정확도 자세히 보기](docs/accuracy.md#한국어)에 있습니다.

## 따르는 표준

이 플러그인은 자체마다 다음 표준과 자료를 따릅니다.

| 변환 대상 | 자형 표준 | 용례 참고 자료 |
| --- | --- | --- |
| 간체자 | 《通用规范汉字表》(통용규범한자표), 중국 국무원, 2013년, 8,105자 | 《第一批异形词整理表》(GF 1001-2001, 표기가 둘 이상인 단어를 정리한 국가 목록), 《现代汉语规范词典》 |
| 번체자(중국 대륙) | 같은 표의 부록 1 《规范字与繁体字、异体字对照表》 | 《规范字与繁体字、异体字辨析字典》, 린중샹 주편, 상무인서관, 2021년 |
| 번체자(대만) | 《常用國字標準字體表》(상용국자표준자체표), 대만 교육부, 1982년, 4,808자 | 대만 교육부 《重編國語辭典修訂本》, 《國語辭典簡編本》 |
| 번체자(홍콩) | 《常用字字形表》(상용자자형표), 홍콩 교육국, 2007년판, 4,762자 | 홍콩 법령의 중국어판 |
| 번체자(마카오) | 공식 자형표를 찾지 못함 | 마카오 정부 공보와 정부 보도 자료 |
| 일본 신자체 | 「常用漢字表」(상용한자표), 2010년, 2,136자. 표에 없는 한자는 「人名用漢字」(인명용 한자)와 「表外漢字字体表」(표외한자자체표) | 일본 법령(e-Gov) |
| 일본 구자체 | 「常用漢字表」의 괄호 안에 있는 옛 자형, 364자. 표에 없는 한자는 『강희자전』 | 구자체 책(아오조라 문고)과 제국의회 회의록 |
| 한국 한자 | 국가 표준 KS X 1001의 한자, 4,888자. 자형이 여럿이면 한문 교육용 기초 한자 1,800자의 자형을 우선함 | libhangul의 한자어 목록, 역대 대한민국 헌법과 관보 |

마카오가 자형 표준을 공포한 기록은 아직 찾지 못했습니다. 그래서 먼저 대만 표기로 바꾼 뒤 마카오 정부 공보의 관례에 맞추어 고칩니다. 예를 들어 "祕書"는 "秘書", "平臺"는 "平台", "櫃檯"는 "櫃枱"이 됩니다.

자료마다 표기가 다른 글자도 있습니다. 중국 대륙의 "克服"과 "剋服", "沖洗"와 "衝洗"가 그런 예입니다. 이 플러그인이 무엇을 따르고 왜 그런지는 [표기 설명](docs/standards.md#한국어)에 있습니다. 투고 규정에서 다른 표기를 요구하거나 선호하는 표기가 있으면 사용자 사전에 등록하세요.

변환 표는 [OpenCC](https://github.com/BYVoid/OpenCC)를 바탕으로 단어와 글자 약 18,000개를 고친 것입니다. 고친 내용은 모두 [`corrections.tsv`](src/data/corrections.tsv)에 있으며, 대부분 어떤 자료를 근거로 했는지도 적혀 있습니다. 출처와 라이선스는 모두 [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md)에 있습니다.

## 개인정보 보호

변환은 모두 사용자의 컴퓨터에서 이루어집니다. 플러그인은 네트워크에 접속하거나 데이터를 수집하지 않으며, 변환하거나 확인한 텍스트만 바꿉니다. 설정과 사용자 사전은 보관함 안에 있는 이 플러그인의 `data.json` 파일에 저장됩니다.

## 피드백

잘못 변환된 글자를 발견하면 플러그인 설정의 맨 아래에 있는 `변환 오류 알리기` 옆의 버튼을 클릭해 주세요. 브라우저에 짧은 양식이 열리며 로그인할 필요가 없습니다. 주소에는 플러그인 버전과 선택한 번체자 표준만 들어 있고 노트 내용은 들어 있지 않습니다.

[GitHub](https://github.com/AlcatrazYU/cjk-academic-convert/issues)에 이슈로 남기셔도 됩니다. 한국어로 쓰셔도 됩니다. 이슈는 누구나 볼 수 있으니 개인적인 노트 내용은 붙여 넣지 마세요. 글자 처리가 잘못되었다고 생각하시면 근거 자료를 함께 알려 주세요.

## 후원

CJK Academic Convert는 무료이며 앞으로도 무료입니다. 도움이 되었다면 [Ko-fi](https://ko-fi.com/alcatrazyu)에서 커피 한 잔으로 응원해 주세요.

---

## License

CJK Academic Convert is released under the [MIT License](LICENSE). The word tables and the sources they were made from keep their own licenses: see [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).
