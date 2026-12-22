// What the converter needs from the editor: the note's text, the selected ranges and the syntax
// nodes over them (Obsidian's own Markdown parser, as scripts/obsidian/record-nodes.js records them
// for the tests).

import { ensureSyntaxTree } from '@codemirror/language';
import type { EditorState } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import type { Editor } from 'obsidian';
import type { Range, SyntaxNode } from '../core/segment.ts';
import { selectionRanges } from './logic.ts';

/** The CodeMirror view behind an Obsidian editor (Obsidian's documentation reaches it the same way). */
export function viewOf(editor: Editor): EditorView | null {
	return (editor as Editor & { cm?: EditorView }).cm ?? null;
}

export function selectedRanges(state: EditorState): Range[] {
	return selectionRanges(state.selection.ranges.map(r => ({ from: r.from, to: r.to })));
}

/** The syntax nodes over [from, to], parsing that far first; null if the parser does not get there in time. */
export function syntaxNodes(state: EditorState, from: number, to: number): SyntaxNode[] | null {
	const tree = ensureSyntaxTree(state, to, 5000);
	if (!tree) return null;
	const nodes: SyntaxNode[] = [];
	tree.iterate({
		from,
		to,
		enter: n => {
			if (!n.type.isTop && n.to > n.from) nodes.push([n.from, n.to, n.name]);
		},
	});
	return nodes;
}
