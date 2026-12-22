// The confirmation window (decisions 11 and 59; Internal-6 §10): one setting row per place the
// converter cannot settle, built from Obsidian's own parts as onenote-ferry's import window is. The
// row's name is the converted text around the place with the place highlighted; its description
// says why it is asked; its controls are a pencil button to type one's own form and a dropdown of the
// forms, each with its meaning. The footer says what will happen, with one button to do it; the
// close button or Esc writes nothing.

import { ButtonComponent, Modal, Notice, Scope, SettingGroup, TextComponent } from 'obsidian';
import type { App, DropdownComponent, Setting } from 'obsidian';
import { typedChoice } from '../core/convert.ts';
import type { Piece } from '../core/convert.ts';
import type { DoubtRow, Place } from '../core/doubt.ts';
import { isHan } from '../core/han.ts';
import type { UiStrings } from './i18n.ts';
import { changedCount, choicesByPiece, contextOf, glossMeanings, meaningOf, placeIndex, shownForm } from './logic.ts';

export interface ConfirmRequest {
	pieces: Piece[];
	rows: DoubtRow[];
	direction: string;
	/** Called once, on Convert, with the user's choices by piece and place index. */
	convert: (choices: Map<Piece, Map<number, string>>) => void;
}

export class ConfirmModal extends Modal {
	private readonly ui: UiStrings;
	private readonly request: ConfirmRequest;
	private readonly index: Map<Place, { piece: Piece; index: number }>;
	/** The chosen form per row, where it is not the first. */
	private readonly chosen = new Map<DoubtRow, string>();
	private readonly summaryEl: HTMLElement;
	/** Ends the edit under way, if any (true: keep what was typed). */
	private endEdit: ((keep: boolean) => void) | null = null;
	private finished = false;

	constructor(app: App, ui: UiStrings, request: ConfirmRequest) {
		super(app);
		this.ui = ui;
		this.request = request;
		this.index = placeIndex(request.pieces);
		this.modalEl.addClass('cjk-academic-convert-confirm');
		this.setTitle(ui.modalTitle);
		const body = this.contentEl.createDiv('cjk-academic-convert-body');
		const group = new SettingGroup(body);
		for (const row of request.rows) group.addSetting(setting => this.row(setting, row));
		const footer = this.contentEl.createDiv('modal-button-container cjk-academic-convert-footer');
		this.summaryEl = footer.createDiv('cjk-academic-convert-summary');
		new ButtonComponent(footer).setButtonText(ui.convert).setCta().onClick(() => this.finish());
		// Enter converts, as the button does (an edit under way takes Enter for itself).
		this.scope.register([], 'Enter', evt => {
			if (evt.isComposing) return;
			this.finish();
			return false;
		});
		this.updateSummary();
	}

	private current(row: DoubtRow): string {
		return this.chosen.get(row) ?? row.choices[0]!;
	}

	private row(setting: Setting, row: DoubtRow): void {
		const ui = this.ui;
		const first = row.places[0]!;
		const at = this.index.get(first);
		let mark: HTMLElement | null = null;
		if (at) {
			const ctx = contextOf(at.piece, first);
			setting.setName(createFragment(f => {
				f.appendText(`${ctx.cutBefore ? '…' : ''}${ctx.before}`);
				mark = f.createEl('mark', { text: shownForm(row.choices[0]!) });
				f.appendText(`${ctx.after}${ctx.cutAfter ? '…' : ''}`);
			}));
		}
		else setting.setName(shownForm(row.source));
		setting.nameEl.addClass('cjk-academic-convert-context');

		const meanings = glossMeanings(row.gloss);
		const labelled = row.choices.map(c => [shownForm(c), meaningOf(c, row.choices, meanings)] as const);
		const known = labelled.filter(([, m]) => m);
		const reason = known.length ? ui.reasonMeanings(known)
			: first.kind === 'overlap' ? ui.reasonWords
			: ui.reasonForms;
		setting.setDesc(row.places.length > 1 ? `${reason}${ui.together(row.places.length)}` : reason);

		let dropdown: DropdownComponent | null = null;
		const choose = (value: string): void => {
			if (value === row.choices[0]) this.chosen.delete(row);
			else this.chosen.set(row, value);
			dropdown?.setValue(value);
			mark?.setText(shownForm(value));
			this.updateSummary();
		};
		setting.addExtraButton(button => button.setIcon('pencil').setTooltip(ui.edit).onClick(() => {
			if (dropdown) this.edit(setting, row, dropdown, choose);
		}));
		setting.addDropdown(d => {
			dropdown = d;
			row.choices.forEach((c, i) => d.addOption(c, labelled[i]![1] ? `${labelled[i]![0]}\u3000${labelled[i]![1]}` : labelled[i]![0]));
			d.setValue(row.choices[0]!);
			d.onChange(choose);
		});
	}

	/** Typing one's own form in place of the dropdown: Enter or leaving the field keeps it, Esc does not. */
	private edit(setting: Setting, row: DoubtRow, dropdown: DropdownComponent, choose: (value: string) => void): void {
		if (this.endEdit) return;
		const input = new TextComponent(setting.controlEl);
		input.inputEl.addClass('cjk-academic-convert-typed');
		input.setValue(shownForm(this.current(row)));
		dropdown.selectEl.hide();
		const scope = new Scope(this.scope);
		const end = (keep: boolean): void => {
			if (this.endEdit !== end) return;
			this.endEdit = null;
			this.app.keymap.popScope(scope);
			const typed = input.getValue().trim();
			input.inputEl.remove();
			dropdown.selectEl.show();
			if (!keep || typed === shownForm(this.current(row))) return;
			const value = typedChoice(row.places[0]!, typed);
			if (value === null) {
				new Notice(this.ui.typeHan([...row.source].filter(isHan).length));
				return;
			}
			if (!row.choices.includes(value) && !Array.from(dropdown.selectEl.options).some(o => o.value === value)) {
				dropdown.addOption(value, `${shownForm(value)}${this.ui.typed}`);
			}
			choose(value);
		};
		this.endEdit = end;
		scope.register([], 'Enter', evt => {
			if (evt.isComposing) return;
			end(true);
			return false;
		});
		scope.register([], 'Escape', evt => {
			if (evt.isComposing) return;
			end(false);
			return false;
		});
		this.app.keymap.pushScope(scope);
		input.inputEl.addEventListener('blur', () => end(true));
		input.inputEl.focus();
		input.inputEl.select();
	}

	private choices(): Map<Piece, Map<number, string>> {
		return choicesByPiece(this.chosen, this.index);
	}

	private updateSummary(): void {
		this.summaryEl.setText(this.ui.summary(this.request.direction, changedCount(this.request.pieces, this.choices())));
	}

	private finish(): void {
		if (this.finished) return;
		this.endEdit?.(true);
		this.finished = true;
		const choices = this.choices();
		this.close();
		this.request.convert(choices);
	}

	onClose(): void {
		this.endEdit?.(false);
		this.contentEl.empty();
	}
}
