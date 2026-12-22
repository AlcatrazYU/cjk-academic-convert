// The tables the converter reads: for each word and character of a text, what a target writes for it,
// what else it might be, and whether that is asked about. They are worked out from the dictionaries and
// our corrections before the plugin is built (scripts/tables); reading them is a longest-match walk.

// A place offering more than one form, in characters of its row.
export interface RowPlace {
	start: number;
	end: number;
	forms: readonly string[];
	asked: boolean;
	gloss: string;
}

export interface TableRow {
	out: readonly string[];
	places: readonly RowPlace[];
	// Whether the row can claim characters another word takes (decision 36).
	claims: boolean;
	// A word only the target's own list has (宋皇臺): it gives way to a word that crosses its end.
	yields: boolean;
	// What its forms mean, where it is not asked about on its own but in a clash of two words.
	gloss: string;
}

export interface Taken {
	start: number;
	end: number;
	// Null: no row, the characters stay.
	row: TableRow | null;
}

interface Node {
	next: Map<string, Node> | null;
	// As the table has it, until it is read.
	row: TableRow | string | null;
}

// A row's text in the tables: what is written ('=' for the word itself); '-' where it claims nothing, '<'
// where it gives way; then, each after a bar, the places, `start-end:form/form` with '?' where it is asked
// about or '.' where not and the gloss, and `#` and the row's own gloss.
export function parseCell(word: string, cell: string): TableRow {
	const [written = '', ...more] = cell.split('|');
	const mark = /[-<]$/.exec(written)?.[0];
	const form = mark ? written.slice(0, -1) : written;
	const row: TableRow = { out: [...(form === '=' ? word : form)], places: [], claims: !mark, yields: mark === '<', gloss: '' };
	const places: RowPlace[] = [];
	for (const part of more) {
		if (part.startsWith('#')) row.gloss = part.slice(1);
		else {
			const m = /^(\d+)-(\d+):([^?.]+)([?.])(.*)$/u.exec(part);
			if (!m) throw new Error(`table: ${word} ${cell}`);
			places.push({ start: Number(m[1]), end: Number(m[2]), forms: m[3]!.split('/'), asked: m[4] === '?', gloss: m[5]! });
		}
	}
	return { ...row, places };
}

export function cellText(word: string, { out, places, claims, yields, gloss }: TableRow): string {
	const form = out.join('');
	return [`${form === word ? '=' : form}${yields ? '<' : claims ? '' : '-'}`, ...places.map(p => `${p.start}-${p.end}:${p.forms.join('/')}${p.asked ? '?' : '.'}${p.gloss}`), ...(gloss ? [`#${gloss}`] : [])].join('|');
}

// Ideographic description sequences (⿰ and its operands) stay together where no row matches, as in
// OpenCC. The number of operands, by the operator.
const operands = (c: string): number => {
	const code = c.codePointAt(0)!;
	return code < 0x2ff0 || code > 0x2fff ? 0 : code === 0x2ff2 || code === 0x2ff3 ? 3 : 2;
};

// Where the description that starts at i ends; i + 1 where none does.
export function described(chars: readonly string[], i: number): number {
	let end = i + 1;
	for (let n = operands(chars[i]!); n > 0; n--) {
		if (end >= chars.length) return i + 1;
		if (!operands(chars[end]!)) end++;
		else {
			const inner = described(chars, end);
			if (inner === end + 1) return i + 1;
			end = inner;
		}
	}
	return end;
}

export class Table {
	private readonly root: Node = { next: null, row: null };

	constructor(rows: Iterable<readonly [word: string, row: TableRow | string]>) {
		for (const [word, row] of rows) this.set(word, row);
	}

	set(word: string, row: TableRow | string): void {
		let node = this.root;
		for (const c of word) {
			node.next ??= new Map();
			let next = node.next.get(c);
			if (!next) node.next.set(c, (next = { next: null, row: null }));
			node = next;
		}
		node.row = row;
	}

	// Every row whose word starts at i, shortest first.
	*at(chars: readonly string[], i: number): Generator<{ end: number; row: TableRow }> {
		let node: Node | undefined = this.root;
		for (let end = i; end < chars.length; ) {
			node = node.next?.get(chars[end++]!);
			if (!node) return;
			if (node.row === null) continue;
			if (typeof node.row === 'string') node.row = parseCell(chars.slice(i, end).join(''), node.row);
			yield { end, row: node.row };
		}
	}

	get(word: string): TableRow | null {
		const chars = [...word];
		for (const { end, row } of this.at(chars, 0)) if (end === chars.length) return row;
		return null;
	}

	// The longest words, from the left, without those that give way to an ordinary word (src/core/cut.ts).
	take(chars: readonly string[], givesWay?: (start: number, end: number, row: TableRow) => boolean): Taken[] {
		const out: Taken[] = [];
		for (let i = 0; i < chars.length; ) {
			let hit: { end: number; row: TableRow | null } = { end: 0, row: null };
			for (const m of this.at(chars, i)) if (m.end - i < 2 || !givesWay?.(i, m.end, m.row)) hit = m;
			if (hit.row?.yields && this.crossed(chars, i, hit.end)) hit = { end: i + 1, row: this.get(chars[i]!) };
			const end = hit.row ? hit.end : described(chars, i);
			out.push({ start: i, end, row: hit.row });
			i = end;
		}
		return out;
	}

	private crossed(chars: readonly string[], from: number, to: number): boolean {
		for (let i = from + 1; i < to; i++) for (const { end, row } of this.at(chars, i)) if (end > to && row.claims) return true;
		return false;
	}

	write(text: string): string {
		const chars = [...text];
		return this.take(chars).map(t => (t.row ? t.row.out.join('') : chars.slice(t.start, t.end).join(''))).join('');
	}
}
