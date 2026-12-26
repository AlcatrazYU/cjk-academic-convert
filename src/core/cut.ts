// Where the words of Simplified text end. The word tables hold only words with a character to choose, so
// a longest-match walk by them alone takes 头发 out of 石头|发出. This cuts the text into ordinary words
// first (src/data/tables/words.tsv): each has a cost, lower the commoner it is, and the cheapest cut of the
// whole stretch is the likely one. A word of the tables gives way where a word of that cut crosses its edge
// and the cut that keeps it costs clearly more (decision 71). Where that is not so, nothing changes.

import { isHan } from './han.ts';
import type { Table, TableRow } from './table.ts';

// What a character costs that the list lacks, on the scale of the list (30 to 135 for the words kept).
export const UNKNOWN = 200;
// What a word of the tables costs that the list lacks: two characters, and each one more.
const TABLE_WORD = 125;
const LONGER = 20;
// How much more the cut that keeps a word must cost before the word gives way.
const MARGIN = 15;
// The same for a word far more often two (decision 114): 楼|道里 costs little more than 楼道|里.
const MARGIN_TWO = 1;
// What a word of the user's own costs (src/core/own.ts): as much as one of the list that is not common.
const OWN_WORD = 110;

export class Vocabulary {
	private readonly costs = new Map<string, number>();
	private readonly longest: number;
	private readonly alone: ReadonlySet<string>;
	private readonly two: ReadonlySet<string>;

	// `text` is the table: a cost and its words a row. `alone` are the characters whose usual form can be trusted
	// where they stand alone, `two` what looks like a word and is far more often two.
	constructor(text: string, alone: ReadonlySet<string>, two: ReadonlySet<string>) {
		this.alone = alone;
		this.two = two;
		let longest = 1;
		for (const line of text.split('\n')) {
			if (!line || line.startsWith('#')) continue;
			const [cost, words = ''] = line.split('\t') as [string, string?];
			for (const word of words.split(' ')) {
				this.costs.set(word, Number(cost));
				longest = Math.max(longest, word.length);
			}
		}
		this.longest = longest;
	}

	has(word: string): boolean {
		return this.costs.has(word);
	}

	// Tells where a word of the user's own stands in a text: unless a word of the cut crosses its edge, or holds
	// it (于谦 in 对于谦虚的人, 里 in 公里), and the cut with it costs more.
	stands(chars: readonly string[]): (start: number, end: number) => boolean {
		const cut = new Cut(chars, this.costs, this.longest);
		return (start, end) => !cut.across(start, end).length || cut.with(start, end, OWN_WORD) <= cut.with(0, 0, 0);
	}

	// Tells whether a word stands across the edge of a stretch of a text, beginning outside and ending inside or the other
	// way round: an ordinary one, or one of a table that would write what they share otherwise than it is `written`.
	crossed(chars: readonly string[], table: Table | null = null, written: readonly string[] = chars): (start: number, end: number) => boolean {
		return (start, end) => {
			const across = (from: number, to: number): boolean => (from < start ? to > start && to < end : from > start && to > end);
			for (let from = Math.max(0, start - this.longest); from < end; from++) {
				for (const m of table?.at(chars, from) ?? []) {
					if (m.end - from > 1 && across(from, m.end) && m.row.out.some((c, k) => from + k >= start && from + k < end && c !== written[from + k])) return true;
				}
				let word = chars[from];
				for (let to = from + 1; to < Math.min(chars.length, from + this.longest); to++) {
					word += chars[to];
					if (across(from, to + 1) && this.costs.has(word)) return true;
				}
			}
			return false;
		};
	}

	// Tells whether the cut has every character of a stretch in some word of two characters or more: 手 and 表 in 挥手|表示.
	housed(chars: readonly string[]): (start: number, end: number) => boolean {
		let made: Cut | null = null;
		return (start, end) => {
			const cut = (made ??= new Cut(chars, this.costs, this.longest));
			for (let i = start; i < end; i++) if (!cut.housed(i)) return false;
			return true;
		};
	}

	// Tells which words of a table give way in a text.
	yielding(chars: readonly string[], table: Table): (start: number, end: number, row: TableRow) => boolean {
		return this.giving(table, chars, () => chars);
	}

	// The same for Traditional text, which is cut as it would be in Simplified characters (`simplified`). Only words that
	// change a character the text may well have right give way: the 制 of 科研|制度 is not the stray one of 研制 (decision 110).
	strays(chars: readonly string[], table: Table, simplified: () => readonly string[]): (start: number, end: number, row: TableRow) => boolean {
		const alone = (c: string): string => table.get(c)?.out[0] ?? c;
		const gives = this.giving(table, chars, simplified);
		return (start, end, row) => {
			const changed = [...row.out.keys()].filter(i => row.out[i] !== alone(chars[start + i]));
			return changed.length > 0 && changed.every(i => alone(chars[start + i]) === chars[start + i]) && gives(start, end, row);
		};
	}

	private giving(table: Table, chars: readonly string[], cutBy: () => readonly string[]): (start: number, end: number, row: TableRow) => boolean {
		let made: Cut | null = null;
		// Whether a character of a word is written otherwise in it than alone.
		const otherwise = (row: TableRow, from: number, i: number): boolean => row.out[i - from] !== (table.get(chars[i])?.out[0] ?? chars[i]);
		return (start, end, row) => {
			const cut = (made ??= new Cut(cutBy(), this.costs, this.longest));
			const across = cut.across(start, end);
			if (!across.length) return false;
			const claimed = [...row.out.keys()].map(i => start + i).filter(i => otherwise(row, start, i));
			// The characters the word decides must belong to the word across its edge (发 to 发出) or to another
			// of the cut (制 in 体制|成为), or be left alone and safe so (后 in 国王|后来). Otherwise the word
			// is better evidence than none: 青铜|制 keeps 铜制. A word that decides nothing (种稻) gives way to one that does (稻谷).
			const gives = claimed.length
				? claimed.some(i => across.some(([from, to]) => from <= i && i < to) || cut.housed(i)) || claimed.every(i => this.alone.has(chars[i]))
				: across.some(([from, to]) => {
						const other = table.get(chars.slice(from, to).join(''));
						return other !== null && [...other.out.keys()].some(i => otherwise(other, from, from + i));
					});
			if (!gives) return false;
			return cut.extra(start, end) >= (this.two.has(chars.slice(start, end).join('')) ? MARGIN_TWO : MARGIN);
		};
	}
}

// The cheapest cut of a text, and what others would cost.
class Cut {
	private readonly size: number;
	private readonly longest: number;
	// By where a word starts, the cost of the word of each length from there; infinite where there is none.
	private readonly costs: Float64Array;
	private readonly before: Float64Array;
	private readonly after: Float64Array;
	// By character, the word it is in.
	private readonly from: Int32Array;
	private readonly to: Int32Array;

	constructor(chars: readonly string[], costs: ReadonlyMap<string, number>, longest: number) {
		this.longest = longest;
		const size = (this.size = chars.length);
		this.costs = new Float64Array(size * longest).fill(Infinity);
		for (let i = 0; i < size; i++) {
			let word = '';
			for (let k = 0; k < longest && i + k < size; k++) {
				const cost = costs.get((word += chars[i + k]));
				if (cost !== undefined) this.costs[i * longest + k] = cost;
				else if (k === 0) {
					const han = isHan(word);
					this.costs[i * longest] = han ? UNKNOWN : 0;
					if (!han) break;
				}
			}
		}
		this.before = new Float64Array(size + 1).fill(Infinity);
		this.after = new Float64Array(size + 1).fill(Infinity);
		this.before[0] = this.after[size] = 0;
		const back = new Int32Array(size + 1);
		for (let i = 0; i < size; i++) this.words(i, (end, cost) => {
			if (this.before[i] + cost < this.before[end]) {
				this.before[end] = this.before[i] + cost;
				back[end] = i;
			}
		});
		for (let i = size - 1; i >= 0; i--) this.words(i, (end, cost) => {
			this.after[i] = Math.min(this.after[i], cost + this.after[end]);
		});
		this.from = new Int32Array(size);
		this.to = new Int32Array(size);
		for (let end = size; end > 0; end = back[end]!) {
			this.from.fill(back[end], back[end], end);
			this.to.fill(end, back[end], end);
		}
	}

	private words(start: number, each: (end: number, cost: number) => void): void {
		for (let k = 0; k < this.longest && start + k < this.size; k++) {
			const cost = this.costs[start * this.longest + k];
			if (cost < Infinity) each(start + k + 1, cost);
		}
	}

	// The words of the cut that lie across an edge of the stretch, or hold all of it and more.
	across(start: number, end: number): Array<readonly [from: number, to: number]> {
		return [start, end - 1].map(i => [this.from[i], this.to[i]] as const).filter(([from, to]) => from < start || to > end);
	}

	// Whether the cut has the character in a word of two characters or more.
	housed(i: number): boolean {
		return this.to[i] - this.from[i] > 1;
	}

	// What the text costs with one word from start to end at a cost.
	with(start: number, end: number, cost: number): number {
		return this.before[start] + cost + this.after[end];
	}

	// How much more the text costs with no word across the edges of the stretch, or with all of it in one.
	extra(start: number, end: number): number {
		const within = new Float64Array(end - start + 1).fill(Infinity);
		within[0] = 0;
		for (let i = start; i < end; i++) this.words(i, (to, cost) => {
			if (to <= end) within[to - start] = Math.min(within[to - start], within[i - start] + cost);
		});
		let cost = this.before[start] + Math.min(within[end - start], TABLE_WORD + LONGER * (end - start - 2)) + this.after[end];
		for (let i = Math.max(0, end - this.longest); i <= start; i++) this.words(i, (to, one) => {
			if (to >= end) cost = Math.min(cost, this.before[i] + one + this.after[to]);
		});
		return cost - this.before[this.size];
	}
}
