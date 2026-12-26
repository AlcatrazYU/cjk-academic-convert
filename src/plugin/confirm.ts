// The one window (decisions 59, 68, 87 to 89; Internal-6 §4 and §10): what to look over in text already
// converted, built from Obsidian's own parts as onenote-ferry's import window is. First a setting row per
// text the converter could not settle, then, behind one line, the words that are wrong now and then.
// The row's name is the text around the place as it is written, the place highlighted; its description
// says why it is asked; its controls are a pencil button to type one's own form and a dropdown of the
// forms, each with what tells it apart (decision 90). A text at several places has one row that changes them all, and an
// arrow that opens a row for each. What was chosen counts however the window is closed; its one button
// also says that the rest was looked at.

import { ButtonComponent, Modal, Notice, Scope, Setting, SettingGroup, setIcon, TextComponent } from 'obsidian';
import type { App, DropdownComponent } from 'obsidian';
import { chosenText, typedChoice } from '../core/convert.ts';
import type { Piece } from '../core/convert.ts';
import type { Meaning } from '../core/meanings.ts';
import type { Place } from '../core/place.ts';
import { isHan } from '../core/han.ts';
import type { UiStrings } from './i18n.ts';
import { besideOf, choicesByPiece, contextOf, labelOf, meaningsOf, placeIndex, shownForm, tellsApart } from './logic.ts';
import type { Question, Target } from './logic.ts';

export interface ConfirmRequest {
	/** The text of the note, which the pieces are of. */
	note: string;
	pieces: Piece[];
	/** The rows, what could not be settled first. */
	questions: Question[];
	/** What tells the forms of a place apart, in text written for a target. */
	meanings: (target: Target, forms: readonly string[], crossed: boolean) => Map<string, Meaning[]>;
	/**
	 * Called when the window has closed, with the user's choices by piece and place index, and how many of the
	 * places that could not be settled they left alone; none if they said it was done.
	 */
	closed: (choices: Map<Piece, Map<number, string>>, left: number) => void;
}

/** The dropdown's value while the places of its row are not written alike. */
const MIXED = '';

export class ConfirmModal extends Modal {
	private readonly ui: UiStrings;
	private readonly request: ConfirmRequest;
	private readonly index: Map<Place, { piece: Piece; index: number }>;
	/** The chosen form per place, where it is not the one written without asking. */
	private readonly chosen = new Map<Place, string>();
	/** The places a form was chosen for, be it the one written. */
	private readonly touched = new Set<Place>();
	/** The choices as the core takes them, kept with `chosen`. */
	private choices = new Map<Piece, Map<number, string>>();
	/** The pieces' texts as they would be written, by code point, made when a row needs them. */
	private readonly texts = new Map<Piece, string[]>();
	/** Brings each row up to date with the choices. */
	private readonly rows: (() => void)[] = [];
	private readonly summaryEl: HTMLElement;
	private readonly doneEl: HTMLElement;
	/** Ends the edit under way, if any (true: keep what was typed). */
	private endEdit: ((keep: boolean) => void) | null = null;
	/** The button in the rows that the keyboard has gone to, if any. */
	private reached: HTMLElement | null = null;
	private done = false;

	constructor(app: App, ui: UiStrings, request: ConfirmRequest) {
		super(app);
		this.ui = ui;
		this.request = request;
		this.index = placeIndex(request.pieces);
		this.modalEl.addClass('cjk-academic-convert-confirm');
		this.setTitle(ui.checkTitle);
		const undecided = request.questions.filter(q => q.undecided);
		const others = request.questions.filter(q => !q.undecided);
		this.contentEl.createDiv({ cls: 'cjk-academic-convert-intro', text: undecided.length ? ui.askIntro(undecided.reduce((n, q) => n + q.places.length, 0)) : ui.checkIntro });
		const body = this.contentEl.createDiv('cjk-academic-convert-body');
		if (undecided.length) this.group(body, undecided);
		if (undecided.length && others.length) this.more(body, others);
		else if (others.length) this.group(body, others);
		const footer = this.contentEl.createDiv('modal-button-container cjk-academic-convert-footer');
		this.summaryEl = footer.createDiv('cjk-academic-convert-summary');
		this.doneEl = new ButtonComponent(footer).setButtonText(ui.checkDone).setCta().onClick(() => this.finish()).buttonEl;
		// Whether the keyboard or the mouse went there is known only as it goes: once a key is pressed, any is of the keyboard.
		this.contentEl.addEventListener('focusin', ({ targetNode: at }) => {
			this.reached = at?.instanceOf(HTMLElement) && at.matches(':focus-visible') ? at.closest<HTMLElement>('[role="button"], .clickable-icon') : null;
		});
		this.contentEl.addEventListener('focusout', () => (this.reached = null));
		// Enter is the button, but for another one the keyboard has gone to (an edit under way takes Enter for itself).
		this.scope.register([], 'Enter', evt => {
			if (evt.isComposing) return;
			if (this.reached) this.reached.click();
			else this.finish();
			return false;
		});
		this.show();
	}

	/** The keyboard starts at the window's button, not at the first thing in it, which Obsidian picks. */
	override open(): void {
		super.open();
		this.doneEl.focus({ preventScroll: true });
	}

	private group(parent: HTMLElement, questions: readonly Question[]): void {
		const group = new SettingGroup(parent);
		for (const question of questions) group.addSetting(setting => this.question(setting, question));
	}

	/** The words that are wrong now and then, behind one line: only what could not be settled asks to be read. */
	private more(parent: HTMLElement, questions: readonly Question[]): void {
		const rows = createDiv();
		let open = false;
		const fold = this.fold(parent, 'cjk-academic-convert-more', () => {
			open = !open;
			// The rows are made the first time they are asked for.
			if (open && !rows.hasChildNodes()) this.group(rows, questions);
			rows.toggle(open);
			this.show();
		});
		parent.append(rows);
		this.rows.push(() => fold(open, this.ui.askMore(questions.length, open)));
	}

	/** A line with an arrow that opens what is under it; answers what brings it up to date. */
	private fold(parent: HTMLElement, cls: string, toggle: () => void): (open: boolean, text: string) => void {
		const line = parent.createDiv(`cjk-academic-convert-fold ${cls}`);
		const arrow = line.createDiv('tree-item-icon collapse-icon');
		setIcon(arrow, 'right-triangle');
		const textEl = line.createSpan();
		// A button the keyboard reaches too: Tab, then Space or Enter.
		line.setAttr('role', 'button');
		line.tabIndex = 0;
		line.addEventListener('click', toggle);
		line.addEventListener('keydown', evt => {
			if (evt.key !== ' ') return;
			evt.preventDefault();
			toggle();
		});
		return (open, text) => {
			arrow.toggleClass('is-collapsed', !open);
			line.setAttr('aria-expanded', String(open));
			textEl.setText(text);
		};
	}

	/** Brings the whole window up to date with the choices. */
	private show(): void {
		this.choices = choicesByPiece(this.chosen, this.index);
		this.texts.clear();
		// A row that opens adds the rows of its places, which this goes on to.
		for (const row of this.rows) row();
		const { questions } = this.request;
		const changed = this.chosen.size;
		this.summaryEl.setText(questions[0]?.undecided ? this.ui.askSummary(changed) : this.ui.checkSummary(questions.length, changed));
	}

	private textOf(piece: Piece): string[] {
		let text = this.texts.get(piece);
		if (!text) this.texts.set(piece, (text = [...chosenText(piece, this.choices.get(piece))]));
		return text;
	}

	private current(place: Place): string {
		return this.chosen.get(place) ?? place.choices[0];
	}

	/** The form the places are written in, or MIXED. */
	private common(places: readonly Place[]): string {
		const form = this.current(places[0]);
		return places.every(p => this.current(p) === form) ? form : MIXED;
	}

	private choose(places: readonly Place[], form: string): void {
		for (const place of places) {
			this.touched.add(place);
			if (form === place.choices[0]) this.chosen.delete(place);
			else this.chosen.set(place, form);
		}
		this.show();
	}

	private question(setting: Setting, question: Question): void {
		const ui = this.ui;
		const { places, choices } = question;
		const first = places[0];
		const meanings = meaningsOf(question, this.request.meanings);
		const labels = new Map(choices.map(c => [c, labelOf(ui.meaning, c, meanings.get(c) ?? [])]));
		const known = tellsApart(meanings) ? choices.map(c => [shownForm(c), labels.get(c)!] as const).filter(([, m]) => m) : [];
		if (!question.undecided) setting.settingEl.addClass('cjk-academic-convert-word-row');
		else setting.setDesc(first.kind === 'own' ? ui.reasonOwn : known.length ? ui.reasonMeanings(known) : first.kind === 'overlap' ? ui.reasonWords : ui.reasonForms);
		const isOpen = places.length > 1 ? this.opener(setting, question, labels) : () => false;
		this.row(setting, places, choices, labels, isOpen);
	}

	/**
	 * The line under a row for several places: how many there are, and the arrow that opens a row for
	 * each. Answers whether it is open.
	 */
	private opener(setting: Setting, { places, choices, undecided }: Question, labels: ReadonlyMap<string, string>): () => boolean {
		// A word the user asked to be asked about is meant one way here and another there: open.
		let open = places[0].kind === 'own';
		let each: Setting[] = [];
		const fold = this.fold(setting.descEl, 'cjk-academic-convert-places', () => {
			open = !open;
			this.show();
		});
		this.rows.push(() => {
			// The rows are made the first time they are asked for.
			if (open && !each.length) {
				let last = setting.settingEl;
				each = places.map(place => {
					const row = new Setting(last.parentElement!);
					row.settingEl.addClass('cjk-academic-convert-place');
					row.settingEl.toggleClass('cjk-academic-convert-word-row', !undecided);
					last.after(row.settingEl);
					last = row.settingEl;
					this.row(row, [place], choices, labels);
					return row;
				});
			}
			for (const row of each) row.settingEl.toggle(open);
			fold(open, this.ui.places(places.length, !open && this.common(places) !== MIXED));
		});
		return () => open;
	}

	/** A row's text and controls, for one place or for several written at once (whose own rows may be open under it). */
	private row(setting: Setting, places: readonly Place[], choices: readonly string[], labels: ReadonlyMap<string, string>, isOpen: () => boolean = () => false): void {
		const ui = this.ui;
		const first = places[0];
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
				const ctx = contextOf(this.textOf(at.piece), first, undefined, besideOf(this.request.note, at.piece));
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
			const form = typedChoice(places[0], typed);
			if (form === null) new Notice(this.ui.typeHan([...places[0].source].filter(isHan).length));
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
		this.endEdit?.(true);
		this.done = true;
		this.close();
	}

	onClose(): void {
		this.endEdit?.(false);
		this.contentEl.empty();
		const undecided = this.request.questions.filter(q => q.undecided).flatMap(q => q.places);
		this.request.closed(this.choices, this.done ? 0 : undecided.filter(p => !this.touched.has(p)).length);
	}
}
