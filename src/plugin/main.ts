// The Obsidian plugin: three commands and three editor menu items convert the selected text to
// Simplified Chinese, Traditional Chinese (the standard chosen in the settings) or Japanese
// shinjitai. Places the converter cannot settle are asked about first (confirm.ts); the result is
// written in one editor transaction, so one undo restores the note (hard rule 4).

import { getLanguage, Notice, Plugin } from 'obsidian';
import type { Text } from '@codemirror/state';
import type { Editor } from 'obsidian';
import { Converter, edits } from '../core/convert.ts';
import type { Conversion, Piece, Target } from '../core/convert.ts';
import { InvariantError } from '../core/doubt.ts';
import { countHan } from '../core/han.ts';
import { SchemeLibrary } from '../core/schemes.ts';
import { segment } from '../core/segment.ts';
import { ConfirmModal } from './confirm.ts';
import { bundledData } from './data.ts';
import { selectedRanges, syntaxNodes, viewOf } from './editor.ts';
import { uiStrings } from './i18n.ts';
import type { UiStrings } from './i18n.ts';
import { changedCount, extensionForms, questionsOf, sourceScripts } from './logic.ts';
import { ConvertSettingTab, DEFAULT_SETTINGS, isStandard } from './settings.ts';
import type { Settings, SettingsHost } from './settings.ts';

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

const message = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export default class CjkAcademicConvertPlugin extends Plugin implements SettingsHost {
	settings: Settings = { ...DEFAULT_SETTINGS };
	ui: UiStrings = uiStrings('en');
	/** Built the first time something is converted, not when Obsidian starts. */
	private converter: Promise<Converter> | null = null;

	async onload(): Promise<void> {
		this.ui = uiStrings(getLanguage());
		await this.loadSettings();
		for (const { key, id } of COMMANDS) {
			this.addCommand({ id, name: this.ui.command[key], icon: ICON, editorCallback: editor => void this.run(editor, key) });
		}
		this.registerEvent(this.app.workspace.on('editor-menu', (menu, editor: Editor) => {
			if (!editor.somethingSelected()) return;
			for (const { key } of COMMANDS) {
				menu.addItem(item => item.setSection(MENU_SECTION).setTitle(this.menuTitle(key)).setIcon(ICON).onClick(() => void this.run(editor, key)));
			}
		}));
		this.addSettingTab(new ConvertSettingTab(this.app, this));
	}

	private menuTitle(key: Command): string {
		return key === 't' ? this.ui.menu.t(this.ui.standards[this.settings.standard]) : this.ui.menu[key];
	}

	async loadSettings(): Promise<void> {
		const data = (await this.loadData()) as Partial<Settings> | null;
		this.settings = { ...DEFAULT_SETTINGS };
		if (isStandard(data?.standard)) this.settings.standard = data.standard;
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}

	/** The converter, its tables unpacked and read the first time (a notice says so if that takes a moment). */
	private async loadConverter(): Promise<Converter> {
		if (!this.converter) {
			const notice = new Notice(this.ui.loading, 0);
			// Let the notice show before the tables are built.
			await new Promise(resolve => window.setTimeout(resolve, 30));
			this.converter = bundledData().then(read => new Converter(new SchemeLibrary(read)));
			this.converter.then(() => notice.hide(), () => {
				notice.hide();
				this.converter = null;
			});
		}
		return this.converter;
	}

	private async run(editor: Editor, key: Command): Promise<void> {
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
			conversion = converter.convert(target, text, segment(text, nodes, ranges));
		}
		catch (error) {
			new Notice(error instanceof InvariantError ? ui.notAligned : ui.failed(message(error)));
			return;
		}
		const scripts = sourceScripts(conversion.pieces);
		const direction = scripts.length ? ui.direction(scripts.map(s => ui.scripts[s]), ui.targets[target]) : '';
		const write = (choices: Map<Piece, Map<number, string>>): void => this.write(editor, state.doc, conversion, choices, direction, target);
		const questions = questionsOf(conversion.rows);
		if (questions.length) new ConfirmModal(this.app, ui, { pieces: conversion.pieces, questions, direction, convert: write }).open();
		else write(new Map());
	}

	/** Writes the conversion in one transaction, if the note is still what was converted. */
	private write(editor: Editor, doc: Text, conversion: Conversion, choices: Map<Piece, Map<number, string>>, direction: string, target: Target): void {
		const ui = this.ui;
		const view = viewOf(editor);
		if (!view || !view.state.doc.eq(doc)) {
			new Notice(ui.noteChanged);
			return;
		}
		const changes = edits(conversion.pieces, choices);
		// Without the editor's transaction filters: Obsidian's own renumber the lists and put a blank
		// line before the tables a change touches, and only characters are to change (hard rule 13).
		if (changes.length) view.dispatch({ changes, filter: false });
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
		new Notice(lines.join('\n'));
	}
}
