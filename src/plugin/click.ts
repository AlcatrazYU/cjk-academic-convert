// What the user had selected when they opened a menu or asked for something, where the editor does not say it.

import type { EditorSelection } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import type { Editor } from 'obsidian';
import type { Range } from '../core/segment.ts';
import { viewOf } from './editor.ts';
import { markedRanges } from './table.ts';

/**
 * Whether the click that opens a menu also selected the word under it, as macOS does: then the user selected
 * nothing. It keeps what was selected when the button went down.
 */
export class MenuClick {
	private pressed: { view: EditorView; selection: EditorSelection } | null = null;

	down(event: MouseEvent): void {
		const editor = event.button === 2 || event.ctrlKey ? (event.target as Element | null)?.closest?.<HTMLElement>('.cm-editor') : null;
		const view = editor ? EditorView.findFromDOM(editor) : null;
		this.pressed = view && { view, selection: view.state.selection };
	}

	selected(editor: Editor): boolean {
		const pressed = this.pressed;
		this.pressed = null;
		return !!pressed && pressed.view === viewOf(editor) && !pressed.selection.eq(pressed.view.state.selection);
	}
}

/**
 * The cells of a table that the user selected by dragging over them. Obsidian keeps them apart from the editor's
 * selection and has no way to ask for them: they are taken from the page, where it marks them.
 */
export function selectedCells(view: EditorView): Range[] {
	return [...view.contentDOM.querySelectorAll('.cm-table-widget table')].flatMap(table => {
		const marked = [...table.querySelectorAll('tr')].map(row => [...row.cells].map(cell => cell.classList.contains('is-selected')));
		if (!marked.some(row => row.includes(true))) return [];
		return markedRanges(view.state.doc, view.state.doc.lineAt(view.posAtDOM(table)).number, marked) ?? [];
	});
}
