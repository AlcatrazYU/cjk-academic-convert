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

The official character standards and the dictionaries, laws and other official texts named in the README were consulted to decide how characters and words are written. No definitions or passages of these works are in this repository or in the plugin. `src/data/corrections.tsv` cites them as evidence by headword, page or a few characters of an example. The two dictionaries of Taiwan's Ministry of Education are published under [CC BY-ND 3.0 TW](https://creativecommons.org/licenses/by-nd/3.0/tw/).
