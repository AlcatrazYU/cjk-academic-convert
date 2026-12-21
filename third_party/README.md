# Third-party data

The conversion dictionaries come from two projects under the Apache License 2.0. The files are copied unchanged; each folder keeps its project's licence. Our own changes are not made here: they are rows in `src/data/corrections.tsv`, applied on top when the plugin builds its lookup tables.

## OpenCC

- Project: Open Chinese Convert, https://github.com/BYVoid/OpenCC
- Version: 1.4.2 (npm package `opencc`)
- Licence: Apache License 2.0, `opencc/LICENSE`
- Used: the text dictionaries in `opencc/dictionary/` and the conversion configs in `opencc/config/`. Three dictionaries the configs name are derived in memory, the way OpenCC's own build scripts derive them: the reversed variant tables (`*Rev`), `TSCharactersExt` (the entries marked `@tofu-risk` in `TSCharacters.txt`) and `STPhrases_GeneratedFromRegionalPhrases` (the keys of `TWPhrases.txt` and `HKPhrases.txt` converted to Simplified Chinese).

## TerryTian-tech: Traditional Chinese according to the Chinese government standard

- Project: OpenCC Traditional Chinese characters according to Chinese government standards, https://github.com/TerryTian-tech/OpenCC-Traditional-Chinese-characters-according-to-Chinese-government-standards
- Version: commit 64c87c323d1fe18efb84541d371be65badd4ccaa
- Licence: Apache License 2.0, `terrytian/LICENSE`
- Used: the text dictionaries and configs in `terrytian/t2gov/` for the general standard Traditional Chinese of the Table of General Standard Chinese Characters (2013), and for Traditional to Simplified conversion.

## Variant forms in Japanese text: `src/data/jp-variants.tsv`

This table is not copied from one source: `scripts/gen/jp-variants.ts` derives it, character by character, from the sources below, which are not in the repository. It is distributed under the Creative Commons Attribution-ShareAlike 4.0 International licence (https://creativecommons.org/licenses/by-sa/4.0/), as its two Share-Alike sources require; the rest of the repository stays under the MIT License.

- MJ縮退マップ (MJ Shrink Map) Ver.1.2.0, a work of the Information-technology Promotion Agency, Japan (IPA), https://moji.or.jp/mojikiban/, under Creative Commons Attribution-ShareAlike 2.1 Japan (http://creativecommons.org/licenses/by-sa/2.1/jp/). Used: the Ministry of Justice tables of correct and vulgar forms, the family register characters' parent characters and the dictionaries the map cites, as evidence that two characters are one.
- KANJIDIC2, the property of the Electronic Dictionary Research and Development Group (EDRDG), https://www.edrdg.org/wiki/index.php/KANJIDIC_Project, under Creative Commons Attribution-ShareAlike 4.0 International (https://www.edrdg.org/edrdg/licence.html). Used: the variant cross-references and the on and kun readings.
- Unihan (Unicode Character Database), under the Unicode License v3. Used: z-variants and semantic variants, radical-stroke counts, the Japanese, Taiwan, Hong Kong and mainland source sets.

## Japanese common characters: `src/data/jp-common.txt`

The Joyo kanji (常用漢字表, Cabinet Notice No. 2 of 2010) and the Jinmeiyo kanji (人名用漢字, the table attached to the Ordinance for Enforcement of the Family Register Act, as amended), without the traditional forms the Jinmeiyo table gives for Joyo characters. Both are notices of the Japanese government; under Article 13 of the Copyright Act of Japan such notices are not subject to copyright. `scripts/gen/jp-common.ts` writes the file from these lists and checks it with `--check`.
