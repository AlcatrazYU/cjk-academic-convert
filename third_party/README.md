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
