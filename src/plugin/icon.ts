// The plugin's icon: a gate whose left leaf is written as in Traditional 門 and whose right leaf as in
// Simplified 门. Drawn on the 24 grid of Obsidian's own icons (Lucide), with no stroke width of its own,
// so it takes the user's icon stroke setting the way the built-in icons do.

import { addIcon } from 'obsidian';

export const ICON = 'cjk-academic-convert';

const GATE = [
	'M3.5 21 V3 H10 V10.5 H3.5',
	'M3.5 6.75 H10',
	'M14 3 H20.5 V18.5 Q20.5 21 18 21 H16.5',
];

/**
 * Registers the icon. Obsidian puts a custom icon's content in an svg with a 100 by 100 view box;
 * the group scales the 24 grid up to it, and the inherited stroke width scales with it.
 */
export function registerIcon(): void {
	const paths = GATE.map(d => `<path d="${d}"/>`).join('');
	addIcon(ICON, `<g transform="scale(${100 / 24})" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${paths}</g>`);
}
