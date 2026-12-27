# Contributing to CJK Academic Convert

Thank you for helping. The most useful contribution is a report of a wrong conversion.

## Reporting a wrong conversion

[Open an issue](https://github.com/AlcatrazYU/cjk-academic-convert/issues) and say:

- the sentence, as text rather than as a screenshot, and what you converted it to (for Traditional Chinese, also which standard: Mainland China, Taiwan, Hong Kong or Macao);
- the form you got and the form you expected;
- if you can, a dictionary, standard or publication that writes the word that way. Usage differs between regions and publishers, and a source settles most questions.

Please do not include private text. A made-up sentence that shows the same mistake is just as useful.

For other problems, please include your operating system, your Obsidian version and the version of the plugin (Settings, Community plugins).

## Changing the word tables

The tables in `src/data/tables/` are generated; do not edit them by hand. A correction is a row in [`src/data/corrections.tsv`](src/data/corrections.tsv) with its reason, which may be in English. After adding a row, rebuild the tables:

```bash
node scripts/tables/make.ts
```

Two rules decide what can be added:

- a word is read the same way for every target, so a correction must cover every target it affects;
- a correction must not break text that is converted correctly now. The tests check this with sentences written for the purpose, but they cannot see everything. Please open an issue with the sentence first, rather than a pull request that only adds rows.

Before a release, `scripts/gate/gate.ts` compares the new version with the last one on about 2.5 million characters, most of them official text, which are not in this repository. After a change to the programs or the tables, `tests/gate.test.ts` fails until the maintainer has run it.

Do not add dictionary entries, definitions or other copyrighted text.

## Changing the code

For anything larger than a small fix, open an issue first, so that we can agree on the approach before you spend time on it. You need Node.js 22.18 or later.

```bash
npm ci
npm run typecheck
npm test
npm run build:plugin
```

The plugin is built into `build/plugin/`; copy `main.js`, `manifest.json` and `styles.css` from there into `.obsidian/plugins/cjk-academic-convert/` of a test vault. Before you send a pull request:

- add a test for what you changed, with made-up text, never text from real notes;
- keep interface text in all four languages (`src/plugin/i18n.ts`);
- do not use dash characters (U+2013, U+2014, U+2015) in public text: a test checks for them;
- write commit messages as [Conventional Commits](https://www.conventionalcommits.org/) (`fix: ...`, `feat: ...`, `docs: ...`).

## Releases

Releases are made by the maintainer. Pushing a version tag runs the [release workflow](.github/workflows/release.yml): GitHub tests and builds the plugin, records build provenance for `main.js`, `manifest.json` and `styles.css`, and publishes them. To check that a release file was built from this repository:

```bash
gh attestation verify main.js --repo AlcatrazYU/cjk-academic-convert
```

## License

By contributing, you agree that your contribution is released under the [MIT License](LICENSE) of this project.
