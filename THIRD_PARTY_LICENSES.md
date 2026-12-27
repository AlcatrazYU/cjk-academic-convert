# Third-party licenses

The code of CJK Academic Convert is released under the MIT License (see `LICENSE`). Its conversion tables are derived from the projects below, each of which remains under its own license. What was taken from each, and how the tables are made from them, is described in [`third_party/README.md`](third_party/README.md).

| Project | Files | License |
| --- | --- | --- |
| [OpenCC](https://github.com/BYVoid/OpenCC) 1.4.2 | `third_party/opencc/`, unchanged; in changed form in `src/data/tables/` | Apache License 2.0: [`third_party/opencc/LICENSE`](third_party/opencc/LICENSE) |
| [OpenCC Traditional Chinese characters according to Chinese government standards](https://github.com/TerryTian-tech/OpenCC-Traditional-Chinese-characters-according-to-Chinese-government-standards) by TerryTian-tech | `third_party/terrytian/`, unchanged; in changed form in `src/data/tables/` | Apache License 2.0: [`third_party/terrytian/LICENSE`](third_party/terrytian/LICENSE) |
| [ICU](https://github.com/unicode-org/icu) 77.1, `cjdict.txt` | `third_party/icu/`, unchanged; in changed form in `src/data/tables/words.tsv` | Unicode License v3 and the licenses of the word list's sources: [`third_party/icu/LICENSE`](third_party/icu/LICENSE) |
| [libhangul](https://github.com/libhangul/libhangul), `hanja.txt` | in changed form in `src/data/forms/korea.tsv` | BSD 3-Clause: [`third_party/libhangul/LICENSE`](third_party/libhangul/LICENSE) |
| [MJ縮退マップ](https://moji.or.jp/mojikiban/) (MJ Shrink Map) Ver.1.2.0, Information-technology Promotion Agency, Japan (IPA) | `src/data/jp-variants.tsv`, derived | [CC BY-SA 2.1 JP](https://creativecommons.org/licenses/by-sa/2.1/jp/) |
| [KANJIDIC2](https://www.edrdg.org/wiki/index.php/KANJIDIC_Project), Electronic Dictionary Research and Development Group | `src/data/jp-variants.tsv`, derived | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [Unihan](https://www.unicode.org/charts/unihan.html), Unicode Character Database | `src/data/jp-variants.tsv`, derived | [Unicode License v3](https://www.unicode.org/license.txt) |

- `src/data/tables/` contains the OpenCC and TerryTian-tech dictionaries with our changes and is distributed under the Apache License 2.0, except for what it takes from the files below. `words.tsv` remains under the licenses of ICU's word list.
- `src/data/jp-variants.tsv`, and the forms that the tables take from it for Japanese text, are distributed under CC BY-SA 4.0. It combines and changes data of the three projects listed for it.
- `src/data/corrections.tsv` is our own work under the MIT License, except for the rows that cite ICU's word list (ICU 词表): the words in them come from that list and remain under its licenses.
- `main.js` in a release contains this data and includes these notices and license texts at the top of the file.

## Consulted, not included

The official character standards named in the README, and the texts below, were consulted to decide how characters and words are written. What was taken from the texts is how words are written in them, and how often. No definitions or passages of these works are in this repository or in the plugin. `src/data/corrections.tsv` cites them as evidence by headword, page or a few characters of an example.

| Text | Published by | Used for |
| --- | --- | --- |
| [《重編國語辭典修訂本》](https://dict.revised.moe.edu.tw/) and [《國語辭典簡編本》](https://dict.concised.moe.edu.tw/), download versions of 2026-09-29, [CC BY-ND 3.0 TW](https://creativecommons.org/licenses/by-nd/3.0/tw/) | Ministry of Education, Taiwan | Taiwan |
| 《第一批异形词整理表》 (GF 1001-2001) | Ministry of Education and State Language Commission, China | Simplified Chinese |
| 《现代汉语规范词典》, the copy that comes with macOS | its publisher in Mainland China | Simplified Chinese |
| 《现代汉语词典》, 7th edition, from a transcription on the web, not checked against the printed book | The Commercial Press, Beijing | Mainland China (Traditional): 沖 and a few words |
| [Laws of Hong Kong](https://www.elegislation.gov.hk/), Chinese text, obtained through [DATA.GOV.HK](https://data.gov.hk/) in December 2026 | Department of Justice, Government of the Hong Kong Special Administrative Region | Hong Kong |
| [《澳門特別行政區公報》](https://bo.dsaj.gov.mo/) and [press releases](https://www.gcs.gov.mo/) | Legal Affairs Bureau and Government Information Bureau, Macau | Macau |
| [e-Gov 法令検索](https://laws.e-gov.go.jp/), all laws, obtained in December 2026, 公共データ利用規約 (第1.0版) | Digital Agency, Japan | Japanese shinjitai |
| 「同音の漢字による書きかえ」 (1956) | National Language Council, Japan | Japanese words once written with another kanji |
| [青空文庫](https://www.aozora.gr.jp/), works in old forms whose copyright has expired | Aozora Bunko | Japanese kyūjitai |
| [帝国議会会議録](https://teikokugikai-i.ndl.go.jp/), sessions 90 to 92 | National Diet Library, Japan | Japanese kyūjitai |
| [Korean Wikisource](https://ko.wikisource.org/), and magazines of the early 20th century from the [Open Korean Historical Corpus](https://huggingface.co/datasets/seyoungsong/Open-Korean-Historical-Corpus) | Wikisource; Seyoung Song and others, from the National Institute of Korean History | Korean hanja |
| [Common Voice](https://github.com/common-voice/common-voice), sentences from Taiwan and Hong Kong, public domain (CC0) | Mozilla | One part for the lists in `src/data/evidence/`, the other for testing |
| Interface text of macOS and of apps installed on the developer's computer, in the Traditional Chinese of Taiwan and Hong Kong, read in December 2026 | Apple and the makers of the apps | The lists in `src/data/evidence/` and testing |
