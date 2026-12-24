// The confirmation window (decisions 11, 59 and 68; Internal-6 §4 and §10): one setting row per text
// the converter cannot settle, built from Obsidian's own parts as onenote-ferry's import window is.
// The row's name is the text around the place as it will be written, the place highlighted; its
// description says why it is asked; its controls are a pencil button to type one's own form and a
// dropdown of the forms, each with its meaning. A text at several places has one row that changes
// them all, and an arrow that opens a row for each. The footer says what will happen, with one
// button to do it; the close button or Esc writes nothing.

import { ButtonComponent, Modal, Notice, Scope, Setting, SettingGroup, setIcon, TextComponent } from 'obsidian';
import type { App, DropdownComponent } from 'obsidian';
import { chosenText, typedChoice } from '../core/convert.ts';
import type { Piece } from '../core/convert.ts';
import type { Place } from '../core/place.ts';
import { isHan } from '../core/han.ts';
import type { UiStrings } from './i18n.ts';
import { changedCount, choicesByPiece, contextOf, glossMeanings, meaningOf, placeIndex, shownForm } from './logic.ts';
import type { Question } from './logic.ts';

export interface ConfirmRequest {
	pieces: Piece[];
	questions: Question[];
	direction: string;
	/** The list to look over after a conversion, not what must be settled before one: a line a word. */
	check?: boolean;
	/** Called when the window has closed, whether anything was chosen or not. */
	closed?: () => void;
	/** Called once, on Convert, with the user's choices by piece and place index. */
	convert: (choices: Map<Piece, Map<number, string>>) => void;
}

/** The dropdown's value while the places of its row are not written alike. */
const MIXED = '';

export class ConfirmModal extends Modal {
	private readonly ui: UiStrings;
	private readonly request: ConfirmRequest;
	private readonly index: Map<Place, { piece: Piece; index: number }>;
	/** The chosen form per place, where it is not the one written without asking. */
	private readonly chosen = new Map<Place, string>();
	/** The choices as the core takes them, kept with `chosen`. */
	private choices = new Map<Piece, Map<number, string>>();
	/** The pieces' texts as they would be written, by code point, made when a row needs them. */
	private readonly texts = new Map<Piece, string[]>();
	/** Brings each row up to date with the choices. */
	private readonly rows: (() => void)[] = [];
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
		this.modalEl.toggleClass('is-check', !!request.check);
		this.setTitle(request.check ? ui.checkTitle : ui.modalTitle);
		if (request.check) this.contentEl.createDiv({ cls: 'cjk-academic-convert-intro', text: ui.checkIntro });
		const body = this.contentEl.createDiv('cjk-academic-convert-body');
		const group = new SettingGroup(body);
		for (const question of request.questions) group.addSetting(setting => this.question(setting, question));
		const footer = this.contentEl.createDiv('modal-button-container cjk-academic-convert-footer');
		this.summaryEl = footer.createDiv('cjk-academic-convert-summary');
		new ButtonComponent(footer).setButtonText(request.check ? ui.checkDone : ui.convert).setCta().onClick(() => this.finish());
		// Enter converts, as the button does (an edit under way takes Enter for itself).
		this.scope.register([], 'Enter', evt => {
			if (evt.isComposing) return;
			this.finish();
			return false;
		});
		this.show();
	}

	/** Brings the whole window up to date with the choices. */
	private show(): void {
		this.choices = choicesByPiece(this.chosen, this.index);
		this.texts.clear();
		// A row that opens adds the rows of its places, which this goes on to.
		for (const row of this.rows) row();
		const { check, questions, direction, pieces } = this.request;
		this.summaryEl.setText(check ? this.ui.checkSummary(questions.length, this.chosen.size) : this.ui.summary(direction, changedCount(pieces, this.choices)));
	}

	private textOf(piece: Piece): string[] {
		let text = this.texts.get(piece);
		if (!text) this.texts.set(piece, (text = [...chosenText(piece, this.choices.get(piece))]));
		return text;
	}

	private current(place: Place): string {
		return this.chosen.get(place) ?? place.choices[0]!;
	}

	/** The form the places are written in, or MIXED. */
	private common(places: readonly Place[]): string {
		const form = this.current(places[0]!);
		return places.every(p => this.current(p) === form) ? form : MIXED;
	}

	private choose(places: readonly Place[], form: string): void {
		for (const place of places) {
			if (form === place.choices[0]) this.chosen.delete(place);
			else this.chosen.set(place, form);
		}
		this.show();
	}

	private question(setting: Setting, question: Question): void {
		const ui = this.ui;
		const { places, choices } = question;
		const first = places[0]!;
		const meanings = glossMeanings(question.gloss);
		const labels = new Map(choices.map(c => [c, meaningOf(c, choices, meanings)]));
		const known = choices.map(c => [shownForm(c), labels.get(c)!] as const).filter(([, m]) => m);
		if (!this.request.check) setting.setDesc(first.kind === 'own' ? ui.reasonOwn : known.length ? ui.reasonMeanings(known) : first.kind === 'overlap' ? ui.reasonWords : ui.reasonForms);
		const isOpen = places.length > 1 ? this.opener(setting, question, labels) : () => false;
		this.row(setting, places, choices, labels, isOpen);
	}

	/**
	 * The line under a row for several places: how many there are, and the arrow that opens a row for
	 * each. Answers whether it is open.
	 */
	private opener(setting: Setting, { places, choices }: Question, labels: ReadonlyMap<string, string>): () => boolean {
		const line = setting.descEl.createDiv('cjk-academic-convert-places');
		const arrow = line.createDiv('tree-item-icon collapse-icon');
		setIcon(arrow, 'right-triangle');
		const text = line.createSpan();
		// Places written differently without asking, and a word the user asked to be asked about: open, so that
		// one row does not hide the others.
		let open = this.common(places) === MIXED || places[0]!.kind === 'own';
		let each: Setting[] = [];
		this.rows.push(() => {
			// The rows are made the first time they are asked for.
			if (open && !each.length) {
				let last = setting.settingEl;
				each = places.map(place => {
					const row = new Setting(last.parentElement!);
					row.settingEl.addClass('cjk-academic-convert-place');
					last.after(row.settingEl);
					last = row.settingEl;
					this.row(row, [place], choices, labels);
					return row;
				});
			}
			for (const row of each) row.settingEl.toggle(open);
			arrow.toggleClass('is-collapsed', !open);
			line.setAttr('aria-expanded', String(open));
			text.setText(this.ui.places(places.length, !open && this.common(places) !== MIXED));
		});
		const toggle = (): void => {
			open = !open;
			this.show();
		};
		// A button the keyboard reaches too: Tab, then Space (Enter converts).
		line.setAttr('role', 'button');
		line.tabIndex = 0;
		line.addEventListener('click', toggle);
		line.addEventListener('keydown', evt => {
			if (evt.key !== ' ') return;
			evt.preventDefault();
			toggle();
		});
		return () => open;
	}

	/** A row's text and controls, for one place or for several written at once (whose own rows may be open under it). */
	private row(setting: Setting, places: readonly Place[], choices: readonly string[], labels: ReadonlyMap<string, string>, isOpen: () => boolean = () => false): void {
		const ui = this.ui;
		const first = places[0]!;
		const at = this.index.get(first);
		setting.nameEl.addClass('cjk-academic-convert-context');
		let dropdown: DropdownComponent | null = null;
		setting.addExtraButton(button => button.setIcon('pencil').setTooltip(ui.edit).onClick(() => {
			if (dropdown) this.edit(setting, places, dropdown);
		}));
		setting.addDropdown(d => {
			dropdown = d;
			for (const c of choices) {
				const meaning = labels.get(c);
				d.addOption(c, meaning ? `${shownForm(c)}\u3000${meaning}` : shownForm(c));
			}
			d.onChange(form => {
				if (form !== MIXED) this.choose(places, form);
			});
			const has = (value: string): HTMLOptionElement | undefined => Array.from(d.selectEl.options).find(o => o.value === value);
			this.rows.push(() => {
				const form = this.common(places);
				if (form !== MIXED) has(MIXED)?.remove();
				if (!has(form)) d.addOption(form, form === MIXED ? ui.mixed : `${shownForm(form)}${ui.typed}`);
				d.setValue(form);
				if (!at || isOpen()) {
					setting.setName(shownForm(first.source));
					return;
				}
				const ctx = contextOf(this.textOf(at.piece), first);
				setting.setName(createFragment(f => {
					f.appendText(`${ctx.cutBefore ? '…' : ''}${ctx.before}`);
					f.createEl('mark', { text: shownForm(this.current(first)) });
					f.appendText(`${ctx.after}${ctx.cutAfter ? '…' : ''}`);
				}));
			});
		});
	}

	/** Typing one's own form in place of the dropdown: Enter or leaving the field keeps it, Esc does not. */
	private edit(setting: Setting, places: readonly Place[], dropdown: DropdownComponent): void {
		if (this.endEdit) return;
		const input = new TextComponent(setting.controlEl);
		input.inputEl.addClass('cjk-academic-convert-typed');
		const before = shownForm(this.common(places));
		input.setValue(before);
		dropdown.selectEl.hide();
		const scope = new Scope(this.scope);
		const end = (keep: boolean): void => {
			if (this.endEdit !== end) return;
			this.endEdit = null;
			this.app.keymap.popScope(scope);
			const typed = input.getValue().trim();
			input.inputEl.remove();
			dropdown.selectEl.show();
			if (!keep || typed === before) return;
			const form = typedChoice(places[0]!, typed);
			if (form === null) new Notice(this.ui.typeHan([...places[0]!.source].filter(isHan).length));
			else this.choose(places, form);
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

	private finish(): void {
		if (this.finished) return;
		this.endEdit?.(true);
		this.finished = true;
		this.close();
		this.request.convert(this.choices);
	}

	onClose(): void {
		this.endEdit?.(false);
		this.contentEl.empty();
		this.request.closed?.();
	}
}
