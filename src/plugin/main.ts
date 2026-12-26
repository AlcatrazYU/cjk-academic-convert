// The Obsidian plugin: from the editor's menu, an icon in the ribbon or a command, the selected text is
// converted to Simplified Chinese, Traditional Chinese (the standard chosen in the settings), Japanese
// shinjitai or kyujitai, or Korean hanja, in one editor transaction, so one undo restores the note (hard rule 4). Then the one window
// (confirm.ts, decision 89) opens by itself if there were places the converter could not settle; it can be
// opened again any time, with the words that are wrong now and then (sheet.ts, decisions 87 and 88).

import { getLanguage, MarkdownView, Menu, Notice, Plugin } from 'obsidian';
import type { EditorState, Text } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import type { Editor, MarkdownFileInfo } from 'obsidian';
import { Converter, edits } from '../core/convert.ts';
import type { Change, Conversion, Piece, Target } from '../core/convert.ts';
import { followHeadings, holdsHeading, joinLinks, withLinks } from '../core/headings.ts';
import type { Followed } from '../core/headings.ts';
import { InvariantError } from '../core/place.ts';
import { countHan } from '../core/han.ts';
import { ownWordShown } from '../core/own.ts';
import { Tables } from '../core/tables.ts';
import { segment } from '../core/segment.ts';
import type { Range } from '../core/segment.ts';
import { ConfirmModal } from './confirm.ts';
import { bundledData } from './data.ts';
import { MenuClick, selectedCells } from './click.ts';
import { selectedRanges, syntaxNodes, viewOf, writing } from './editor.ts';
import { uiStrings } from './i18n.ts';
import { ICON, registerIcon } from './icon.ts';
import type { UiStrings } from './i18n.ts';
import { changedCount, extensionForms, fromSimplified, ownWordsOf, rowsOf, sourceScripts, toLookOver } from './logic.ts';
import type { Command, Written } from './logic.ts';
import { LostLinks } from './lost.ts';
import { ConvertSettingTab, settingsOf } from './settings.ts';
import type { Settings, SettingsHost } from './settings.ts';
import { chosen, holding, lookOver, piecesOf, sheetOf, together, undecided, withSheet } from './sheet.ts';
import type { Sheet } from './sheet.ts';

const COMMANDS: ReadonlyArray<{ key: Command; id: string }> = [
	{ key: 's', id: 'convert-to-simplified' },
	{ key: 't', id: 'convert-to-traditional' },
	{ key: 'jp', id: 'convert-to-japanese' },
	{ key: 'old', id: 'convert-to-japanese-kyujitai' },
	{ key: 'kr', id: 'convert-to-korean-hanja' },
];

/**
 * The editor menu section for our items. A section Obsidian does not list goes after all of its
 * own, with a separator above it: our items stay below the official ones (decision 27).
 */
const MENU_SECTION = 'cjk-academic-convert';
// A section of its own, with a line above it: reviewing is a step after converting, not one more target.
const CHECK_SECTION = `${MENU_SECTION}-check`;

const CHECK_ICON = 'list-checks';
const LOST_ICON = 'unlink';

/** How long the notice stays that offers the list to look over, in milliseconds. */
const OFFER = 15000;

/** What the lists of a note are kept under: its file, or the editor of text that has none (a card of a canvas). */
const noteOf = (editor: Editor, info: MarkdownFileInfo): object => info.file ?? editor;

/** A note open in an editor, as it was when the user asked for something. */
interface Open {
	editor: Editor;
	info: MarkdownFileInfo;
	note: object;
	/** The cells of a table selected then, which are no selection of the editor. */
	cells: { doc: Text; ranges: Range[] } | null;
}

const opened = (editor: Editor, info: MarkdownFileInfo): Open => {
	const view = viewOf(editor);
	const ranges = view ? selectedCells(view) : [];
	return { editor, info, note: noteOf(editor, info), cells: view && ranges.length ? { doc: view.state.doc, ranges } : null };
};

/**
 * What is selected: cells of a table, as long as the note is still the same, or else text. Dragging over cells often leaves
 * a little of the first one selected as text, too: that is not what the user means.
 */
const rangesOf = ({ cells }: Open, state: EditorState): Range[] => (cells?.doc.eq(state.doc) ? cells.ranges : selectedRanges(state));

const reading = (info: MarkdownFileInfo): boolean => info instanceof MarkdownView && info.getMode() !== 'source';

/** The editor still shows that note, and is what the user writes in: a tab shows another note in the same editor, and what is written while the note is read is lost. */
const stillOpen = ({ editor, info, note }: Open): boolean => noteOf(editor, info) === note && !reading(info) && !!viewOf(editor);

const unparsed = (ui: UiStrings): never => {
	throw new Error(ui.notReady);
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
	private lost!: LostLinks;

	async onload(): Promise<void> {
		this.ui = uiStrings(getLanguage());
		registerIcon();
		await this.loadSettings();
		for (const { key, id } of COMMANDS) {
			this.addCommand({ id, name: this.ui.command[key], icon: ICON, editorCallback: (editor, info) => void this.run(opened(editor, info), key) });
		}
		this.addCommand({ id: 'check-characters', name: this.ui.checkCommand, icon: CHECK_ICON, editorCallback: (editor, info) => void this.check(opened(editor, info)) });
		this.lost = new LostLinks(this, () => this.ui);
		this.addCommand({ id: 'show-broken-links', name: this.ui.lostCommand, icon: LOST_ICON, callback: () => void this.lost.show() });
		const click = new MenuClick();
		const watch = (of: Document): void => {
			this.registerDomEvent(of, 'mousedown', event => click.down(event), { capture: true });
			this.registerDomEvent(of, 'contextmenu', event => this.addToTableMenu(event));
		};
		// Obsidian has no main window of its own yet while it starts.
		this.app.workspace.onLayoutReady(() => watch(this.app.workspace.rootSplit.doc));
		this.registerEvent(this.app.workspace.on('window-open', ({ doc }) => watch(doc)));
		this.registerEvent(this.app.workspace.on('editor-menu', (menu, editor, info) => {
			const open = opened(editor, info);
			const selected = editor.somethingSelected();
			const byClick = click.selected(editor);
			if (selected) this.addConversions(menu, open, MENU_SECTION);
			if (selected || this.sheets.has(open.note)) this.addCheck(menu, open, byClick ? 'note' : 'selection', CHECK_SECTION);
			this.addLost(menu, CHECK_SECTION);
		}));
		this.addRibbonIcon(ICON, this.manifest.name, event => this.showMenu(event));
		this.addSettingTab(new ConvertSettingTab(this.app, this));
	}

	private addConversions(menu: Menu, open: Open, section = ''): void {
		for (const { key } of COMMANDS) {
			if (!this.settings.menu[key]) continue;
			menu.addItem(item => item.setSection(section).setTitle(this.menuTitle(key)).setIcon(ICON).onClick(() => {
				// From the ribbon, the note had lost the keyboard: an undo is to reach it.
				open.editor.focus();
				void this.run(open, key);
			}));
		}
	}

	/** The menu of the selected cells of a table is Obsidian's own, and no event tells of it: our items go into the same one. */
	private addToTableMenu(event: MouseEvent): void {
		const cell = (event.target as Element | null)?.closest?.('.cm-table-widget .is-selected');
		const info = cell ? this.app.workspace.activeEditor : null;
		const editor = info?.editor;
		if (!info || !editor || !viewOf(editor)?.dom.contains(cell!)) return;
		const open = opened(editor, info);
		if (!open.cells) return;
		const menu = Menu.forEvent(event);
		this.addConversions(menu, open, MENU_SECTION);
		this.addCheck(menu, open, 'selection', CHECK_SECTION);
		this.addLost(menu, CHECK_SECTION);
	}

	private addCheck(menu: Menu, open: Open, of: 'note' | 'selection', section = ''): void {
		menu.addItem(item => item.setSection(section).setTitle(this.ui.checkTitle).setIcon(CHECK_ICON).onClick(() => void this.check(open, of)));
	}

	/** Only while there are any: in every note, for they are corrected in others than the converted one. */
	private addLost(menu: Menu, section = ''): void {
		const { count } = this.lost;
		if (count) menu.addItem(item => item.setSection(section).setTitle(this.ui.lostMenu(count)).setIcon(LOST_ICON).onClick(() => void this.lost.show()));
	}

	/** The ribbon icon's menu: the same items as the editor's, for the note being edited. */
	private showMenu(event: MouseEvent): void {
		const info = this.app.workspace.activeEditor;
		const editor = info?.editor;
		if (!info || !editor || reading(info)) {
			new Notice(this.ui.noEditor);
			return;
		}
		const open = opened(editor, info);
		const menu = new Menu();
		this.addConversions(menu, open);
		if (Object.values(this.settings.menu).includes(true)) menu.addSeparator();
		this.addCheck(menu, open, 'selection');
		this.addLost(menu);
		menu.showAtMouseEvent(event);
	}

	private menuTitle(key: Command): string {
		return key === 't' ? this.ui.menu.t(this.ui.standards[this.settings.standard]) : this.ui.menu[key];
	}

	async loadSettings(): Promise<void> {
		this.settings = settingsOf(await this.loadData());
	}

	/** Another computer changed the settings, and they were synced: what is saved next is to hold them. */
	async onExternalSettingsChange(): Promise<void> {
		await this.loadSettings();
	}

	async saveSettings(): Promise<void> {
		await this.saveData({ ...this.settings, words: ownWordsOf(this.settings.words) });
	}

	/** The converter, its tables unpacked and read the first time (a notice says so if that takes a moment). */
	async loadConverter(): Promise<Converter> {
		if (!this.converter) {
			const notice = new Notice(this.ui.loading, 0);
			// Let the notice show before the tables are built.
			this.converter = new Promise(resolve => window.setTimeout(resolve, 30)).then(bundledData).then(read => new Converter(new Tables(read)));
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

	private async run(open: Open, key: Command): Promise<void> {
		const ui = this.ui;
		const view = viewOf(open.editor);
		if (!view) return;
		const before = view.state;
		const selected = rangesOf(open, before);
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
		if (!stillOpen(open)) {
			new Notice(ui.noEditor);
			return;
		}
		const state = view.state;
		const ranges = rangesOf(open, state);
		if (!ranges.length) {
			new Notice(ui.noSelection);
			return;
		}
		const text = state.doc.toString();
		const nodes = syntaxNodes(state, ranges[0].from, ranges[ranges.length - 1].to);
		if (!nodes) {
			new Notice(ui.failed(ui.notReady));
			return;
		}
		let conversion: Conversion;
		try {
			converter.useOwnWords(this.settings.words.map(word => ownWordShown(word, this.settings.menu)));
			conversion = converter.convert(target, text, segment(text, nodes, ranges));
		}
		catch (error) {
			new Notice(error instanceof InvariantError ? ui.notAligned : ui.failed(message(error)));
			return;
		}
		const scripts = sourceScripts(conversion.pieces);
		const direction = scripts.length ? ui.direction(scripts.map(s => ui.scripts[s]), ui.targets[target]) : '';
		this.write(open, view, conversion, direction, target, holdsHeading(nodes));
	}

	/** Writes the conversion in one transaction, and says so; or shows what could not be settled. */
	private write(open: Open, view: EditorView, conversion: Conversion, direction: string, target: Target, headings: boolean): void {
		const ui = this.ui;
		const ranges = rangesOf(open, view.state);
		const followed = headings ? this.follow(open, view.state, edits(conversion.pieces), link => ranges.some(r => r.from <= link.from && link.to <= r.to)) : null;
		const before = view.state.doc.toString();
		const { pieces, rest } = withLinks(conversion.pieces, followed?.links ?? []);
		const changes = [...edits(pieces), ...rest];
		const transaction = view.state.update(writing(changes));
		if (changes.length) view.dispatch(transaction);
		const moved = (at: number): number => transaction.changes.mapPos(at, -1);
		const written: Written = { pieces, moved, ranges: ranges.map(r => ({ from: moved(r.from), to: transaction.changes.mapPos(r.to, 1) })) };
		const looked = this.look(view.state, fromSimplified(written), target) ?? [];
		const sheet = sheetOf(target, view.state.doc.toString(), toLookOver(looked, written, this.loaded?.settled(target) ?? (() => false)), written);
		if (sheet) this.keep(open.note, sheet);
		const changed = changedCount(conversion.pieces);
		const { kept, sent, unrouted } = conversion.report;
		const lines: string[] = [];
		if (direction) lines.push(changed ? ui.done(direction, changed) : ui.nothingToChange(direction));
		else if (sent + unrouted) lines.push(ui.alreadyTarget(ui.targets[target]));
		else if (kept.structure) lines.push(ui.onlyKept);
		const extension = extensionForms(conversion.pieces);
		if (extension.length) lines.push(ui.extensionForms(extension.slice(0, 5).join(' '), extension.length));
		if (kept.properties) lines.push(ui.keptProperties);
		if (kept.unknown) lines.push(ui.keptUnknown(kept.unknown));
		if (kept['partial-wikilink']) lines.push(ui.keptPartialLink(kept['partial-wikilink']));
		if (followed) void this.lost.add(open.editor, open.info, before, followed);
		if (!sheet?.words.length) new Notice(lines.join('\n'));
		else if (undecided(sheet)) {
			new Notice(lines.join('\n'));
			void this.check(open, sheet);
		}
		else this.offer(lines, ui.check(new Set(sheet.words.map(w => w.forms[0])).size), open, sheet);
	}

	/** What changes to a note do to the links to its headings (decision 98). */
	private follow({ info }: Open, state: EditorState, changes: Change[], within: (link: Range) => boolean): Followed | null {
		const nodes = changes.length ? syntaxNodes(state, 0, state.doc.length) : null;
		return nodes && followHeadings(state.doc.toString(), nodes, changes, path => !!info.file && this.app.metadataCache.getFirstLinkpathDest(path, info.file.path) === info.file, within);
	}

	private keep(note: object, sheet: Sheet): void {
		this.sheets.set(note, withSheet(this.sheets.get(note) ?? [], sheet));
	}

	/** Says something, with a button that opens a list. */
	private offer(lines: readonly string[], button: string, open: Open, of: Sheet | 'note' | 'selection'): void {
		new Notice(createFragment(f => {
			f.createDiv({ text: lines.join('\n') });
			f.createEl('button', { cls: 'cjk-academic-convert-check', text: button }, el => el.addEventListener('click', () => void this.check(open, of)));
		}), OFFER);
	}

	/** The words to look over in ranges of a note written for a target; null if the parser does not get there. */
	private look(state: EditorState, ranges: Range[], target: Target): Piece[] | null {
		if (!this.loaded || !ranges.length) return [];
		const nodes = syntaxNodes(state, ranges[0].from, ranges[ranges.length - 1].to);
		if (!nodes) return null;
		const text = state.doc.toString();
		return this.loaded.review(target, text, segment(text, nodes, ranges));
	}

	/**
	 * Shows the list to look over, as the note is now (decision 88), and writes what the user changes in it in one
	 * transaction. The list of one conversion; or what is selected; or, where nothing is, all that was converted or
	 * looked over in the note.
	 */
	private async check(open: Open, of: Sheet | 'note' | 'selection' = 'selection'): Promise<void> {
		const ui = this.ui;
		const { editor, note } = open;
		try {
			// The button of a notice is there for a while: the user may have gone on to another note.
			const view = stillOpen(open) ? viewOf(editor) : null;
			if (!view) {
				new Notice(ui.checkElsewhere);
				return;
			}
			const selecting = of === 'selection' && rangesOf(open, view.state).length > 0;
			// Selected text may not have been converted here: it is looked over now.
			const converter = selecting ? await this.loadConverter() : null;
			const state = view.state;
			const text = state.doc.toString();
			const ranges = selecting ? rangesOf(open, state) : [];
			const { standard } = this.settings;
			let sheets = typeof of === 'object' ? [of] : holding(this.sheets.get(note) ?? [], standard);
			let simplified = false;
			if (converter) {
				if (!ranges.some(r => countHan(text, r.from, r.to))) {
					new Notice(ui.noHan);
					return;
				}
				converter.useOwnWords(this.settings.words.map(word => ownWordShown(word, this.settings.menu)));
				const found = lookOver(sheets, text, ranges, standard, converter, target => this.look(state, ranges, target) ?? unparsed(ui));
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
			const { words: standing, selected } = together(sheets, text);
			const words = standing.filter(w => !selecting || ranges.some(r => r.from <= w.from && w.to <= r.to));
			const nodes = words.length ? syntaxNodes(state, 0, state.doc.length) ?? unparsed(ui) : [];
			const { pieces, at } = piecesOf(text, segment(text, nodes, [{ from: 0, to: text.length }]), words);
			if (!pieces.length) {
				new Notice(simplified ? ui.checkSimplified : ui.checkNone);
				return;
			}
			new ConfirmModal(this.app, ui, { note: text, pieces, questions: rowsOf(pieces), meanings: (target, forms, crossed) => this.loaded?.meaningsOf(target, forms, crossed) ?? new Map<string, never>(), closed: (choices, left) => {
				editor.focus();
				const lines: string[] = [];
				if (choices.size) {
					const now = viewOf(editor);
					if (now?.state.doc.eq(state.doc) && stillOpen(open)) {
						const made = chosen(pieces, at, choices);
						// The links in what was selected, then or now.
						const followed = holdsHeading(nodes) ? this.follow(open, state, made, link => [...selected, ...ranges].some(r => r.from <= link.from && link.to <= r.to)) : null;
						now.dispatch(writing(joinLinks(made, followed?.links ?? [])));
						lines.push(ui.checkWritten(changedCount(pieces, choices)));
						if (followed) void this.lost.add(open.editor, open.info, state.doc.toString(), followed);
					}
					else lines.push(ui.checkChanged);
				}
				// Only the list of a conversion just made: opened later, it was looked at before.
				if (left && typeof of === 'object') this.offer([...lines, ui.askLeft(left)], ui.checkTitle, open, of);
				else if (lines.length) new Notice(lines.join('\n'));
			} }).open();
		}
		catch (error) {
			new Notice(ui.checkFailed(message(error)));
		}
	}
}
