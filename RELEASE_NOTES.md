# CJK Academic Convert 1.1.0

More characters are converted correctly, and the `Review characters` window lists more of what may be wrong and less of what is right.

## Conversion

- Some characters can only be settled by the rest of the sentence. The plugin now reads further for 15 of them, and writes the right one where the sentence makes it clear:
  - To Simplified: 貨款先入帳 becomes 货款先入账, 請標出座標 becomes 请标出坐标, and 螢光筆 becomes 荧光笔.
  - From Simplified, for Taiwan: 墨水还没干 becomes 墨水還沒乾, 荧光笔 becomes 螢光筆, and the name in 于国强来了 is written 于國強.
- In Traditional text, 著 and 着 are told apart in more places. In 以防守著稱, 著 now stays as it is; in 批改著作業, it becomes 着 in Simplified, Hong Kong and Japanese text.
- Where the sentence does not make it clear, these characters are written as before and listed in `Review characters`.

## Review characters

- Fewer words that are right are listed, such as 发生 and 发现, and more that may be wrong.
- The examples beside each form are now words of the script you convert to, so it is easier to see which form you need.
- Forms that nobody writes, such as 沙髮, are no longer offered.

## Tables, links and settings

- If you select cells in a table, you can now convert them from the right-click menu. Cells you did not select stay as they are.
- When a link to a heading is converted, its display text no longer shows the `#`.
- The settings have a new row, `Data sources and licenses`, which opens the list of sources on GitHub. The descriptions of all settings are rewritten to say more plainly what each one does.

## Documentation

- The accuracy figures were measured again on this version. Two for kyujitai were out of date: they are 17.1 and 9.4 in 10,000, not 16.7 and 9.0.
- `docs/standards.md` now also covers Simplified Chinese, Taiwan and Japanese shinjitai, and more of the sources are named.

Not everything that is wrong is listed, and personal names go wrong most easily, so important text still needs to be read through after a conversion.

## Requirements

- Obsidian 1.13 or later, desktop app only (not available on phones or tablets).

## Release assets

This release includes the Obsidian plugin assets:

- `main.js`
- `manifest.json`
- `styles.css`
