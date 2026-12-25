# CJK Academic Convert 1.0.0

First release.

CJK Academic Convert converts text in your notes between Simplified Chinese, Traditional Chinese, Japanese kanji (shinjitai and the older kyūjitai) and Korean hanja. Traditional Chinese follows the character standard you choose: Mainland China, Taiwan, Hong Kong or Macao.

- Select a phrase, a few paragraphs or a whole note, and convert it from the right-click menu, the ribbon icon or the command palette. One undo reverts the conversion.
- Every conversion is a command, and the settings say which of them the menus show; kyūjitai and Korean hanja are left out at first. Kana usage and hangul are not changed.
- The source script is detected passage by passage, even when several scripts are mixed.
- Only Chinese characters change, including those in link text and footnotes. Links to a converted heading in the selected text are updated with it. Other link targets, footnote markers, code, formulas, tags and properties stay as they are.
- `Review characters` lists the cases the context leaves ambiguous, with the reason and what distinguishes the forms, followed by other words that may be wrong.
- The `User dictionary` holds names and terms that need a fixed written form. Its entries take precedence over the built-in tables.
- The interface is in English, Simplified Chinese, Japanese and Korean.

The README describes the standards the plugin follows, where its word tables come from, and its known limits.

## Requirements

- Obsidian 1.13 or later, desktop app only (not available on phones or tablets).

## Release assets

This release includes the Obsidian plugin assets:

- `main.js`
- `manifest.json`
- `styles.css`
