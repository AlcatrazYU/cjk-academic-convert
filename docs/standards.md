# Notes on Usage

English | [中文](#中文) | [日本語](#日本語) | [한국어](#한국어)

This page explains how the plugin writes each script, what it does where sources disagree, and where its word tables come from. The standards are listed in the [README](../README.md#standards).

## General Rules

- If a character is in the official list, the plugin writes it as the list does. If it is not, the plugin writes it as is customary in the region.
- An official list does not say which character a word needs, for example whether furniture is 家具 or 傢俱. For this the plugin follows the dictionaries and official texts of the region. Where those of Mainland China and Japan do not settle a word, it also refers to official texts from Taiwan and Hong Kong.
- A word has the same meaning for every target and is then written as each region writes it. 复习 (review) is 復習 in Mainland China and Japan, and 複習 in Taiwan, Hong Kong and Macao.

## Simplified Chinese

- **座標 and 螢幕.** The plugin changes characters, not vocabulary. A few words, however, have the same meaning and sound in Taiwan and Mainland China and differ only in one character. For these it writes the Mainland form: 坐标 and 荧幕, as in the dictionary 《现代汉语规范词典》.
- **帳.** This becomes 账 where it is about money, and 帐 where it is a tent or a curtain: 货款先入账, 走进帐篷. This follows the national list 《第一批异形词整理表》 (GF 1001-2001).

## Mainland China

- **决, 减 and 群.** The official table does not say how such characters are written in a Traditional text. If Taiwan and Hong Kong agree, the plugin writes what they write (決, 減). If they differ, it keeps the character used in Mainland China today, such as 群 (群 in Taiwan, 羣 in Hong Kong). This is the plugin's own rule.
- **冲.** The official table gives 衝 as its traditional form. The plugin writes one of two characters by meaning: 衝 for clashing, charging and thoroughfares (衝突, 衝鋒, 要衝), and 沖 for rinsing, for pouring water, and in the names of people and places (沖洗, 沖茶, 林沖). 沖 is not in the State Council's table of 2013, but it is in the national guidance standard of 2021 for printing in Traditional characters, 《古籍印刷通用字规范字形表》 (GB/Z 40637-2021). That standard does not say which words take it; for this the plugin follows the usage of Taiwan and Hong Kong.
- **克服, 积累 and 制宪.** The dictionary 《规范字与繁体字、异体字辨析字典》 has 剋服, 積纍 and 製憲. The plugin writes the more common 克服, 積累 and 制憲, and offers the dictionary's forms in the `Review characters` window. In 剋制 (restrain) and 剋扣 (withhold) it follows the dictionary.
- **只 and 才.** For "only" and "just now" the plugin writes 衹 and 纔 (我衹要一杯水, 剛纔), the traditional forms in the official table. 才 stays in words such as 人才.

## Taiwan

The plugin was checked against the 4,808 characters of 《常用國字標準字體表》. Characters outside this list, including those in the Ministry's second list, 《次常用國字標準字體表》, were not checked one by one, and a few may differ from the Ministry's form.

## Hong Kong

The Education Bureau's list and the printed laws of Hong Kong differ in some characters. The plugin follows the list and writes 祕書, 説明, 税, 户 and 閲, where the laws have 秘書, 說明, 稅, 戶 and 閱. If you want the forms used in the laws, you can add the single characters 秘, 說, 稅, 戶 and 閱 to the user dictionary one by one, and they will then be used in every word.

## Macao

No standard for character forms published by Macao has been found so far. The plugin therefore converts to Taiwan's forms first and then adjusts them to the usage of Macao's Official Gazette:

- Words that the gazette usually writes differently, such as 秘書, 平台 and 櫃枱 (祕書, 平臺 and 櫃檯 in Taiwan), and 公佈, 註冊, 僱員, 計劃, 每周 and 准照.
- Where the gazette writes a word in two ways, the plugin uses the more frequent one and lists the other in `Review characters`.

## Japanese Shinjitai

The Jōyō Kanji Table prints 𠮟 in 𠮟責. The plugin writes the usual 叱: the notes to the table allow the two to be treated as one character.

## Japanese Kyujitai

- The plugin converts only the kanji and does not change the kana spelling.
- Some words were once written with a different kanji: 編集 was 編輯 before the war. The plugin usually leaves these as they are and lists the earlier spelling in `Review characters`, if you select the word within its sentence. Only a few are changed directly, such as 台風 to 颱風 and 画期的 to 劃期的.
- Where one kanji of today stands for several older ones, the word decides: 弁 is 辯 in 弁護士, 辨 in 弁当 and 瓣 in 花弁.
- The official table has 鬭. The plugin writes 鬪, as most printed texts of the time do.
- About 60 of the older forms, among them those of 者, 社, 海, 都, 神 and 福, are compatibility characters in Unicode. Some apps turn them back into today's forms.

## Korean Hanja

The plugin writes words with the hanja that Korean uses. For example, 预算 becomes 豫算, and 教育 becomes 敎育. It does not translate the text, and it never turns hangul into hanja.

## Word Tables

The tables are based mainly on [OpenCC](https://github.com/BYVoid/OpenCC), together with several other public sources. The characters in the official standards were checked one by one, and about 18,000 words and characters were revised. All of these are in [`corrections.tsv`](../src/data/corrections.tsv), most of them with the kind of source or the meaning that decided the form; about one row in ten has no note. All sources and licenses are listed in [THIRD_PARTY_LICENSES.md](../THIRD_PARTY_LICENSES.md).

The `main.js` in a release is a little under 3 MB, nearly all of it compressed word tables. `npm run build:plugin` makes the same file from the sources in this repository.

Scholars and publishers disagree on some characters. The plugin follows the documents above and does not try to settle those questions. If you think it has misread one of them, please [tell us on GitHub](https://github.com/AlcatrazYU/cjk-academic-convert/issues) and name your source.

---

# 中文

这一页说明各种字体具体怎么写、有分歧的字怎么取舍，以及词表的来源。标准的名称见 [README](../README.md#依据的标准)。

## 基本做法

- 如果一个字收在官方字表里，插件就按字表的字形来写；如果没有收录，就按当地通行的字形来写。
- 字表并不规定哪个词要用哪个字，例如应该写“家具”还是“傢俱”。遇到这类问题，插件会参考当地的词典和官方文本。如果中国大陆和日本的资料不够，再参考台湾和香港的官方文本。
- 同一个词不管转成哪种字体，都按同一个意思来理解，再按照当地的习惯来写。例如“复习”，中国大陆和日本写“復習”，台湾、香港、澳门写“複習”。

## 简体

- **“座標”“螢幕”**：插件只换字，不换词。不过有少数词，台湾和中国大陆的读音、意思都一样，只是其中一个字不同。这类词会按中国大陆的写法，转成“坐标”“荧幕”，依据是《现代汉语规范词典》。
- **“帳”**：和钱有关的写“账”，帐篷、蚊帐写“帐”，例如“货款先入账”“走进帐篷”。依据是国家的《第一批异形词整理表》（GF 1001-2001）。

## 中国大陆

- **“决”“减”“群”**：国家字表没有说明这类字在繁体文章里怎么写。如果台湾和香港的写法相同，插件就跟着这样写，例如“決”和“減”；如果两地的写法不同，就保留中国大陆现在使用的字，例如“群”（台湾写“群”，香港写“羣”）。这个办法是插件自己定的，不是官方规定。
- **“冲”**：字表里对应的繁体字是“衝”。插件按意思分成两个字：冲撞、冲锋、要道写“衝”（“衝突”“衝鋒”“要衝”）；用水冲，以及人名、地名，写“沖”（“沖洗”“沖茶”“林沖”）。“沖”不在国务院 2013 年公布的字表里，但是收在 2021 年的指导性国家标准《古籍印刷通用字规范字形表》（GB/Z 40637-2021）里。这份标准没有说明哪些词用“沖”，这一点参考了台湾和香港的写法。
- **“克服”“积累”“制宪”**：《规范字与繁体字、异体字辨析字典》写作“剋服”“積纍”“製憲”。插件采用的是更通行的“克服”“積累”“制憲”，如果你想用字典的写法，可以在`核对用字`窗口里选择。“剋制”和“剋扣”仍然按照字典来写。
- **“只”“才”**：表示“仅仅”的“只”写“衹”，“刚才”的“才”写“纔”，例如“我衹要一杯水”“剛纔”，这是字表里对应的繁体字。“人才”的“才”不变。

## 台湾

插件逐字核对过《常用國字標準字體表》里的 4,808 个字。表外的字，包括教育部另外公布的《次常用國字標準字體表》里的字，没有逐字核对过，个别字可能和教育部的写法不同。

## 香港

教育局的字形表和香港法例印刷时用的字形，有几处不一样。插件按照字形表写“祕書”“説明”“税”“户”“閲”，而法例写的是“秘書”“說明”“稅”“戶”“閱”。如果你想用法例的写法，可以把“秘”“說”“稅”“戶”“閱”逐个加进用户词表，所有的词语都会跟着改变。

## 澳门

目前没有查到澳门公布过字形标准，所以插件会先按照台湾的写法转换，再根据《澳门特别行政区公报》的习惯做一些调整：

- 和台湾写法不同的词，例如“秘書”“平台”“櫃枱”（台湾写“祕書”“平臺”“櫃檯”），以及“公佈”“註冊”“僱員”“計劃”“每周”“准照”。
- 如果公报里同一个词有两种写法，插件会采用更常见的一种，把另一种列在`核对用字`里。

## 日本新字体

《常用漢字表》里，“叱責”的第一个字印的是“𠮟”。插件写的是平常使用的“叱”，因为字表的说明里认可把这两个字当作同一个字。

## 日本旧字体

- 插件只转换汉字，不会改动假名的拼写。
- 有些词以前用的是另一个字，例如“編集”在战前写作“編輯”。这类词一般不会直接替换，只是在`核对用字`里列出战前的写法，由你来决定（转换时要连同整个句子一起选中）。只有少数几个词会直接替换，例如“台風”换成“颱風”，“画期的”换成“劃期的”。
- 如果一个新字体对应好几个旧字体，插件会根据词语来判断：“弁護士”写“辯”，“弁当”写“辨”，“花弁”写“瓣”。
- 官方字表里列的是“鬭”，不过当时的书刊一般写“鬪”，所以插件也写“鬪”。
- 约 60 个旧字形，包括“者”“社”“海”“都”“神”“福”的旧字形，在 Unicode 里属于兼容汉字，有些软件会自动把它们变回现在的字形。

## 韩国汉字

插件会按照韩语里使用的汉字来写，例如“预算”写作“豫算”，“教育”写作“敎育”。插件不会翻译原文，也不会把韩文字母转成汉字。

## 词表

词表主要以 [OpenCC](https://github.com/BYVoid/OpenCC) 为基础，另外用了几种公开资料。官方标准里的字都逐一核对过，另外修订了约 1.8 万个词和字。这些修订都列在 [`corrections.tsv`](../src/data/corrections.tsv) 里，大多注明了依据哪类资料，或者按哪个意思来定，约有一成没有注明。全部来源和许可证见 [THIRD_PARTY_LICENSES.md](../THIRD_PARTY_LICENSES.md)。

发布的 `main.js` 不到 3 MB，几乎都是压缩后的词表。运行 `npm run build:plugin`，可以从仓库的源文件生成同样的文件。

学界和出版界对一些字的看法本来就不一致。插件只是按照上面这些文件来处理，并不打算给这些分歧下结论。如果你认为哪里理解错了，欢迎在 [GitHub](https://github.com/AlcatrazYU/cjk-academic-convert/issues) 上指出，并附上依据。

---

# 日本語

漢字を変換先ごとにどう書くか、資料によって書き方が分かれる字をどう扱うか、変換表が何に基づくかを説明します。標準の名称は [README](../README.md#準拠する標準) をご覧ください。

## 基本の方針

- 公的な字表にある字はその形で、ない字はその地域で通用している形で書きます。
- 字表は、どの語にどの字を使うかまでは定めていません。たとえば中国語で「家具」と書くか「傢俱」と書くかは、その地域の辞典と公的な文書に従います。中国大陸と日本の資料だけで決まらない場合は、台湾と香港の公的な文書も参照します。
- 一つの語は、どの変換先でも同じ意味に解釈し、各地域の慣用に従って書きます。「复习」（復習）は、中国大陸と日本では「復習」、台湾、香港、マカオでは「複習」です。

## 簡体字

- **「座標」「螢幕」**：本プラグインは字だけを変え、語は置き換えません。ただし、台湾と中国大陸で読みも意味も同じで、一字だけ違う語が少しあります。こうした語は、中国大陸の書き方に合わせて「坐标」「荧幕」とします。『现代汉语规范词典』によるものです。
- **「帳」**：お金に関する語では「账」、テントや蚊帳などの意味では「帐」と書きます（「货款先入账」「走进帐篷」）。国の『第一批异形词整理表』（GF 1001-2001）によるものです。

## 中国大陸

- **「决」「减」「群」**：こうした字を繁体字の文章でどう書くかは、公的な字表に示されていません。台湾と香港で同じ形なら、その形にします（「決」「減」）。違う場合は、いま中国大陸で使われている字のままにします（「群」は、台湾では「群」、香港では「羣」）。これは本プラグイン独自の扱いです。
- **「冲」**：公的な字表では、繁体字は「衝」です。本プラグインは意味によって二つの字を使い分けます。ぶつかる、突き進む、要所という意味では「衝」（「衝突」「衝鋒」「要衝」）、水で流す、湯を注ぐという意味と、人名・地名では「沖」（「沖洗」「沖茶」「林沖」）です。「沖」は国務院が 2013 年に公布した字表にはありませんが、2021 年の指導的な国家標準『古籍印刷通用字规范字形表』（GB/Z 40637-2021）に収められています。どの語に「沖」を使うかはこの標準に示されていないため、台湾と香港の書き方を参考にしました。
- **「克服」「积累」「制宪」**：『规范字与繁体字、异体字辨析字典』では「剋服」「積纍」「製憲」です。本プラグインはより広く使われている「克服」「積累」「制憲」を採り、辞典の表記は`用字を確認`画面で選べるようにしています。「剋制」「剋扣」は辞典に従います。
- **「只」「才」**：「ただ」という意味の「只」は「衹」、「刚才」（さきほど）の「才」は「纔」と書きます（「我衹要一杯水」「剛纔」）。公的な字表に示された繁体字です。「人才」の「才」は変わりません。

## 台湾

「常用國字標準字體表」の 4,808 字は、一字ずつ確認しました。表にない字は、教育部のもう一つの表「次常用國字標準字體表」の字も含めて、一字ずつは確認していません。教育部の字体と違うものが少しあるかもしれません。

## 香港

教育局の字形表と、香港の法令の印刷字体とでは、いくつかの字が異なります。本プラグインは字形表に従って「祕書」「説明」「税」「户」「閲」と書きますが、法令では「秘書」「說明」「稅」「戶」「閱」です。法令の形が必要な場合は、「秘」「說」「稅」「戶」「閱」を一字ずつユーザー辞書に登録すると、すべての語に適用されます。

## マカオ

マカオが字体の標準を公布した記録は、今のところ見つかっていません。そのため、まず台湾の書き方で変換し、それをマカオ政府公報の慣用に合わせて直します。

- 台湾と書き方が違う語は、「秘書」「平台」「櫃枱」（台湾では「祕書」「平臺」「櫃檯」）、「公佈」「註冊」「僱員」「計劃」「每周」「准照」などです。
- 公報に二通りの書き方がある語は、多い方を使い、もう一方を`用字を確認`に示します。

## 日本の新字体

常用漢字表では、「しかる」の字は「𠮟」です。本プラグインは、ふだん使われている「叱」と書きます。同じ字とみなしてよいことが、表の解説に示されています。

## 日本の旧字体

- 変わるのは漢字だけで、仮名遣いは変わりません。
- 以前は別の漢字で書いた語もあります。「編集」は、戦前には「編輯」でした。こうした語はふつうそのままにし、戦前の書き方を`用字を確認`に示します（文ごと選択してください）。「台風」を「颱風」、「画期的」を「劃期的」とするなど、直接置き換えるのは少数の語だけです。
- 一つの新字体に旧字体がいくつかあるときは、語によって書き分けます。「弁護士」の「弁」は「辯」、「弁当」の「弁」は「辨」、「花弁」の「弁」は「瓣」です。
- 常用漢字表に示されているのは「鬭」ですが、当時の印刷物に多い「鬪」とします。
- 「者」「社」「海」「都」「神」「福」など約 60 字の旧字体は、Unicode の互換漢字に当たります。アプリによっては、自動でいまの形に戻ることがあります。

## 韓国の漢字

韓国語で使われる漢字で書きます。「预算」は「豫算」、「教育」は「敎育」です。翻訳はせず、ハングルを漢字に変えることもありません。

## 変換表

主に [OpenCC](https://github.com/BYVoid/OpenCC) を基にし、ほかの公開資料も使いました。公的な標準にある字は一字ずつ照合し、約 18,000 の語と字を修正しています。修正はすべて [`corrections.tsv`](../src/data/corrections.tsv) にあり、その多くに、根拠とした資料の種類か、判断のもとにした意味を記しています。約 1 割には記載がありません。出典とライセンスの一覧は [THIRD_PARTY_LICENSES.md](../THIRD_PARTY_LICENSES.md) にあります。

配布している `main.js` は 3 MB 弱で、そのほとんどが圧縮した変換表です。`npm run build:plugin` を実行すると、このリポジトリのソースから同じものを作れます。

用字については、研究者や出版社の間でも見解の分かれる点があります。本プラグインは上記の資料に従うもので、こうした議論に結論を出すものではありません。資料の解釈に誤りがあると思われる場合は、根拠を添えて [GitHub](https://github.com/AlcatrazYU/cjk-academic-convert/issues) でお知らせください。

---

# 한국어

변환 대상마다 한자를 어떻게 쓰는지, 자료마다 표기가 다른 글자를 어떻게 다루는지, 변환 표가 무엇을 바탕으로 하는지 설명합니다. 표준의 이름은 [README](../README.md#따르는-표준)에 있습니다.

## 기본 원칙

- 공식 글자표에 있는 글자는 표의 모양대로, 없는 글자는 그 지역에서 통용되는 모양대로 씁니다.
- 글자표는 어떤 단어에 어느 글자를 쓰는지까지 정하지 않습니다. 예를 들어 가구를 "家具"로 쓸지 "傢俱"로 쓸지는 그 지역의 사전과 공식 문서를 따릅니다. 중국 대륙과 일본의 자료만으로 정해지지 않으면 대만과 홍콩의 공식 문서도 참고합니다.
- 한 단어는 무엇으로 바꾸든 같은 뜻으로 해석하고, 표기는 각 지역의 관례를 따릅니다. "复习"(복습)는 중국 대륙과 일본에서는 "復習", 대만, 홍콩, 마카오에서는 "複習"로 씁니다.

## 간체자

- **"座標", "螢幕":** 이 플러그인은 글자만 바꾸고 단어는 바꾸지 않습니다. 다만 대만과 중국 대륙에서 발음과 뜻이 같고 한 글자만 다른 단어가 조금 있습니다. 이런 단어는 중국 대륙의 표기에 맞추어 "坐标", "荧幕"로 씁니다. 《现代汉语规范词典》에 따른 것입니다.
- **"帳":** 돈과 관련된 말이면 "账", 천막이나 모기장이면 "帐"으로 씁니다("货款先入账", "走进帐篷"). 국가 목록 《第一批异形词整理表》(GF 1001-2001)에 따른 것입니다.

## 중국 대륙

- **"决", "减", "群":** 이런 글자를 번체자 글에서 어떻게 쓰는지는 공식 글자표에 나와 있지 않습니다. 대만과 홍콩이 똑같이 쓰면 그대로 따르고("決", "減"), 서로 다르면 지금 중국 대륙에서 쓰는 글자를 그대로 둡니다("群"은 대만에서 "群", 홍콩에서 "羣"). 이 플러그인이 정한 방식입니다.
- **"冲":** 공식 글자표의 번체자는 "衝"입니다. 이 플러그인은 뜻에 따라 두 글자로 나누어 씁니다. 부딪치다, 돌격하다, 요충지라는 뜻이면 "衝"("衝突", "衝鋒", "要衝"), 물로 씻거나 물을 붓는다는 뜻이거나 인명, 지명이면 "沖"("沖洗", "沖茶", "林沖")입니다. "沖"은 국무원이 2013년에 공포한 글자표에는 없지만, 2021년의 지침 성격 국가 표준 《古籍印刷通用字规范字形表》(GB/Z 40637-2021)에 실려 있습니다. 어떤 단어에 "沖"을 쓰는지는 이 표준에 나와 있지 않아 대만과 홍콩의 표기를 참고했습니다.
- **"克服", "积累", "制宪":** 《规范字与繁体字、异体字辨析字典》에는 "剋服", "積纍", "製憲"으로 되어 있습니다. 이 플러그인은 더 널리 쓰이는 "克服", "積累", "制憲"을 따르고, 자전의 표기는 `한자 표기 확인` 창에서 고를 수 있게 했습니다. "剋制"와 "剋扣"는 자전을 따릅니다.
- **"只", "才":** "다만"이라는 뜻의 "只"는 "衹", "刚才"(방금)의 "才"는 "纔"로 씁니다("我衹要一杯水", "剛纔"). 공식 글자표에 나온 번체자입니다. "人才"의 "才"는 그대로입니다.

## 대만

《常用國字標準字體表》의 4,808자는 한 글자씩 확인했습니다. 표에 없는 글자는 교육부가 따로 공포한 《次常用國字標準字體表》의 글자까지 포함해 한 글자씩 확인하지 않았으며, 교육부의 자형과 다른 글자가 조금 있을 수 있습니다.

## 홍콩

교육국 자형표와 홍콩 법령의 인쇄 자형은 몇 글자가 다릅니다. 이 플러그인은 자형표에 따라 "祕書", "説明", "税", "户", "閲"로 쓰지만 법령에서는 "秘書", "說明", "稅", "戶", "閱"로 씁니다. 법령의 자형이 필요하면 "秘", "說", "稅", "戶", "閱"를 한 글자씩 사용자 사전에 등록하세요. 그러면 모든 단어에 적용됩니다.

## 마카오

마카오가 자형 표준을 공포한 기록은 아직 찾지 못했습니다. 그래서 먼저 대만 표기로 바꾼 뒤 마카오 정부 공보의 관례에 맞추어 고칩니다.

- 대만과 다르게 쓰는 단어는 "秘書", "平台", "櫃枱"(대만은 "祕書", "平臺", "櫃檯")와 "公佈", "註冊", "僱員", "計劃", "每周", "准照" 등입니다.
- 공보에서 한 단어를 두 가지로 쓰면 더 자주 쓰는 쪽을 따르고, 다른 표기는 `한자 표기 확인`에 보여 줍니다.

## 일본 신자체

상용한자표에는 "叱責"의 첫 글자가 "𠮟"로 되어 있습니다. 이 플러그인은 보통 쓰는 "叱"로 씁니다. 표의 해설에서 두 글자를 같은 글자로 보아도 된다고 하기 때문입니다.

## 일본 구자체

- 한자만 바뀌며 가나 표기는 그대로입니다.
- 예전에 다른 한자로 쓰던 단어도 있습니다. "編集"은 전쟁 전에 "編輯"으로 썼습니다. 이런 단어는 보통 그대로 두고, 전쟁 전의 표기를 `한자 표기 확인`에 보여 줍니다(문장째로 선택하세요). "台風"을 "颱風"으로, "画期的"을 "劃期的"으로 쓰는 것처럼 바로 바꾸는 단어는 몇 개뿐입니다.
- 신자체 하나가 여러 구자체에 해당하면 단어를 보고 정합니다. "弁護士"의 "弁"은 "辯", "弁当"의 "弁"은 "辨", "花弁"의 "弁"은 "瓣"으로 씁니다.
- 상용한자표에는 "鬭"로 되어 있지만 당시 출판물에서 널리 쓰인 "鬪"로 씁니다.
- "者", "社", "海", "都", "神", "福" 등 약 60자의 구자체는 유니코드의 호환용 한자여서, 앱에 따라 자동으로 오늘날의 모양으로 되돌아갈 수 있습니다.

## 한국 한자

한국어에서 쓰는 한자로 적습니다. "预算"은 "豫算", "教育"은 "敎育"이 됩니다. 번역하지 않으며, 한글을 한자로 바꾸지도 않습니다.

## 변환 표

주로 [OpenCC](https://github.com/BYVoid/OpenCC)를 바탕으로 하고 다른 공개 자료도 사용했습니다. 공식 표준에 있는 글자는 하나씩 대조하고, 단어와 글자 약 18,000개를 고쳤습니다. 고친 내용은 모두 [`corrections.tsv`](../src/data/corrections.tsv)에 있으며, 대부분 근거로 삼은 자료의 종류나 판단의 바탕이 된 뜻을 적어 두었습니다. 약 10%에는 적혀 있지 않습니다. 출처와 라이선스는 모두 [THIRD_PARTY_LICENSES.md](../THIRD_PARTY_LICENSES.md)에 있습니다.

배포하는 `main.js`는 3 MB가 조금 안 되며 거의 전부가 압축한 변환 표입니다. `npm run build:plugin`으로 이 저장소의 소스에서 같은 파일을 만들 수 있습니다.

학계와 출판계에서도 의견이 갈리는 글자가 있습니다. 이 플러그인은 위의 문서를 따를 뿐, 그러한 논의에 결론을 내리려는 것은 아닙니다. 문서를 잘못 이해한 부분이 있다면 근거와 함께 [GitHub](https://github.com/AlcatrazYU/cjk-academic-convert/issues)로 알려 주세요.
