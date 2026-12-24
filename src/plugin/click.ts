// What the user had selected when they opened the editor's menu.

import type { EditorSelection } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import type { Editor } from 'obsidian';
import { viewOf } from './editor.ts';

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
