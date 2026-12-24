// The Obsidian plugin: from the editor's menu, an icon in the ribbon or a command, the selected text is
// converted to Simplified Chinese, Traditional Chinese (the standard chosen in the settings) or Japanese
// shinjitai. Places the converter cannot settle are asked about first (confirm.ts); the result is
// written in one editor transaction, so one undo restores the note (hard rule 4). What it may have written
// wrong can be looked over afterwards, any time (sheet.ts, decisions 87 and 88).

import { getLanguage, MarkdownView, Menu, Notice, Plugin } from 'obsidian';
import type { EditorState, Text } from '@codemirror/state';
import type { Editor, MarkdownFileInfo } from 'obsidian';
import { Converter, edits } from '../core/convert.ts';
import type { Conversion, Piece, Target } from '../core/convert.ts';
import { InvariantError } from '../core/place.ts';
import { countHan } from '../core/han.ts';
import { Tables } from '../core/tables.ts';
import { segment } from '../core/segment.ts';
import type { Range } from '../core/segment.ts';
import { ConfirmModal } from './confirm.ts';
import { bundledData } from './data.ts';
import { MenuClick } from './click.ts';
import { selectedRanges, syntaxNodes, viewOf, writing } from './editor.ts';
import { uiStrings } from './i18n.ts';
import type { UiStrings } from './i18n.ts';
import { changedCount, doubtsOf, extensionForms, fromSimplified, ownWordsOf, questionsOf, sourceScripts, unsettled, untold } from './logic.ts';
import type { Written } from './logic.ts';
import { ConvertSettingTab, settingsOf } from './settings.ts';
import type { Settings, SettingsHost } from './settings.ts';
import { chosen, holding, lookOver, piecesOf, rowsOf, sheetOf, together, withSheet } from './sheet.ts';
import type { Sheet } from './sheet.ts';

type Command = 's' | 't' | 'jp';

const COMMANDS: ReadonlyArray<{ key: Command; id: string }> = [
	{ key: 's', id: 'convert-to-simplified' },
	{ key: 't', id: 'convert-to-traditional' },
	{ key: 'jp', id: 'convert-to-japanese' },
];

/**
 * The editor menu section for our items. A section Obsidian does not list goes after all of its
 * own, with a separator above it: our items stay below the official ones (decision 27).
 */
const MENU_SECTION = 'cjk-academic-convert';

const ICON = 'languages';
const CHECK_ICON = 'list-checks';

/** How long the notice stays that offers the list to look over, in milliseconds. */
const OFFER = 15000;

/** What the lists of a note are kept under: its file, or the editor of text that has none (a card of a canvas). */
const noteOf = (editor: Editor, info: MarkdownFileInfo): object => info.file ?? editor;

const unparsed = (): never => {
	throw new Error('the Markdown parser did not finish');
};

const message = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export default class CjkAcademicConvertPlugin extends Plugin implements SettingsHost {
	settings: Settings = settingsOf(null);
	ui: UiStrings = uiStrings('en');
	/** Built the first time something is converted, not when Obsidian starts. */
	private converter: Promise<Converter> | null = null;
	private loaded: Converter | null = null;
	/** The lists to look over of each note since Obsidian opened, the newest first. Never saved. */
	private readonly sheets = new WeakMap<object, Sheet[]>();

	async onload(): Promise<void> {
		this.ui = uiStrings(getLanguage());
		await this.loadSettings();
		for (const { key, id } of COMMANDS) {
			this.addCommand({ id, name: this.ui.command[key], icon: ICON, editorCallback: (editor, info) => void this.run(editor, noteOf(editor, info), key) });
		}
		this.addCommand({ id: 'check-characters', name: this.ui.checkCommand, icon: CHECK_ICON, editorCallback: (editor, info) => void this.check(editor, noteOf(editor, info)) });
		const click = new MenuClick();
		const watch = (of: Document): void => this.registerDomEvent(of, 'mousedown', event => click.down(event), { capture: true });
		watch(document);
		this.registerEvent(this.app.workspace.on('window-open', ({ doc }) => watch(doc)));
		this.registerEvent(this.app.workspace.on('editor-menu', (menu, editor, info) => {
			const note = noteOf(editor, info);
			const selected = editor.somethingSelected();
			const byClick = click.selected(editor);
			if (selected) this.addConversions(menu, editor, note);
			if (selected || this.sheets.has(note)) this.addCheck(menu, editor, note, byClick ? 'note' : 'selection');
		}));
		this.addRibbonIcon(ICON, this.manifest.name, event => this.showMenu(event));
		this.addSettingTab(new ConvertSettingTab(this.app, this));
	}

	private addConversions(menu: Menu, editor: Editor, note: object): void {
		for (const { key } of COMMANDS) {
			menu.addItem(item => item.setSection(MENU_SECTION).setTitle(this.menuTitle(key)).setIcon(ICON).onClick(() => {
				// From the ribbon, the note had lost the keyboard: an undo is to reach it.
				editor.focus();
				void this.run(editor, note, key);
			}));
		}
	}

	private addCheck(menu: Menu, editor: Editor, note: object, of: 'note' | 'selection'): void {
		menu.addItem(item => item.setSection(MENU_SECTION).setTitle(this.ui.checkTitle).setIcon(CHECK_ICON).onClick(() => void this.check(editor, note, of)));
	}

	/** The ribbon icon's menu: the same items as the editor's, for the note being edited. */
	private showMenu(event: MouseEvent): void {
		const info = this.app.workspace.activeEditor;
		const editor = info?.editor;
		if (!info || !editor || (info instanceof MarkdownView && info.getMode() !== 'source')) {
			new Notice(this.ui.noEditor);
			return;
		}
		const note = noteOf(editor, info);
		const menu = new Menu();
		this.addConversions(menu, editor, note);
		this.addCheck(menu, editor, note, 'selection');
		menu.showAtMouseEvent(event);
	}

	private menuTitle(key: Command): string {
		return key === 't' ? this.ui.menu.t(this.ui.standards[this.settings.standard]) : this.ui.menu[key];
	}

	async loadSettings(): Promise<void> {
		this.settings = settingsOf(await this.loadData());
	}

	async saveSettings(): Promise<void> {
		await this.saveData({ ...this.settings, words: ownWordsOf(this.settings.words) });
	}

	/** The converter, its tables unpacked and read the first time (a notice says so if that takes a moment). */
	async loadConverter(): Promise<Converter> {
		if (!this.converter) {
			const notice = new Notice(this.ui.loading, 0);
			// Let the notice show before the tables are built.
			await new Promise(resolve => window.setTimeout(resolve, 30));
			this.converter = bundledData().then(read => new Converter(new Tables(read)));
			this.converter.then(converter => {
				this.loaded = converter;
				notice.hide();
			}, () => {
				notice.hide();
				this.converter = null;
			});
		}
		return this.converter;
	}

	private async run(editor: Editor, note: object, key: Command): Promise<void> {
		const ui = this.ui;
		const view = viewOf(editor);
		if (!view) return;
		const before = view.state;
		const selected = selectedRanges(before);
		if (!selected.length) {
			new Notice(ui.noSelection);
			return;
		}
		const beforeText = before.doc.toString();
		if (!selected.some(r => countHan(beforeText, r.from, r.to) > 0)) {
			new Notice(ui.noHan);
			return;
		}
		const target: Target = key === 't' ? this.settings.standard : key;
		let converter: Converter;
		try {
			converter = await this.loadConverter();
		}
		catch (error) {
			new Notice(ui.failed(message(error)));
			return;
		}
		// The editor as it is now: the note or the selection may have changed while the tables loaded.
		const state = view.state;
		const ranges = selectedRanges(state);
		if (!ranges.length) {
			new Notice(ui.noSelection);
			return;
		}
		const text = state.doc.toString();
		const nodes = syntaxNodes(state, ranges[0]!.from, ranges[ranges.length - 1]!.to);
		if (!nodes) {
			new Notice(ui.failed('the Markdown parser did not finish'));
			return;
		}
		let conversion: Conversion;
		try {
			converter.useOwnWords(this.settings.words);
			conversion = converter.convert(target, text, segment(text, nodes, ranges));
		}
		catch (error) {
			new Notice(error instanceof InvariantError ? ui.notAligned : ui.failed(message(error)));
			return;
		}
		const scripts = sourceScripts(conversion.pieces);
		const direction = scripts.length ? ui.direction(scripts.map(s => ui.scripts[s]), ui.targets[target]) : '';
		const write = (choices: Map<Piece, Map<number, string>>): void => this.write(editor, note, state.doc, conversion, choices, direction, target);
		const questions = questionsOf(conversion.rows);
		if (questions.length) new ConfirmModal(this.app, ui, { pieces: conversion.pieces, questions, direction, convert: write }).open();
		else write(new Map());
	}

	/** Writes the conversion in one transaction, if the note is still what was converted. */
	private write(editor: Editor, note: object, doc: Text, conversion: Conversion, choices: Map<Piece, Map<number, string>>, direction: string, target: Target): void {
		const ui = this.ui;
		const view = viewOf(editor);
		if (!view || !view.state.doc.eq(doc)) {
			new Notice(ui.noteChanged);
			return;
		}
		const changes = edits(conversion.pieces, choices);
		const ranges = selectedRanges(view.state);
		const transaction = view.state.update(writing(changes));
		if (changes.length) view.dispatch(transaction);
		const moved = (at: number): number => transaction.changes.mapPos(at, -1);
		const written: Written = { pieces: conversion.pieces, choices, moved, ranges: ranges.map(r => ({ from: moved(r.from), to: transaction.changes.mapPos(r.to, 1) })) };
		const looked = this.look(view.state, fromSimplified(written), target) ?? [];
		const pieces = [...unsettled(looked, written), ...untold(written)].sort((x, y) => x.from - y.from);
		const sheet = sheetOf(target, view.state.doc.toString(), pieces, written);
		if (sheet) this.keep(note, sheet);
		const changed = changedCount(conversion.pieces, choices);
		const { kept, sent, unrouted } = conversion.report;
		const lines: string[] = [];
		if (direction) lines.push(changed ? ui.done(direction, changed) : ui.nothingToChange(direction));
		else if (sent + unrouted) lines.push(ui.alreadyTarget(ui.targets[target]));
		else if (kept.structure) lines.push(ui.onlyKept);
		const extension = extensionForms(conversion.pieces, choices);
		if (extension.length) lines.push(ui.extensionForms(extension.slice(0, 5).join(' '), extension.length));
		if (kept.properties) lines.push(ui.keptProperties);
		if (kept.unknown) lines.push(ui.keptUnknown(kept.unknown));
		if (kept['partial-wikilink']) lines.push(ui.keptPartialLink(kept['partial-wikilink']));
		this.report(lines.join('\n'), editor, note, sheet);
	}

	private keep(note: object, sheet: Sheet): void {
		this.sheets.set(note, withSheet(this.sheets.get(note) ?? [], sheet));
	}

	/** Says what was done, with a button for the list to look over where there is something in it. */
	private report(text: string, editor: Editor, note: object, sheet: Sheet | null): void {
		const rows = sheet ? rowsOf(sheet) : 0;
		if (!sheet || !rows) {
			new Notice(text);
			return;
		}
		new Notice(createFragment(f => {
			f.createDiv({ text });
			f.createEl('button', { cls: 'cjk-academic-convert-check', text: this.ui.check(rows) }, button => button.addEventListener('click', () => void this.check(editor, note, sheet)));
		}), OFFER);
	}

	/** The words to look over in ranges of a note written for a target; null if the parser does not get there. */
	private look(state: EditorState, ranges: Range[], target: Target): Piece[] | null {
		if (!this.loaded || !ranges.length) return [];
		const nodes = syntaxNodes(state, ranges[0]!.from, ranges[ranges.length - 1]!.to);
		if (!nodes) return null;
		const text = state.doc.toString();
		return this.loaded.review(target, text, segment(text, nodes, ranges));
	}

	/**
	 * Shows the list to look over, as the note is now (decision 88), and writes what the user changes in it in one
	 * transaction. The list of one conversion; or what is selected; or, where nothing is, all that was converted or
	 * looked over in the note.
	 */
	private async check(editor: Editor, note: object, of: Sheet | 'note' | 'selection' = 'selection'): Promise<void> {
		const ui = this.ui;
		try {
			const view = viewOf(editor);
			if (!view) return;
			const selecting = of === 'selection' && selectedRanges(view.state).length > 0;
			// Selected text may not have been converted here: it is looked over now.
			const converter = selecting ? await this.loadConverter() : null;
			const state = view.state;
			const text = state.doc.toString();
			const ranges = selecting ? selectedRanges(state) : [];
			const { standard } = this.settings;
			let sheets = typeof of === 'object' ? [of] : holding(this.sheets.get(note) ?? [], standard);
			let simplified = false;
			if (converter) {
				if (!ranges.some(r => countHan(text, r.from, r.to))) {
					new Notice(ui.noHan);
					return;
				}
				converter.useOwnWords(this.settings.words);
				const found = lookOver(sheets, text, ranges, standard, converter, target => this.look(state, ranges, target) ?? unparsed());
				simplified = found.simplified;
				if (found.sheet) {
					this.keep(note, found.sheet);
					sheets = [found.sheet, ...sheets];
				}
			}
			else if (!sheets.length) {
				new Notice(ui.checkSelect);
				return;
			}
			const words = together(sheets, text).words.filter(w => !selecting || ranges.some(r => r.from <= w.from && w.to <= r.to));
			const nodes = words.length ? syntaxNodes(state, 0, state.doc.length) ?? unparsed() : [];
			const { pieces, at } = piecesOf(text, segment(text, nodes, [{ from: 0, to: text.length }]), words);
			if (!pieces.length) {
				new Notice(simplified ? ui.checkSimplified : ui.checkNone);
				return;
			}
			new ConfirmModal(this.app, ui, { pieces, questions: doubtsOf(pieces), direction: '', check: true, closed: () => editor.focus(), convert: choices => {
				if (!choices.size) return;
				const now = viewOf(editor);
				if (!now?.state.doc.eq(state.doc)) {
					new Notice(ui.checkChanged);
					return;
				}
				now.dispatch(writing(chosen(pieces, at, choices)));
				new Notice(ui.done(ui.checkTitle, changedCount(pieces, choices)));
			} }).open();
		}
		catch (error) {
			new Notice(ui.failed(message(error)));
		}
	}
}
