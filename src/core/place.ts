// The places of a text that could be written otherwise, and the rows the confirmation window shows.
// Every character stands for one character, so places are spans of code points, the same in the text
// and in what is written.

// 'multiple': more than one form is right for some meaning. 'overlap': the word taken runs into another
// word that writes the shared characters differently. 'rare': where Traditional becomes Simplified, a
// character whose Simplified form is in a CJK extension block, which common fonts may not show
// (decision 59). 'own': a word of the user's own they want to be asked about.
export type PlaceKind = 'multiple' | 'overlap' | 'rare' | 'own';

export interface Place {
	start: number;
	end: number;
	source: string;
	// The written choice first; every choice has as many code points as the source.
	choices: string[];
	kind: PlaceKind;
	// Not asked about: the written choice is almost always right (decisions 26, 59).
	folded: boolean;
	// Listed after the conversion whatever is known of the character: what stands around it told the form, or that it may be either.
	shown?: boolean;
	gloss: string;
}

// The output would not line up with the text character by character: nothing may be written.
export class InvariantError extends Error {}

export const unique = <T>(xs: readonly T[]): T[] => [...new Set(xs)];

const join = <T extends { choices: string[]; folded: boolean; shown?: boolean; gloss: string }>(into: T, p: { choices: string[]; folded: boolean; shown?: boolean; gloss: string }): void => {
	into.choices = unique([...into.choices, ...p.choices]);
	into.folded &&= p.folded;
	if (p.shown) into.shown = true;
	into.gloss ||= p.gloss;
};

// One place per span: choices joined, folded only if every source of it was.
export function mergePlaces(places: readonly Place[]): Place[] {
	const bySpan = new Map<string, Place>();
	for (const p of places) {
		const key = `${p.start},${p.end}`;
		const old = bySpan.get(key);
		if (old) join(old, p);
		else bySpan.set(key, { ...p, choices: [...p.choices] });
	}
	return [...bySpan.values()].sort((x, y) => x.start - y.start || y.end - x.end);
}

// The confirmation list: one row per source text (decision 21), in order of first appearance.
export interface DoubtRow {
	source: string;
	choices: string[];
	places: Place[];
	folded: boolean;
	shown?: boolean;
	gloss: string;
}

export function groupPlaces(places: readonly Place[]): DoubtRow[] {
	const rows = new Map<string, DoubtRow>();
	for (const p of places) {
		const row = rows.get(p.source);
		if (!row) rows.set(p.source, { source: p.source, choices: [...p.choices], places: [p], folded: p.folded, gloss: p.gloss });
		else {
			join(row, p);
			row.places.push(p);
		}
	}
	return [...rows.values()];
}
