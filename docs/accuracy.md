# Accuracy in Detail

English | [中文](#中文) | [日本語](#日本語) | [한국어](#한국어)

This page explains the figures in the [README](../README.md#accuracy). They were measured on version 1.1.0 in December 2026. A figure of 12.2 means that 12.2 characters in every 10,000 differ from the original. **Lower is better.**

The figures for this plugin are the same as on 1.0.0, because 1.1.0 mainly corrects conversions that are not measured here, such as 著 in Traditional text, and expressions that hardly occur in these texts. Only the two for kyujitai differ from those given here before (16.7 and 9.0): they had not been measured again after the last change before 1.0.0.

## From Simplified to Traditional

| Text | Characters compared | This plugin | OpenCC 1.4.2 |
| --- | --- | --- | --- |
| 《國語辭典簡編本》, a dictionary of modern Chinese, Ministry of Education of Taiwan | 1.62 million | 12.2 | 32.4 |
| 《重編國語辭典修訂本》, the Ministry's larger dictionary, with many Classical quotations (one sixth of it) | 1.47 million | 38.3 | 56.7 |
| Laws of Hong Kong | 16.2 million | 30.3 | 48.3 |
| Everyday sentences from Taiwan, in [Common Voice](https://commonvoice.mozilla.org/), Mozilla's open speech dataset | 74,000 | 60.9 | 67.1 |

- **How it was measured.** Simplified text was converted to Traditional and compared with the official Traditional original, character by character. OpenCC was run with its `s2tw` configuration for Taiwan and `s2hk` for Hong Kong.
- **Where the Simplified text came from.** The laws of Hong Kong are also published in Simplified Chinese. The dictionaries are not, so their Simplified text was made with OpenCC. If this plugin makes it instead, the figures for the two dictionaries are 14.6 and 50.7 for this plugin, and 36.9 and 71.1 for OpenCC.
- **Not every difference is a mistake.** In the laws of Hong Kong, more than nine tenths of the differences are the same character in another shape: the plugin writes 税, following the Education Bureau's list, and the laws have 稅. Without these, the figures are 2.1 for this plugin and 22.5 for OpenCC.
- **Part of these texts was used while the tables were made:** about a third of the first dictionary and three quarters of the laws. The rest was kept mainly for testing, but some errors found there were corrected too. On the quarter of the laws kept for testing, the figure is about the same. Expect more mistakes in other writing, and more still in Classical Chinese.
- **Dictionaries and laws contain few everyday expressions.** The sentences from Taiwan in Common Voice, which anyone can submit (74,000 characters, kept for testing), were measured as well: 60.9 in 10,000 differ with this plugin, 67.1 with OpenCC. Two thirds of this plugin's differences are only 臺 and 台: most of these sentences have 台, and this plugin writes 臺, the form in the Ministry's standard.
- **`Review characters` does not list every mistake.** Leaving out 臺 and 台, and the shapes that differ in the laws of Hong Kong, it lists between a third and a half of the differences above. The rest can only be found by reading the text.

## Macao

Gazette texts that were not used to decide the forms (240,000 characters) were converted to Simplified Chinese with this plugin and back again. With `Macao`, 8.7 characters in 10,000 differ from the original; with `Taiwan`, 53.5.

## Japanese Kyujitai

- **There and back:** texts printed in the older forms (1.30 million kanji, not used while the tables were made) were converted to shinjitai with this plugin and back again. 17.1 in 10,000 differ. Most of these are variant forms that the originals themselves use side by side.
- **Two editions of the same work:** Aozora Bunko has 227 works both in today's forms and in the older ones. The edition in today's forms was converted and compared with the other, only on lines where the kanji of the two correspond one to one (about two fifths of the lines, 360,000 kanji). 9.4 in 10,000 differ. The lines left out are often those where the two editions use different kanji, so the real figure is higher.
- Two things are not counted: forms missing from the character set in which the texts were typed, and characters that the originals themselves write in today's form.

## Korean Hanja

- **Korean magazines of 1896 to 1942** (4.49 million hanja, not used while the tables were made) were converted to Simplified Chinese and back again. 12.7 in 10,000 came back as a different character. Two forms of the same character, such as 柿 and 枾, are not counted.
- **Korean constitutions and gazettes** (69,000 hanja, partly used while the tables were made): 21.7, with such forms counted.

## What Has No Figure

There are no figures for the Traditional Chinese of `Mainland China` or for Japanese shinjitai, because no independent official text was found to compare with. Conversions into Simplified Chinese, from Japanese into Traditional Chinese, and of text that mixes scripts have not been measured yet either.

## Measure It Yourself

The texts above are not in this repository, because of their licenses and their size; [THIRD_PARTY_LICENSES.md](../THIRD_PARTY_LICENSES.md) says where they are published. With a copy of the repository and Node.js 22.18 or later, you can compare the plugin with OpenCC on other text:

- `node scripts/compare.ts` runs the sentences in `tests/corpus`. They were made up around characters that often go wrong, many of them while this plugin was being corrected, so they favor the plugin and say nothing about its accuracy on ordinary text.
- `node scripts/compare.ts --lines FILE tw s` runs your own text, here from Simplified Chinese to Taiwan's forms. Each line of the file has the right answer, a tab, and the text to convert.

---

# 中文

这一页说明 [README](../README.md#准确度) 里的数字是怎么测出来的。测试用的是 2026 年 12 月的 1.1.0 版。例如 12.2，表示每一万字里有 12.2 个字和原文不一样，数字越小，说明转换得越准确。

本插件的数字和 1.0.0 版一样，因为 1.1.0 版主要改对的，是这里没有测的转换（例如繁体文章里的“著”），以及在这些文章里很少出现的说法。只有日本旧字体的两个数字和以前写的（16.7 和 9.0）不同：1.0.0 版发布前最后一次修改以后，这两项没有重新测。

## 简体转繁体

| 文章 | 对比字数 | 本插件 | OpenCC 1.4.2 |
| --- | --- | --- | --- |
| 台湾教育部《國語辭典簡編本》，现代汉语词典 | 162 万 | 12.2 | 32.4 |
| 台湾教育部《重編國語辭典修訂本》，古文引文较多（取六分之一） | 147 万 | 38.3 | 56.7 |
| 香港法例 | 1,621 万 | 30.3 | 48.3 |
| 日常句子：Mozilla 公开语音数据集 [Common Voice](https://commonvoice.mozilla.org/) 里的台湾句子 | 7.4 万 | 60.9 | 67.1 |

- **测试方法**：先把简体文章转成繁体，再和繁体原文逐字对比。OpenCC 使用的是它自带的配置，台湾是 `s2tw`，香港是 `s2hk`。
- **简体文章的来源**：香港法例有官方的简体版。两部词典没有简体版，所以是用 OpenCC 从繁体原文转成简体的。如果改用本插件来转成简体，本插件的结果是 14.6 和 50.7，OpenCC 是 36.9 和 71.1。
- **和原文不一样，并不一定就是转错了**：香港法例的差别，九成以上只是同一个字的字形不同：插件按照香港教育局的《常用字字形表》写“税”，而法例里印的是“稅”。不算这一类的话，本插件是 2.1，OpenCC 是 22.5。日常句子的差别有三分之二只是“臺”和“台”：这些句子由网友提交，大多写“台”，而插件按照台湾教育部的标准写“臺”。
- **编制词表时用过其中一部分文章**：《國語辭典簡編本》用了约三分之一，香港法例用了约四分之三。剩下的部分主要用来测试，不过测试中发现的一些错误，后来也改过了。香港法例没有用过的那四分之一，测出来的结果差不多。如果换成别的文章，错误会更多一些，古文还要再多一些。
- **词典和法例里很少出现日常的说法**，所以另外测试了一批日常句子。这些句子专门留作测试。
- **`核对用字`窗口不能列出所有的错误**。上面这些和原文不一样的地方，去掉“臺”和“台”以及香港法例的字形差别，窗口列出来的占三分之一到一半。其余的只能靠通读全文来发现。

## 澳门

测试用的是 24 万字的公报，这些公报没有用来确定写法。先用本插件把它们转成简体，再转回繁体。选`澳门`时，每一万字有 8.7 个字和原文不一样；选`台湾`时，有 53.5 个。

## 日本旧字体

- **转成新字体再转回来**：测试用的旧字体文章有 130 万个汉字，编制词表时没有用过。结果是每一万字有 17.1 个字和原文不一样，其中多数是原文自己混用的异体字。
- **同一作品的两种版本**：青空文库有 227 篇作品同时提供新字体版和旧字体版。把新字体版转成旧字体，和旧字体版对比，每一万字有 9.4 个字不一样。这里只对比了两种版本的汉字能逐一对应的行，约占四成，共 36 万个汉字。没有对比的行，往往正是两种版本用字不同的地方，所以实际数字会更高。
- 有两类字没有计入：原文录入时字符集里没有的字形，以及原文自己就写成现在字形的字。

## 韩国汉字

- **1896 年至 1942 年的韩国杂志**，449 万个汉字，编制词表时没有用过。转成简体再转回来，每一万字有 12.7 个变成了别的字。“柿”和“枾”这类同一个字的两种字形没有计入。
- **韩国宪法和官报**，6.9 万个汉字，编制词表时用过一部分。结果是 21.7，这里计入了字形差别。

## 没有数据的部分

`中国大陆`繁体和日本新字体没有测试数据，因为没有找到可以用来对照的独立的官方文本。繁体或日文转成简体、日文转成繁体，以及几种字体混在一起的文章，也还没有测过。

## 自己测一测

因为许可和篇幅的关系，上面这些文章没有放进仓库，它们的出处写在 [THIRD_PARTY_LICENSES.md](../THIRD_PARTY_LICENSES.md) 里。如果你下载了仓库，并且装有 Node.js 22.18 或更高版本，可以用别的文字来比较本插件和 OpenCC：

- 运行 `node scripts/compare.ts`，会测试 `tests/corpus` 里的句子。这些句子是专门围绕容易转错的字编写的，其中很多是在修正本插件的过程中写的，所以对本插件有利，不能代表平常文章的准确度。
- 运行 `node scripts/compare.ts --lines 文件 tw s`，可以测试你自己的文字（这里是从简体转成台湾繁体）。文件里每行先写正确答案，再按一次 Tab 键，然后写要转换的原文。

---

# 日本語

[README](../README.md#精度) に載せた数値の説明です。2026 年 12 月に、バージョン 1.1.0 で測定しました。12.2 とは、1 万字のうち 12.2 字が原文と違うという意味です。**数値は小さいほど正確です。**

本プラグインの数値は 1.0.0 と同じです。1.1.0 で主に直したのは、ここでは測っていない変換（繁体字の文章の「著」など）と、これらの文書にはほとんど出てこない言い回しだからです。日本の旧字体の二つだけは、以前の記載（16.7 と 9.0）と違います。1.0.0 の公開直前に加えた変更のあと、測り直していませんでした。

## 簡体字から繁体字へ

| 文書 | 比べた字数 | 本プラグイン | OpenCC 1.4.2 |
| --- | --- | --- | --- |
| 台湾教育部『國語辭典簡編本』（現代中国語の辞典） | 162 万 | 12.2 | 32.4 |
| 台湾教育部『重編國語辭典修訂本』（漢文の引用が多い。全体の 6 分の 1） | 147 万 | 38.3 | 56.7 |
| 香港の法令 | 1,621 万 | 30.3 | 48.3 |
| 日常の文：Mozilla の公開音声データセット [Common Voice](https://commonvoice.mozilla.org/) にある台湾の文 | 7.4 万 | 60.9 | 67.1 |

- **測定の方法**：簡体字の文章を繁体字に変換し、公的な繁体字の原文と一字ずつ比べました。OpenCC は付属の設定を使い、台湾には `s2tw`、香港には `s2hk` を指定しました。
- **簡体字の文章の出どころ**：香港の法令には、公的な簡体字版があります。二つの辞典にはないため、OpenCC で繁体字の原文から作りました。本プラグインで作った場合、二つの辞典の数値は、本プラグインが 14.6 と 50.7、OpenCC が 36.9 と 71.1 になります。
- **違いのすべてが誤りとは限りません**：香港の法令では、違いの九割以上が、同じ字の形の違いです。本プラグインは香港教育局の「常用字字形表」に従って「税」と書きますが、法令では「稅」と印刷されています。これを除くと、本プラグインは 2.1、OpenCC は 22.5 です。
- **変換表を作るときに、これらの文書の一部を使っています**：最初の辞典は約 3 分の 1、香港の法令は約 4 分の 3 です。残りは主に試験用ですが、そこで見つかった誤りの一部も直しました。法令のうち試験用の 4 分の 1 でも、数値はほぼ同じです。ほかの文章では誤りがこれより多く、漢文（文言文）ではさらに多くなります。
- **辞典や法令には、日常の言い回しがあまり出てきません**：誰でも投稿できる Common Voice にある台湾の文（7.4 万字、試験用）でも測りました。原文との違いは 1 万字あたり、本プラグインが 60.9 字、OpenCC が 67.1 字です。本プラグインでの違いの 3 分の 2 は「臺」と「台」だけです。原文の多くは「台」で、本プラグインは台湾教育部の標準に従って「臺」と書きます。
- **`用字を確認`画面に、すべての誤りが出るわけではありません**：上の違いのうち、「臺」と「台」、香港の法令での字の形の違いを除くと、画面に表示されるのは 3 分の 1 から半分です。残りは、文章を通して読まないと見つかりません。

## マカオ

字体や用字を決める際に使わなかった公報 24 万字を、本プラグインで簡体字に変換し、もう一度戻しました。原文との違いは、1 万字あたり、`マカオ`を選ぶと 8.7 字、`台湾`を選ぶと 53.5 字です。

## 日本の旧字体

- **変換して戻す試験**：旧字体で組まれた文章（漢字 130 万字、変換表の作成には不使用）を、本プラグインで新字体に変換してから戻しました。原文との違いは 1 万字あたり 17.1 字です。その多くは、原文の中でも混用されている異体字です。
- **同じ作品の二つの版**：青空文庫には、新字体と旧字体の両方の版がある作品が 227 あります。新字体の版を変換して旧字体の版と比べると、違いは 1 万字あたり 9.4 字でした。比べたのは、両方の版の漢字が一字ずつ対応する行だけです（全体の約 4 割、漢字 36 万字）。除いた行には、二つの版で使う漢字が違うものが多いため、実際の数値はこれより高くなります。
- 原文の文字コードにない字体と、原文自体がいまの字体で書いている字は、数えていません。

## 韓国の漢字

- **1896 年から 1942 年までの韓国の雑誌**（漢字 449 万字、変換表の作成には不使用）を簡体字に変換してから戻すと、1 万字あたり 12.7 字が別の字になりました。「柿」と「枾」のような、同じ字の形の違いは数えていません。
- **韓国の憲法と官報**（漢字 6.9 万字、一部を変換表の作成に使用）では 21.7 字です。こちらは、形の違いも数えています。

## 数値のないもの

`中国大陸`の繁体字と日本の新字体については、数値がありません。比べられる独立した公的な文書が見つからなかったためです。簡体字への変換、日本語から繁体字への変換、複数の字体が混ざった文章も、まだ測定していません。

## 自分で測るには

上の文書は、利用条件と分量の都合で、リポジトリには入れていません。公開元は [THIRD_PARTY_LICENSES.md](../THIRD_PARTY_LICENSES.md) に記載しています。リポジトリをダウンロードし、Node.js 22.18 以降があれば、ほかの文章で本プラグインと OpenCC を比べられます。

- `node scripts/compare.ts` を実行すると、`tests/corpus` の文で比べます。間違えやすい字を中心に作った文で、本プラグインを直しながら書いたものも多いため、本プラグインに有利です。普通の文章での精度を表すものではありません。
- `node scripts/compare.ts --lines ファイル tw s` を実行すると、自分の文章で比べます（この例は簡体字から台湾の繁体字）。ファイルの各行には、正しい答え、タブ、変換する原文の順に書きます。

---

# 한국어

[README](../README.md#정확도)에 실은 숫자를 설명하는 페이지입니다. 2026년 12월에 버전 1.1.0으로 측정했습니다. 12.2는 1만 자 가운데 12.2자가 원문과 다르다는 뜻입니다. **숫자가 작을수록 정확합니다.**

이 플러그인의 숫자는 1.0.0과 같습니다. 1.1.0에서 주로 고친 것은 여기서 측정하지 않은 변환(번체자 글의 "著" 등)과 이 문서들에 거의 나오지 않는 표현이기 때문입니다. 일본 구자체의 두 숫자만 전에 적었던 것(16.7과 9.0)과 다릅니다. 1.0.0을 공개하기 직전에 바꾼 뒤 다시 측정하지 않았던 것입니다.

## 간체자에서 번체자로

| 문서 | 비교한 글자 수 | 이 플러그인 | OpenCC 1.4.2 |
| --- | --- | --- | --- |
| 대만 교육부 《國語辭典簡編本》(현대 중국어 사전) | 162만 | 12.2 | 32.4 |
| 대만 교육부 《重編國語辭典修訂本》(한문 인용이 많음, 전체의 6분의 1) | 147만 | 38.3 | 56.7 |
| 홍콩 법령 | 1,621만 | 30.3 | 48.3 |
| 일상 문장: Mozilla의 공개 음성 데이터셋 [Common Voice](https://commonvoice.mozilla.org/)에 실린 대만 문장 | 7.4만 | 60.9 | 67.1 |

- **측정 방법:** 간체자 글을 번체자로 바꾸고 공식 번체자 원문과 한 글자씩 비교했습니다. OpenCC는 기본으로 들어 있는 설정을 사용했으며, 대만은 `s2tw`, 홍콩은 `s2hk`입니다.
- **간체자 글의 출처:** 홍콩 법령은 공식 간체자판이 있습니다. 두 사전은 간체자판이 없어 OpenCC로 번체자 원문을 바꾸어 만들었습니다. 이 플러그인으로 만들면 두 사전의 수치는 이 플러그인이 14.6과 50.7, OpenCC가 36.9와 71.1입니다.
- **다른 것이 모두 오류는 아닙니다:** 홍콩 법령에서는 다른 글자의 90% 이상이 같은 글자의 모양 차이입니다. 이 플러그인은 홍콩 교육국 《常用字字形表》에 따라 "税"로 쓰지만, 법령에는 "稅"로 인쇄되어 있습니다. 이를 빼면 이 플러그인은 2.1, OpenCC는 22.5입니다.
- **변환 표를 만들 때 이 문서의 일부를 사용했습니다:** 첫 번째 사전은 약 3분의 1, 홍콩 법령은 약 4분의 3입니다. 나머지는 주로 시험용이지만, 거기서 발견한 오류 일부도 고쳤습니다. 법령 가운데 시험용으로 남긴 4분의 1에서도 수치는 거의 같습니다. 다른 글에서는 오류가 이보다 많고, 한문에서는 더 많습니다.
- **사전과 법령에는 일상적인 표현이 적습니다:** 누구나 문장을 올릴 수 있는 Common Voice의 대만 문장(7.4만 자, 시험용)으로도 측정했습니다. 원문과 다른 글자는 1만 자에 이 플러그인이 60.9자, OpenCC가 67.1자입니다. 이 플러그인에서 다른 글자의 3분의 2는 "臺"와 "台"뿐입니다. 원문은 대부분 "台"이고, 이 플러그인은 대만 교육부 표준에 따라 "臺"로 씁니다.
- **`한자 표기 확인` 창에 모든 오류가 나오지는 않습니다:** 위에서 원문과 다른 글자 가운데 "臺"와 "台", 홍콩 법령의 글자 모양 차이를 빼면, 창에 나오는 것은 3분의 1에서 절반입니다. 나머지는 글을 끝까지 읽어야 찾을 수 있습니다.

## 마카오

표기를 정하는 데 쓰지 않은 공보 24만 자를 이 플러그인으로 간체자로 바꾸었다가 되돌렸습니다. 원문과 다른 글자는 1만 자에 `마카오`를 고르면 8.7자, `대만`을 고르면 53.5자입니다.

## 일본 구자체

- **바꾸었다가 되돌리기:** 구자체로 인쇄된 글(한자 130만 자, 변환 표를 만들 때 쓰지 않음)을 이 플러그인으로 신자체로 바꾸었다가 되돌렸습니다. 1만 자에 17.1자가 원문과 달랐습니다. 대부분은 원문에서도 함께 쓰는 이체자입니다.
- **같은 작품의 두 판:** 아오조라 문고에는 신자체판과 구자체판이 모두 있는 작품이 227편 있습니다. 신자체판을 변환해 구자체판과 비교하니 1만 자에 9.4자가 달랐습니다. 두 판의 한자가 하나씩 대응하는 행만 비교했습니다(전체의 약 40%, 한자 36만 자). 뺀 행에는 두 판이 서로 다른 한자를 쓴 곳이 많으므로 실제 수치는 이보다 높습니다.
- 원문의 문자 집합에 없는 자형과, 원문 자체가 오늘날의 자형으로 쓴 글자는 세지 않았습니다.

## 한국 한자

- **1896년부터 1942년까지의 한국 잡지**(한자 449만 자, 변환 표를 만들 때 쓰지 않음)를 간체자로 바꾸었다가 되돌리니 1만 자에 12.7자가 다른 한자가 되었습니다. "柿"와 "枾"처럼 같은 글자의 모양 차이는 세지 않았습니다.
- **대한민국 헌법과 관보**(한자 6.9만 자, 일부는 변환 표를 만들 때 사용)에서는 21.7자입니다. 여기서는 모양 차이도 세었습니다.

## 수치가 없는 것

`중국 대륙` 번체자와 일본 신자체는 수치가 없습니다. 비교할 만한 독립된 공식 문서를 찾지 못했기 때문입니다. 간체자로 바꾸는 변환, 일본어를 번체자로 바꾸는 변환, 여러 자체가 섞인 글도 아직 측정하지 않았습니다.

## 직접 측정하기

위의 문서는 이용 조건과 분량 때문에 저장소에 넣지 않았습니다. 어디에서 공개하는지는 [THIRD_PARTY_LICENSES.md](../THIRD_PARTY_LICENSES.md)에 있습니다. 저장소를 내려받고 Node.js 22.18 이상이 있으면 다른 글로 이 플러그인과 OpenCC를 비교할 수 있습니다.

- `node scripts/compare.ts`를 실행하면 `tests/corpus`의 문장으로 비교합니다. 틀리기 쉬운 글자를 중심으로 지어낸 문장이고, 이 플러그인을 고치면서 쓴 것이 많아 이 플러그인에 유리합니다. 보통 글에서의 정확도를 나타내지는 않습니다.
- `node scripts/compare.ts --lines 파일 tw s`를 실행하면 자신의 글로 비교합니다(이 예는 간체자에서 대만 번체자로). 파일의 각 줄에는 정답, 탭, 변환할 원문을 차례로 씁니다.
