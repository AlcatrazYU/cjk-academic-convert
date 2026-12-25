// What the converter may do with the text under each node of Obsidian's Markdown syntax tree.
//
// Obsidian's editor parses Markdown with a stream parser. Each token's style classes, joined by
// '_', are the node's name: 'hmd-internal-link_link-alias' is the alias of a wikilink. Nodes for a
// whole line ('HyperMD-header_HyperMD-header-1') contain the tokens of that line. Text with no
// token of its own (most plain text) has no node.
//
// These names are not an interface Obsidian promises to keep. A class this table does not know
// keeps its text unchanged and is reported, so an unknown structure is never converted silently
// (PROJECT.md decision 20). tests/fixtures/markdown-nodes.json records the names Obsidian gives
// the reference corpus; re-record it after an Obsidian update.

// 'label' is text in square brackets with no address after it: the user's text ("[ed. note]"), unless the note
// gives it an address or it is a name for a program (src/core/segment.ts, labelRole).
export type NodeRole = 'text' | 'keep' | 'label' | 'properties' | 'wikilink-target' | 'unknown';

// Syntax, code, maths, addresses and identifiers: never converted. Every class that starts with
// 'formatting' (Markdown punctuation, callout types, list markers) is also kept.
const KEEP = new Set([
	'string', // link address and title, HTML attribute value
	'url',
	'inline-code',
	'hmd-codeblock',
	'HyperMD-codeblock',
	'HyperMD-codeblock-begin',
	'HyperMD-codeblock-begin-bg',
	'HyperMD-codeblock-bg',
	'HyperMD-codeblock-end',
	'HyperMD-codeblock-end-bg',
	'math',
	'math-',
	'math-block',
	'HyperMD-math',
	'tag', // HTML tag name
	'hashtag',
	'attribute',
	'meta', // task box
	'hmd-footnote-url',
	'hmd-footnote-url-title',
	'hmd-table-sep',
	'hmd-table-sep-dummy',
	'hmd-table-sep-N',
	'hmd-list-indent', // indentation
	'hmd-list-indent-N',
	'hmd-indent-in-quote',
	'blockid', // ^abc123
	'hmd-embed',
	'link-has-alias', // the target of a wikilink that has an alias
	'link-alias-pipe',
]);

// Text the user wrote: its Han characters are converted.
const TEXT = new Set([
	'header',
	'header-N',
	'HyperMD-header',
	'HyperMD-header-N',
	'strong',
	'em',
	'highlight',
	'strikethrough',
	'link', // link text
	'image',
	'image-alt-text',
	'comment',
	'quote',
	'quote-N',
	'HyperMD-quote',
	'HyperMD-quote-N',
	'HyperMD-quote-lazy', // a line that continues a quote without '>'
	'HyperMD-callout',
	'list-N',
	'HyperMD-list-line',
	'HyperMD-list-line-N',
	'HyperMD-list-line-nobullet', // a line that goes on with a list item
	'HyperMD-task-line',
	'HyperMD-table-N',
	'HyperMD-table-row',
	'HyperMD-table-row-N',
	'HyperMD-footnote', // a footnote definition line; its label has its own kept token
	'footref',
	'inline-footnote',
	'escape',
	'hmd-escape-char',
]);

const LABEL = new Set(['hmd-barelink', 'hmd-barelink2']);
// The labels of footnotes, and of the lines that give a label its address.
const FOOTNOTE = new Set(['footref', 'hmd-footnote', 'hmd-footnote2']);

// The classes of a node name; a trailing level number becomes '-N' ('header-2' is 'header-N').
export function classesOf(name: string): string[] {
	return name.split('_').filter(Boolean).map(c => c.replace(/-\d+$/, '-N'));
}

export function roleOf(name: string): NodeRole {
	const classes = classesOf(name);
	if (classes.includes('hmd-frontmatter') || classes.includes('HyperMD-frontmatter')) return 'properties';
	if (classes.some(c => c.startsWith('formatting') || KEEP.has(c))) return 'keep';
	if (classes.some(c => LABEL.has(c))) {
		if (classes.some(c => FOOTNOTE.has(c))) return 'keep';
		return classes.every(c => LABEL.has(c) || TEXT.has(c)) ? 'label' : 'unknown';
	}
	if (classes.includes('hmd-internal-link')) {
		const rest = classes.filter(c => c !== 'hmd-internal-link' && c !== 'link-alias');
		if (!rest.every(c => TEXT.has(c))) return 'unknown';
		return classes.includes('link-alias') ? 'text' : 'wikilink-target';
	}
	return classes.every(c => TEXT.has(c)) ? 'text' : 'unknown';
}

// True when the node is a table row line; a wikilink alias written there escapes its '|'. Obsidian does not name the
// rows of a table in a quote, a callout or a list, nor all rows of others: src/core/note-lines.ts finds those.
export function isTableRow(name: string): boolean {
	return classesOf(name).includes('HyperMD-table-row');
}
