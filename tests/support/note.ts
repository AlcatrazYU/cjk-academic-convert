// For the tests of the list to look over: a note open in Obsidian, converted, edited, looked over and undone, with
// what src/plugin/main.ts does at each step.

import assert from 'node:assert/strict';
import { Converter, edits } from '../../src/core/convert.ts';
import type { Piece } from '../../src/core/convert.ts';
import type { Range } from '../../src/core/segment.ts';
import { Tables } from '../../src/core/tables.ts';
import type { Target } from '../../src/core/tables.ts';
import { fromSimplified, rowsOf, toLookOver } from '../../src/plugin/logic.ts';
import type { Written } from '../../src/plugin/logic.ts';
import { chosen, holding, lookOver, piecesOf, sheetOf, together, undecided, withSheet } from '../../src/plugin/sheet.ts';
import type { Sheet } from '../../src/plugin/sheet.ts';
import { readData } from './data.ts';
import { apply, segmentOf } from './segments.ts';

const converter = new Converter(new Tables(readData));

// A note open in Obsidian, as src/plugin/main.ts treats it.
export class Note {
	text: string;
	standard: Target = 'tw';
	private sheets: Sheet[] = [];
	private readonly past: string[] = [];

	constructor(text: string) {
		this.text = text;
	}

	private at(part?: string): Range {
		const from = part === undefined ? 0 : this.text.indexOf(part);
		assert.ok(from >= 0, `${part} is in the note`);
		return { from, to: from + (part ?? this.text).length };
	}

	write(text: string): void {
		this.past.push(this.text);
		this.text = text;
	}

	replace(what: string, by: string): void {
		const { from, to } = this.at(what);
		this.write(this.text.slice(0, from) + by + this.text.slice(to));
	}

	undo(): void {
		this.text = this.past.pop()!;
	}

	// Converts, and answers whether the window opens by itself.
	convert(target: Target, part?: string): boolean {
		const range = this.at(part);
		const { pieces } = converter.convert(target, this.text, segmentOf(this.text, [range]));
		const changes = edits(pieces);
		const moved = (at: number): number => at + changes.filter(c => c.to <= at && c.from < at).reduce((n, c) => n + c.insert.length - (c.to - c.from), 0);
		const written: Written = { pieces, moved, ranges: [{ from: moved(range.from), to: moved(range.to) }] };
		this.write(apply(this.text, changes));
		const looked = converter.review(target, this.text, segmentOf(this.text, fromSimplified(written)));
		const sheet = sheetOf(target, this.text, toLookOver(looked, written, converter.settled(target)), written);
		if (sheet) this.sheets = withSheet(this.sheets, sheet);
		return !!sheet && undecided(sheet);
	}

	open(part?: string): { pieces: Piece[]; at: ReturnType<typeof piecesOf>['at']; simplified: boolean } {
		let sheets = holding(this.sheets, this.standard);
		let simplified = false;
		const range = this.at(part);
		if (part !== undefined) {
			const found = lookOver(sheets, this.text, [range], this.standard, converter, target => converter.review(target, this.text, segmentOf(this.text, [range])));
			simplified = found.simplified;
			if (found.sheet) {
				this.sheets = withSheet(this.sheets, found.sheet);
				sheets = [found.sheet, ...sheets];
			}
		}
		const words = together(sheets, this.text).words.filter(w => range.from <= w.from && w.to <= range.to);
		const { pieces, at } = piecesOf(this.text, segmentOf(this.text, [this.at()]), words);
		for (const p of pieces) assert.equal(this.text.slice(p.from, p.to), p.source);
		return { pieces, at, simplified };
	}

	// The rows: the form a word has now and the others, then how many places, and ? where it could not be settled.
	list(part?: string): string[] {
		return rowsOf(this.open(part).pieces).map(r => `${r.choices.join('/')} ${r.places.length}${r.undecided ? ' ?' : ''}`);
	}

	simplified(part: string): boolean {
		return this.open(part).simplified;
	}

	// Writes the nth place of a word otherwise, from the list.
	pick(now: string, form: string, nth = 0): void {
		const { pieces, at } = this.open();
		const place = pieces.flatMap(p => p.places).filter(p => p.source === now)[nth]!;
		const piece = pieces.find(p => p.places.includes(place))!;
		this.write(apply(this.text, chosen(pieces, at, new Map([[piece, new Map([[piece.places.indexOf(place), form]])]]))));
	}
}
