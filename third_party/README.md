# Third-party data

The conversion dictionaries come from two projects under the Apache License 2.0, and a list of ordinary words from ICU. The files are copied unchanged; each folder keeps its project's licence. Our own changes are not made here: they are rows in `src/data/corrections.tsv`, applied on top when the plugin's tables are made (`src/data/tables/`, below).

## OpenCC

- Project: Open Chinese Convert, https://github.com/BYVoid/OpenCC
- Version: 1.4.2 (npm package `opencc`)
- Licence: Apache License 2.0, `opencc/LICENSE`
- Used: the text dictionaries in `opencc/dictionary/`; the conversion configs in `opencc/config/` only to compare the converter with OpenCC (`scripts/compare.ts`). Three dictionaries the configs name are derived the way OpenCC's own build scripts derive them: the reversed variant tables (`*Rev`), `TSCharactersExt` (the entries marked `@tofu-risk` in `TSCharacters.txt`) and `STPhrases_GeneratedFromRegionalPhrases` (the keys of `TWPhrases.txt` and `HKPhrases.txt` converted to Simplified Chinese).

## TerryTian-tech: Traditional Chinese according to the Chinese government standard

- Project: OpenCC Traditional Chinese characters according to Chinese government standards, https://github.com/TerryTian-tech/OpenCC-Traditional-Chinese-characters-according-to-Chinese-government-standards
- Version: commit 64c87c323d1fe18efb84541d371be65badd4ccaa
- Licence: Apache License 2.0, `terrytian/LICENSE`
- Used: the text dictionaries and configs in `terrytian/t2gov/` for the general standard Traditional Chinese of the Table of General Standard Chinese Characters (2013), and for Traditional to Simplified conversion.

## ICU: ordinary Chinese words

- Project: International Components for Unicode, https://github.com/unicode-org/icu
- Version: 77.1 (tag `release-77-1`), `icu4c/source/data/brkitr/dictionaries/cjdict.txt`
- Licence: `icu/LICENSE`: the Unicode License v3, and for this file the BSD licences of Google Inc. and the TaBE Project and the licence of IPADIC, in its section "Chinese/Japanese Word Break Dictionary Data (cjdict.txt)"
- Used: the words Simplified Chinese writes, with how common each is, to tell where the words of a sentence end (`src/data/tables/words.tsv`).

## libhangul: Korean words in hanja

- Project: libhangul, https://github.com/libhangul/libhangul
- File: `data/hanja/hanja.txt`, Copyright (c) 2005, 2006 Choe Hwanjin, and the frequencies of `freq-hanjaeo.txt` beside it; neither is in the repository
- Licence: BSD 3-Clause, `libhangul/LICENSE`
- Used: which hanja Korean writes a word with where Taiwan writes it with others, in changed form in `src/data/forms/korea.tsv`.

## The older Japanese forms, the Korean ones and those of Macao: `src/data/forms/`

`old.tsv` holds the forms in brackets in the Joyo Kanji Table (Cabinet Notice No. 2 of 2010) and, for about a hundred characters outside it, the headword of the Kangxi dictionary. The characters of `korea.tsv` are those of the Korean standard character set KS X 1001; where it has several forms of one character, the form among the 1,800 basic characters for schools comes first. The words in `old.tsv` that the reforms gave other characters, which the plugin lists and does not write, are those of the 1956 report 「同音の漢字による書きかえ」 and others like them, each kept only where books and records printed before the reforms (Aozora Bunko, the Imperial Diet) bear it out. The rows marked `h` in `korea.tsv` say which of several characters Korean writes a short word with; they were counted from Korean magazines of 1896 to 1942, whose texts are in the public domain, as the Open Korean Historical Corpus has them (https://huggingface.co/datasets/seyoungsong/Open-Korean-Historical-Corpus); no sentence of them is in the repository. `macau.tsv` says where the Official Gazette of Macao (https://bo.dsaj.gov.mo) and the news of its government (https://www.gov.mo) write a character or a word otherwise than Taiwan's standard; it was counted from their texts, and no sentence of them is in the repository. The files are our own work, but for the words taken from libhangul's list.

## What stands beside a character: `src/data/evidence/` and `src/data/review/`

The lists in `evidence/` say which form a character of Simplified text has beside which other characters, where no word settles it. A program counted this from four kinds of text: the dictionaries of Taiwan's Ministry of Education, the laws of Hong Kong, everyday sentences from Common Voice, and the interface text of macOS and of apps installed on the developer's computer, read in December 2026. For Mainland China (Traditional) and Japan, the same texts were used after conversion to their forms. The lists in `review/` say how often the converter wrote a word otherwise than official texts do. Both hold only characters, words and numbers; no sentence of these texts is in the repository.

## The tables the plugin carries: `src/data/tables/`

`scripts/tables/make.ts` works these out from the dictionaries above, `src/data/corrections.tsv` and the two Japanese files below, and checks them with `--check`: what each target writes for the words and characters of Simplified, Traditional and Japanese text, what goes with each target, and what each character says about the script of a text. They hold content of the dictionaries in changed form and are distributed under the Apache License 2.0, as the dictionaries are; `words.tsv`, which holds words of ICU's list, stays under that list's licences; what their `jp` columns take from `src/data/jp-variants.tsv` stays under that file's licence.

## Variant forms in Japanese text: `src/data/jp-variants.tsv`

This table is not copied from one source: `scripts/gen/jp-variants.ts` derives it, character by character, from the sources below, which are not in the repository. It is distributed under the Creative Commons Attribution-ShareAlike 4.0 International licence (https://creativecommons.org/licenses/by-sa/4.0/), as its two Share-Alike sources require; the rest of the repository stays under the MIT License.

- MJ縮退マップ (MJ Shrink Map) Ver.1.2.0, a work of the Information-technology Promotion Agency, Japan (IPA), https://moji.or.jp/mojikiban/, under Creative Commons Attribution-ShareAlike 2.1 Japan (http://creativecommons.org/licenses/by-sa/2.1/jp/). Used: the Ministry of Justice tables of correct and vulgar forms, the family register characters' parent characters and the dictionaries the map cites, as evidence that two characters are one.
- KANJIDIC2, the property of the Electronic Dictionary Research and Development Group (EDRDG), https://www.edrdg.org/wiki/index.php/KANJIDIC_Project, under Creative Commons Attribution-ShareAlike 4.0 International (https://www.edrdg.org/edrdg/licence.html). Used: the variant cross-references and the on and kun readings.
- Unihan (Unicode Character Database), under the Unicode License v3. Used: z-variants and semantic variants, radical-stroke counts, the Japanese, Taiwan, Hong Kong and mainland source sets.

## Japanese common characters: `src/data/jp-common.txt`

The Joyo kanji (常用漢字表, Cabinet Notice No. 2 of 2010) and the Jinmeiyo kanji (人名用漢字, the table attached to the Ordinance for Enforcement of the Family Register Act, as amended), without the traditional forms the Jinmeiyo table gives for Joyo characters. Both are notices of the Japanese government; under Article 13 of the Copyright Act of Japan such notices are not subject to copyright. `scripts/gen/jp-common.ts` writes the file from these lists and checks it with `--check`.
