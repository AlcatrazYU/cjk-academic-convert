// The links that lost the heading they point to when it was converted (decisions 98 and 118). Nothing outside the
// selection is written (hard rule 4), so the user corrects them: a notice names the notes, opens each at the link,
// and goes by the links as they are now. It stays until it is clicked, and can be shown again.

import { debounce, MarkdownView, Notice, parseLinktext, resolveSubpath } from 'obsidian';
import type { App, Editor, MarkdownFileInfo, Plugin, TFile } from 'obsidian';
import { canvasLinks } from '../core/headings.ts';
import type { Followed } from '../core/headings.ts';
import { viewOf } from './editor.ts';
import type { UiStrings } from './i18n.ts';

interface Converted {
	/** What the links that lost their heading have after the path. */
	subs: Set<string>;
	/** The text before the conversion, until Obsidian has read the headings anew; and how many links in the note itself lost theirs. */
	before: string | null;
	own: number;
	/** Where it was converted. */
	editor: Editor;
	info: MarkdownFileInfo;
}

interface Found {
	from: TFile;
	count: number;
	line: number | undefined;
}

export class LostLinks {
	/** The converted notes since Obsidian opened. Never saved. */
	private readonly converted = new Map<TFile, Converted>();
	private found: Found[] = [];
	private notice: Notice | null = null;
	private round = 0;
	private readonly app: App;
	private readonly ui: () => UiStrings;

	constructor(plugin: Plugin, ui: () => UiStrings) {
		this.app = plugin.app;
		this.ui = ui;
		const { metadataCache, vault, workspace } = this.app;
		const later = debounce(() => void this.refresh(), 300, true);
		plugin.registerEvent(metadataCache.on('changed', (file, text) => {
			const note = this.converted.get(file);
			// Not while something newer than what Obsidian has read is in the editor.
			if (note && text !== note.before && (this.textOf(file, note) ?? text) === text) note.before = null;
			if (this.converted.size) later();
		}));
		plugin.registerEvent(vault.on('modify', file => {
			if (this.converted.size && file.path.endsWith('.canvas')) later();
		}));
		// A note deleted has no links any more; one renamed is listed by its new name.
		plugin.registerEvent(metadataCache.on('deleted', () => {
			if (this.converted.size) later();
		}));
		plugin.registerEvent(vault.on('rename', () => {
			if (this.converted.size) later();
		}));
		// Undone before the note was saved: Obsidian has nothing to read anew.
		plugin.registerEvent(workspace.on('editor-change', (_, { file }) => {
			if (file && typeof this.converted.get(file)?.before === 'string') later();
		}));
		plugin.register(() => this.notice?.hide());
	}

	/** How many there are now. */
	get count(): number {
		return this.found.reduce((n, { count }) => n + count, 0);
	}

	/** A note was converted: says so if links lost their heading. */
	async add(editor: Editor, info: MarkdownFileInfo, before: string, { lost, loses }: Followed): Promise<void> {
		const { file } = info;
		// The text of a card of a canvas: nothing links to its headings.
		if (!file) return;
		const links = (await this.linksTo(file)).filter(({ sub }) => loses(sub));
		if (!lost && links.every(({ from }) => from === file)) return;
		const subs = this.converted.get(file)?.subs ?? new Set<string>();
		for (const { sub } of links) subs.add(sub);
		this.converted.set(file, { subs, before, own: lost, editor, info });
		await this.show();
	}

	async show(): Promise<void> {
		if (!(await this.find())) return;
		this.notice?.hide();
		this.notice = this.found.length ? new Notice(this.message(), 0) : null;
		if (!this.notice) new Notice(this.ui().lostNone);
	}

	/** What is shown, after something changed. */
	private async refresh(): Promise<void> {
		if (!(await this.find()) || !this.notice?.containerEl.isConnected) return;
		if (this.found.length) this.notice.setMessage(this.message());
		else await this.show();
	}

	private message(): DocumentFragment {
		const ui = this.ui();
		const name = ({ from }: Found): string => (from.extension === 'md' ? from.basename : from.name);
		return createFragment(f => {
			f.createDiv({ text: ui.lostLinks(this.count) });
			const list = f.createDiv({ cls: 'cjk-academic-convert-lost' });
			for (const found of this.found) {
				// Notes of one name in several folders are told apart by the folder.
				const alike = this.found.some(other => other !== found && name(other) === name(found));
				const row = list.createDiv();
				row.createEl('a', { href: '#', text: alike ? found.from.path.replace(/\.md$/, '') : name(found) }, a => a.addEventListener('click', event => {
					event.preventDefault();
					// A click on the notice closes it.
					event.stopPropagation();
					void this.open(found);
				}));
				if (found.count > 1) row.createSpan({ text: ` × ${found.count}` });
			}
			f.createDiv({ cls: 'cjk-academic-convert-lost-hint', text: ui.lostAgain });
		});
	}

	/** Opens a note where the first of its links stands, in the tab that has it or a new one: the converted note stays open. */
	private async open({ from, line }: Found): Promise<void> {
		const { workspace } = this.app;
		const leaf = workspace.getLeavesOfType('markdown').find(({ view }) => view instanceof MarkdownView && view.file === from) ?? workspace.getLeaf('tab');
		await leaf.openFile(from, { active: true, ...(line === undefined ? {} : { eState: { line } }) });
	}

	/** Looks for them as the notes are now; false if a later look has begun. */
	private async find(): Promise<boolean> {
		const round = ++this.round;
		const found = new Map<TFile, Found>();
		const add = (from: TFile, line: number | undefined, count = 1): void => {
			const had = found.get(from);
			found.set(from, { from, count: (had?.count ?? 0) + count, line: had ? had.line : line });
		};
		for (const [file, note] of this.converted) {
			const { subs, before, own } = note;
			const cache = this.app.metadataCache.getFileCache(file);
			if (!cache || this.app.vault.getFileByPath(file.path) !== file) continue;
			const text = before === null ? undefined : this.textOf(file, note);
			// Until Obsidian has read the converted headings, it cannot tell which links lost theirs. It can once it has,
			// or if the conversion was undone: an earlier one may still stand.
			const unread = text !== undefined && text !== before;
			if (unread && own) add(file, undefined, own);
			for (const { from, sub, line } of await this.linksTo(file)) {
				if (subs.has(sub) && (unread ? from !== file : !resolveSubpath(cache, sub))) add(from, line);
			}
		}
		if (round !== this.round) return false;
		this.found = [...found.values()];
		return true;
	}

	/** The text of a note open in an editor; of one that was closed, what Obsidian has read is right. */
	private textOf(file: TFile, { editor, info }: Converted): string | undefined {
		// Where it was converted: Obsidian brings its other tabs up to date a moment later. The editor of a note that is read is not.
		if (info.file === file && viewOf(editor)?.dom.isConnected) return info instanceof MarkdownView ? info.getViewData() : editor.getValue();
		for (const { view } of this.app.workspace.getLeavesOfType('markdown')) if (view instanceof MarkdownView && view.file === file) return view.getViewData();
		return undefined;
	}

	/** The links to the headings of a note, in every note and canvas. */
	private async linksTo(file: TFile): Promise<Array<{ from: TFile; sub: string; line: number | undefined }>> {
		const { metadataCache, vault } = this.app;
		const out: Array<{ from: TFile; sub: string; line: number | undefined }> = [];
		for (const [path, to] of Object.entries(metadataCache.resolvedLinks)) {
			const from = path === file.path || to[file.path] ? vault.getFileByPath(path) : null;
			if (!from) continue;
			const cache = metadataCache.getFileCache(from);
			const links = from.extension === 'canvas'
				? canvasLinks(await vault.cachedRead(from).catch(() => '')).map(link => ({ link, line: undefined }))
				: [
					...[...cache?.links ?? [], ...cache?.embeds ?? []].map(({ link, position }) => ({ link, line: position.start.line })).sort((x, y) => x.line - y.line),
					...(cache?.frontmatterLinks ?? []).map(({ link }) => ({ link, line: undefined })),
				];
			for (const { link, line } of links) {
				const { path: linkpath, subpath: sub } = parseLinktext(link);
				if (sub && (linkpath ? metadataCache.getFirstLinkpathDest(linkpath, path) === file : from === file)) out.push({ from, sub, line });
			}
		}
		return out;
	}
}
