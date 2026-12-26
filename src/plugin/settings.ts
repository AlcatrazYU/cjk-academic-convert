// The settings page, from the whole to the exceptions: the conversions the menus show (decision 101), the
// standard "Convert to Traditional Chinese" follows (decisions 9 and 40), and the user dictionary (decision
// 85), which grows; under it, where the data comes from (the licence of KANJIDIC2 asks to say so), and last, where to
// say that something was converted wrongly (decision 108): the README and a notice call that row the last one. In groups
// and a list, as Obsidian lists settings from 1.13 (as onenote-ferry's page does).

import { PluginSettingTab, Scope } from 'obsidian';
import type { App, Plugin, Setting, SettingDefinitionItem } from 'obsidian';
import type { Converter } from '../core/convert.ts';
import { EXTRAS, ownWordFits, ownWordShown } from '../core/own.ts';
import type { Extra, OwnWord } from '../core/own.ts';
import { STANDARDS } from '../core/tables.ts';
import type { Standard } from '../core/tables.ts';
import { feedbackUrl } from './feedback.ts';
import type { UiStrings } from './i18n.ts';
import { CONVERSIONS, followed, isStandard, menuOf, ownWordsOf } from './logic.ts';
import type { Command, Script } from './logic.ts';

const SOURCES = 'https://github.com/AlcatrazYU/cjk-academic-convert/blob/main/THIRD_PARTY_LICENSES.md';

export interface Settings {
	standard: Standard;
	menu: Record<Command, boolean>;
	words: OwnWord[];
}

// A word's fields, in the order of the conversions. Kyujitai and hanja have theirs where the menus show them.
type Field = Script | Extra;
const FORMS: readonly Script[] = ['s', 't', 'j'];
const FIELDS: readonly Field[] = [...FORMS, ...EXTRAS];
const isExtra = (field: Field): field is Extra => (EXTRAS as readonly Field[]).includes(field);

/** The settings as saved, whatever was saved. */
export function settingsOf(data: unknown): Settings {
	const { standard, menu, words } = (data ?? {}) as { standard?: unknown; menu?: unknown; words?: unknown };
	return { standard: isStandard(standard) ? standard : 'gov', menu: menuOf(menu), words: ownWordsOf(words) };
}

export interface SettingsHost extends Plugin {
	settings: Settings;
	ui: UiStrings;
	saveSettings(): Promise<void>;
	loadConverter(): Promise<Converter>;
}

export class ConvertSettingTab extends PluginSettingTab {
	private readonly host: SettingsHost;
	// The forms the user typed, by word, while the page is open: they are not filled in again.
	private readonly typed = new WeakMap<OwnWord, Set<Field>>();
	// How to show each word's row again, once the converter is there or a setting above has changed.
	private readonly shows = new WeakMap<OwnWord, (typing?: boolean) => void>();
	// The words whose first form was typed as kyujitai or hanja: the others grow with it.
	private readonly grown = new WeakSet<OwnWord>();
	// What a field held before the user emptied it, while they have typed nothing else there.
	private readonly emptied = new WeakMap<OwnWord, { field: Field; was: string }>();
	private converter: Converter | null = null;
	// Obsidian tells rows apart by their names.
	private readonly names = new WeakMap<OwnWord, string>();
	private rows = 0;
	// The words added while the page is open whose last field the user has not chosen yet.
	private readonly unsaid = new WeakSet<OwnWord>();
	private closePicker: () => void = () => {};

	constructor(app: App, host: SettingsHost) {
		super(app, host);
		this.host = host;
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		const ui = this.host.ui;
		const { words } = this.host.settings;
		return [
			{
				type: 'group',
				items: [
					{
						name: ui.settingMenu,
						desc: ui.settingMenuDesc,
						aliases: CONVERSIONS.map(key => ui.conversions[key]),
						render: setting => this.menuRow(setting),
					},
					{
						name: ui.settingStandard,
						desc: ui.settingStandardDesc,
						control: { type: 'dropdown', key: 'standard', options: Object.fromEntries(STANDARDS.map(s => [s, ui.standards[s]])) },
					},
					{
						name: ui.ownWords,
						desc: ui.ownWordsDesc,
						render: setting => {
							setting.addButton(button => button.setButtonText(ui.ownWordAdd).onClick(() => this.addWord()));
						},
					},
				],
			},
			{
				type: 'list',
				cls: 'cjk-academic-convert-words',
				visible: () => words.length > 0,
				items: words.map((word, i) => ({ name: this.rowName(word), searchable: false, render: (setting: Setting) => this.wordRow(setting, word, i === 0) })),
				onDelete: index => {
					words.splice(index, 1);
					void this.host.saveSettings();
					this.update();
				},
			},
			{
				type: 'group',
				items: [
					{
						name: ui.sources,
						desc: ui.sourcesDesc,
						render: setting => {
							setting.addButton(button => button.setButtonText(ui.sourcesOpen).onClick(() => window.open(SOURCES)));
						},
					},
					{
						name: ui.feedback,
						desc: ui.feedbackDesc,
						render: setting => {
							setting.addButton(button =>
								button.setButtonText(ui.feedbackOpen).onClick(() => {
									window.open(feedbackUrl(ui.feedbackForm, this.host.manifest.version, this.host.settings.standard));
								}),
							);
						},
					},
				],
			},
		];
	}

	getControlValue(key: string): unknown {
		return key === 'standard' ? this.host.settings.standard : undefined;
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		if (key !== 'standard' || !isStandard(value)) return;
		this.host.settings.standard = value;
		this.showWords();
		await this.host.saveSettings();
	}

	/** Every word again: its fields are those of the conversions selected, its Traditional form that of the standard. */
	private showWords(typing = false): void {
		for (const word of this.host.settings.words) this.shows.get(word)?.(typing);
	}

	/** What a field of a word shows: what the user gave, or else what the plugin writes. */
	private shown(word: OwnWord, field: Field): string {
		const { menu, standard } = this.host.settings;
		if (field === 's' || field === 'j') return word[field];
		const given = word[field] ?? '';
		if (!word.t || (field === 't' ? (word.standard ?? standard) === standard : given || !menu[field])) return given;
		if (this.converter) return this.converter.ownForm(field === 't' ? standard : field, word);
		void this.host.loadConverter().then(converter => {
			if (this.converter) return;
			this.converter = converter;
			this.showWords(true);
		});
		return given;
	}

	/**
	 * The conversions the menus show: a button that looks like a dropdown and says how many, and under it a
	 * box for each, which stays open while they are ticked. Obsidian has no control for several of a list,
	 * and its menus close at each click.
	 */
	private menuRow(setting: Setting): void {
		const { settings, ui } = this.host;
		const control = setting.controlEl.createDiv({ cls: 'cjk-academic-convert-picker' });
		const button = control.createEl('button', { cls: 'dropdown', attr: { type: 'button', 'aria-expanded': 'false' } });
		const panel = control.createDiv({ cls: 'cjk-academic-convert-picker-panel', attr: { role: 'group', 'aria-label': ui.settingMenu } });
		const count = (): void => {
			const text = ui.settingMenuCount(CONVERSIONS.filter(key => settings.menu[key]).length);
			button.setText(text);
			button.setAttribute('aria-label', `${ui.settingMenu}: ${text}`);
		};
		for (const key of CONVERSIONS) {
			const label = panel.createEl('label');
			const box = label.createEl('input', { type: 'checkbox' });
			box.checked = settings.menu[key];
			label.createSpan({ text: ui.conversions[key] });
			box.addEventListener('change', () => {
				settings.menu[key] = box.checked;
				count();
				this.showWords();
				void this.host.saveSettings();
			});
		}
		count();
		// Escape closes the list, and not the settings with it.
		const scope = new Scope(this.app.scope);
		const outside = (event: Event): void => {
			const target = event.target as Node;
			// A click on a box's name gives the keyboard to the page around it: that is not to leave the list.
			if (!control.contains(target) && !(event.type === 'focusin' && target.contains(control))) close();
		};
		const close = (): void => {
			if (!control.hasClass('is-open')) return;
			control.removeClass('is-open');
			button.setAttribute('aria-expanded', 'false');
			this.app.keymap.popScope(scope);
			for (const type of ['pointerdown', 'focusin']) control.doc.removeEventListener(type, outside, true);
		};
		scope.register([], 'Escape', () => {
			close();
			button.focus();
			return false;
		});
		button.addEventListener('click', () => {
			if (control.hasClass('is-open')) {
				close();
				return;
			}
			control.addClass('is-open');
			button.setAttribute('aria-expanded', 'true');
			this.app.keymap.pushScope(scope);
			for (const type of ['pointerdown', 'focusin']) control.doc.addEventListener(type, outside, true);
		});
		this.closePicker = close;
	}

	/** The page closes: nothing of the list stays behind. */
	hide(): void {
		this.closePicker();
		super.hide();
	}

	private rowName(word: OwnWord): string {
		const name = this.names.get(word) ?? `${this.host.ui.ownWords} ${++this.rows}`;
		this.names.set(word, name);
		return name;
	}

	private addWord(): void {
		const word: OwnWord = { s: '', t: '', j: '', ask: false };
		this.unsaid.add(word);
		this.host.settings.words.push(word);
		this.update();
		const rows = this.containerEl.querySelectorAll<HTMLElement>('.cjk-academic-convert-word');
		rows[rows.length - 1]?.querySelector('input')?.focus();
	}

	/**
	 * A word: a field for each form, named above the first row. The first one typed fills in the
	 * others, which can be put right.
	 */
	private wordRow(setting: Setting, word: OwnWord, first: boolean): void {
		const { ui } = this.host;
		setting.setName('').setClass('cjk-academic-convert-word');
		const fields = new Map<Field, HTMLInputElement>();
		const fill = (but?: Field): void => {
			for (const [field, input] of fields) {
				const value = this.shown(word, field);
				if (field !== but && input.value !== value) input.value = value;
			}
			asks.value = String(!!word.ask);
		};
		const show = (typing = true): void => {
			const { menu } = this.host.settings;
			for (const extra of EXTRAS) fields.get(extra)!.parentElement!.toggle(menu[extra]);
			// Not over what is being typed.
			fill(typing ? [...fields].find(([, input]) => input === input.doc.activeElement)?.[0] : undefined);
			const wrong = FIELDS.some(field => word[field]) && !ownWordFits(ownWordShown(word, menu));
			setting.setDesc(wrong ? ui.ownWordWrong : '');
			setting.settingEl.toggleClass('is-wrong', wrong);
		};
		for (const field of FIELDS) {
			const label = setting.controlEl.createEl('label', { cls: 'cjk-academic-convert-form' });
			if (first) label.createDiv({ cls: 'cjk-academic-convert-form-name', text: ui.ownForms[field] });
			const input = label.createEl('input', { type: 'text', attr: { 'aria-label': ui.ownForms[field], spellcheck: 'false' } });
			fields.set(field, input);
			const change = async (): Promise<void> => {
				this.converter ??= await this.host.loadConverter();
				const { settings } = this.host;
				if (input.value.trim() === this.shown(word, field)) return;
				this.type(this.converter, word, field, input.value.trim());
				if (this.unsaid.has(word) && ownWordFits(ownWordShown(word, settings.menu))) word.ask = this.converter.betterAsked(word, [settings.standard, 'jp']);
				fill(field);
				await this.host.saveSettings();
				if (activeDocument.activeElement !== input) show();
			};
			let changed = Promise.resolve();
			// Not while an input method is still composing.
			input.addEventListener('input', event => {
				if (!(event).isComposing) changed = change();
			});
			input.addEventListener('compositionend', () => {
				changed = change();
			});
			// What was typed last may still wait for the tables.
			input.addEventListener('blur', () => void changed.then(() => this.fillIn(word)).then(() => show()));
		}
		// Written so at every place, or asked about.
		const field = setting.controlEl.createEl('label', { cls: 'cjk-academic-convert-asks' });
		// Its name keeps its room in every row, so that the fields of the rows are as wide.
		field.createDiv({ cls: 'cjk-academic-convert-form-name', text: ui.ownAsk }).toggleClass('is-room', !first);
		const asks = field.createEl('select', { cls: 'dropdown', attr: { 'aria-label': ui.ownAsk } });
		for (const [value, text] of [['false', ui.ownAsks.always], ['true', ui.ownAsks.ask]] as const) asks.createEl('option', { value, text });
		asks.addEventListener('change', () => {
			word.ask = asks.value === 'true';
			this.unsaid.delete(word);
			void this.host.saveSettings();
		});
		this.shows.set(word, show);
		show();
	}

	/** A form left empty is what the plugin writes for the first of the others. */
	private async fillIn(word: OwnWord): Promise<void> {
		const given = FORMS.find(form => word[form]);
		const missing = FORMS.filter(form => !word[form]);
		if (!given || !missing.length || !this.converter) return;
		const made = this.converter.ownWord(given, word[given], this.host.settings.standard);
		for (const form of missing) word[form] = made[form];
		this.emptied.delete(word);
		await this.host.saveSettings();
	}

	/** A form was typed: the others follow it, where the user has not typed them. */
	private type(converter: Converter, word: OwnWord, field: Field, value: string): void {
		const { standard } = this.host.settings;
		// From here on the Traditional form is one of the standard chosen now.
		word.t = converter.ownForm(standard, word);
		word.standard = standard;
		const typed = this.typed.get(word) ?? new Set();
		const emptied = this.emptied.get(word);
		const was = emptied?.field === field ? emptied.was : (word[field] ?? '');
		this.emptied.delete(word);
		// Emptied: the others stay until something else is typed there; left so, it is filled in again.
		if (!value && !isExtra(field)) {
			this.emptied.set(word, { field, was });
			typed.delete(field);
			word[field] = '';
			return;
		}
		const from = (form: Script, text: string): OwnWord => converter.ownWord(form, text, standard);
		const write = (now: OwnWord): void => FORMS.forEach(form => (word[form] = now[form]));
		const scripts = new Set(FORMS.filter(form => typed.has(form) || form === field));
		if (!isExtra(field)) {
			this.grown.delete(word);
			write(followed(word, field, from(field, was), from(field, value), scripts));
		} else {
			if (FORMS.every(form => !word[form])) this.grown.add(word);
			if (this.grown.has(word)) write(from('t', value));
			delete word[field];
			// What the plugin writes anyway is not kept: it follows the Traditional form.
			if (value && value !== converter.ownForm(field, word)) word[field] = value;
		}
		this.typed.set(word, typed.add(field));
	}
}
