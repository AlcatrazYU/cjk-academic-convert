// The settings page: the standard "Convert to Traditional Chinese" follows (decisions 9 and 40), and the
// user's own characters and words (decision 85), in a group and a list as Obsidian lists settings from
// 1.13 (as onenote-ferry's page does).

import { PluginSettingTab } from 'obsidian';
import type { App, Plugin, Setting, SettingDefinitionItem } from 'obsidian';
import type { Converter } from '../core/convert.ts';
import { ownWordFits } from '../core/own.ts';
import type { OwnWord } from '../core/own.ts';
import type { Standard, UiStrings } from './i18n.ts';
import { followed, ownWordsOf } from './logic.ts';
import type { Script } from './logic.ts';

export interface Settings {
	standard: Standard;
	words: OwnWord[];
}

const STANDARDS: readonly Standard[] = ['gov', 'tw', 'hk'];
const FORMS: readonly Script[] = ['s', 't', 'j'];

const isStandard = (value: unknown): value is Standard => typeof value === 'string' && (STANDARDS as readonly string[]).includes(value);

/** The settings as saved, whatever was saved. */
export function settingsOf(data: unknown): Settings {
	const { standard, words } = (data ?? {}) as { standard?: unknown; words?: unknown };
	return { standard: isStandard(standard) ? standard : 'gov', words: ownWordsOf(words) };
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
	private readonly typed = new WeakMap<OwnWord, Set<Script>>();
	// Obsidian tells rows apart by their names.
	private readonly names = new WeakMap<OwnWord, string>();
	private rows = 0;
	// The words added while the page is open whose last field the user has not chosen yet.
	private readonly unsaid = new WeakSet<OwnWord>();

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
		];
	}

	getControlValue(key: string): unknown {
		return key === 'standard' ? this.host.settings.standard : undefined;
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		if (key !== 'standard' || !isStandard(value)) return;
		this.host.settings.standard = value;
		await this.host.saveSettings();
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
	 * A word: a field for each script, named above the first row. The first one typed fills in the
	 * others, which can be put right.
	 */
	private wordRow(setting: Setting, word: OwnWord, first: boolean): void {
		const { ui } = this.host;
		setting.setName('').setClass('cjk-academic-convert-word');
		const fields = new Map<Script, HTMLInputElement>();
		const show = (): void => {
			for (const [form, input] of fields) if (input.value !== word[form]) input.value = word[form];
			const wrong = FORMS.every(form => word[form]) && !ownWordFits(word);
			setting.setDesc(wrong ? ui.ownWordWrong : '');
			setting.settingEl.toggleClass('is-wrong', wrong);
			asks.value = String(!!word.ask);
		};
		for (const form of FORMS) {
			const field = setting.controlEl.createEl('label', { cls: 'cjk-academic-convert-form' });
			if (first) field.createDiv({ cls: 'cjk-academic-convert-form-name', text: ui.ownForms[form] });
			const input = field.createEl('input', { type: 'text', value: word[form], attr: { 'aria-label': ui.ownForms[form], spellcheck: 'false' } });
			fields.set(form, input);
			const change = async (): Promise<void> => {
				const converter = await this.host.loadConverter();
				const old = word[form];
				const typed = input.value.trim();
				if (typed === old) return;
				this.typed.set(word, new Set([...(this.typed.get(word) ?? []), form]));
				const from = (value: string): OwnWord => converter.ownWord(form, value, this.host.settings.standard);
				Object.assign(word, followed(word, form, from(old), from(typed), this.typed.get(word)!));
				for (const [other, box] of fields) if (other !== form) box.value = word[other];
				if (this.unsaid.has(word) && ownWordFits(word)) word.ask = converter.betterAsked(word, [this.host.settings.standard, 'jp']);
				asks.value = String(!!word.ask);
				await this.host.saveSettings();
				if (activeDocument.activeElement !== input) show();
			};
			// Not while an input method is still composing.
			input.addEventListener('input', event => {
				if (!(event as InputEvent).isComposing) void change();
			});
			input.addEventListener('compositionend', () => void change());
			input.addEventListener('blur', show);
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
		show();
	}
}
