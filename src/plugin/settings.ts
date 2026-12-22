// The settings page: one setting, the standard "Convert to Traditional Chinese" follows (decisions 9
// and 40), in a setting group as Obsidian lists settings from 1.13 (as onenote-ferry's page does).

import { PluginSettingTab } from 'obsidian';
import type { App, Plugin, SettingDefinitionItem } from 'obsidian';
import type { Standard, UiStrings } from './i18n.ts';

export interface Settings {
	standard: Standard;
}

export const DEFAULT_SETTINGS: Settings = { standard: 'gov' };

const STANDARDS: readonly Standard[] = ['gov', 'tw', 'hk'];

export const isStandard = (value: unknown): value is Standard => typeof value === 'string' && (STANDARDS as readonly string[]).includes(value);

export interface SettingsHost extends Plugin {
	settings: Settings;
	ui: UiStrings;
	saveSettings(): Promise<void>;
}

export class ConvertSettingTab extends PluginSettingTab {
	private readonly host: SettingsHost;

	constructor(app: App, host: SettingsHost) {
		super(app, host);
		this.host = host;
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		const ui = this.host.ui;
		return [
			{
				type: 'group',
				items: [
					{
						name: ui.settingStandard,
						desc: ui.settingStandardDesc,
						control: { type: 'dropdown', key: 'standard', options: Object.fromEntries(STANDARDS.map(s => [s, ui.standards[s]])) },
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
		await this.host.saveSettings();
	}
}
