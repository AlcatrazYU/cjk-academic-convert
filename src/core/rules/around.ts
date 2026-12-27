// What stands around a character in the text tells how it is written, where neither the tables nor the characters
// beside it do: 走進帳篷 is a tent and 貨款先入帳 an account, 以防守著稱 is known for (decision 136). The rows are in
// src/data/around.tsv. A row is about one character and is looked at only where that character stands: it is no
// word of the tables, takes no character from a word beside it, and changes nothing in how another is written.
//
// The first row that fits decides: it writes a form, only lists it where the text may mean either, or leaves the
// place as it is (which keeps the rows below from it). A row writes only where what stands there can mean nothing else;
// where it had to name what must not stand there, reviewers always found one more. What a row writes is listed with the
// form it would have had, and what was asked about before still is.

import { KEPT } from '../detect.ts';
import type { Script } from '../detect.ts';
import { unique } from '../place.ts';
import type { Place } from '../place.ts';
import type { Written } from '../read.ts';

const HAN = '\\p{Script=Han}';
const REACH = 24;
const HEADER = 'from\tto\tchar\tform\thow\tbefore\tnot-before\tafter\tnot-after';
const HOWS = ['write', 'list', 'keep'] as const;

interface Row {
	form: string;
	how: (typeof HOWS)[number];
	// Whether it takes the characters after it for a given name.
	names: boolean;
	fits: (before: string, after: string) => boolean;
}

// What a word of a row may hold besides characters: {name}, any word of a list; ^, a mark or the edge of the text; ., any
// Chinese character; ~, anything within the sentence; -, something within the clause; 0, a letter or a figure; %, two
// characters of the list `given`, as a given name after a surname has them, that are no word and begin none with the
// character of the row; & one such character.
const SIGNS: Record<string, string> = { '.': HAN, '~': '[^。！？!?；;\\n]{0,20}', '-': '[^，,。！？!?；;\\n]{1,16}', '0': '[A-Za-z0-9]' };
const EDGE = `[^${HAN}\\p{L}\\p{N}${KEPT}]`;

export class Around {
	private readonly rows = new Map<string, Row[]>();

	constructor(text: string, isWord: (word: string) => boolean) {
		const lists = new Map<string, string>();
		const list = (name: string, before: boolean): string => {
			const words = lists.get(name);
			if (words === undefined) throw new Error(`around.tsv: no list ${name}`);
			return either(words, before);
		};
		const either = (words: string, before: boolean): string => `(?:${words.split(' ').map(word => word.replace(/\{([^}]+)\}|[\^.~\-0%&]/gu, (sign: string, name: string | undefined) => {
			if (name !== undefined) return list(name, before);
			if (sign === '%' || sign === '&') return `(${list('given', before).repeat(sign === '%' ? 2 : 1)})`;
			return sign === '^' ? (before ? `(?:^|${EDGE})` : `(?:$|${EDGE})`) : SIGNS[sign];
		})).join('|')})`;
		// Whether the text has one of the words there, and what stands for a given name is no word.
		const pattern = (words: string, before: boolean, char: string): ((near: string) => boolean) | null => {
			if (!words) return null;
			const each = words.split(' ').map(word => new RegExp(before ? `${either(word, before)}$` : `^${either(word, before)}`, 'u'));
			return near => each.some(one => {
				const found = one.exec(near);
				return !!found && found.slice(1).every(name => name === undefined || (!isWord(name) && !isWord(char + [...name][0]) && !isWord(char + name)));
			});
		};
		for (const line of text.split('\n')) {
			if (!line || line.startsWith('#') || line.startsWith(HEADER)) continue;
			const cells = line.split('\t');
			if (cells[0] === 'let') {
				lists.set(cells[1], cells[2]);
				continue;
			}
			const [from, to, char, form, how, before = '', notBefore = '', after = '', notAfter = ''] = cells;
			if (!HOWS.includes(how as Row['how']) || [...char].length !== 1 || [...form].length !== 1) throw new Error(`around.tsv: ${line}`);
			const [b, nb, a, na] = [pattern(before, true, char), pattern(notBefore, true, char), pattern(after, false, char), pattern(notAfter, false, char)];
			const row: Row = { form, how: how as Row['how'], names: /[%&]/.test(after), fits: (x, y) => (!b || b(x)) && (!a || a(y)) && !nb?.(x) && !na?.(y) };
			for (const target of to.split(',')) {
				const key = `${from}>${target} ${char}`;
				this.rows.set(key, [...(this.rows.get(key) ?? []), row]);
			}
		}
	}

	// `begins`: where in the text kept text is a mark that begins a line or a cell, as an edge of the text does.
	write(script: Script, target: string, w: Written, begins: ReadonlySet<number>): void {
		const { src } = w;
		const found: Array<{ i: number; form: string; writes: boolean }> = [];
		// The end of the word that holds each character with the one before it or two after it: it is no surname (由于, 游辞浮说).
		let held: Set<number> | null = null;
		const inWord = (i: number): boolean => {
			held ??= new Set(w.words.flatMap(({ start, end }) => Array.from({ length: end - start }, (_, k) => start + k).filter(k => k > start || end > k + 2)));
			return held.has(i);
		};
		src.forEach((c, i) => {
			const rows = this.rows.get(`${script}>${target} ${c}`);
			if (!rows) return;
			const near = (step: -1 | 1, over: boolean): string => {
				const found: string[] = [];
				for (let k = i + step; k >= 0 && k < src.length && found.length < REACH; k += step) if (begins.has(k)) found.push('\n');
				else if (!over || src[k] !== KEPT) found.push(src[k]);
				return (step < 0 ? found.reverse() : found).join('');
			};
			// Kept text between (a link's address) may be anything: nothing is written over it, only listed, as a reader passes over it.
			const [whole, over] = [false, true].map(o => [near(-1, o), near(1, o)] as const);
			// A form to list that is written already says nothing: the next row is looked at.
			const row = rows.find(r => !(r.names && inWord(i)) && !(r.how === 'list' && r.form === w.out[i]) && r.fits(...(r.how === 'write' ? whole : over)));
			if (row && row.how !== 'keep') found.push({ i, form: row.form, writes: row.how === 'write' });
		});
		if (found.length) put(w, found);
	}
}

// Writes the forms, or offers them, and has each place listed. A place that is there already keeps every form it has, and is
// asked about if it was.
function put(w: Written, found: ReadonlyArray<{ i: number; form: string; writes: boolean }>): void {
	const at = new Map(found.filter(({ i, form }) => w.out[i] !== form).map(one => [one.i, one]));
	const was = new Map([...at.keys()].map(i => [i, w.out[i]]));
	for (const { i, form, writes } of at.values()) if (writes) {
		w.out[i] = form;
		w.basis[i] = 'beside';
	}
	const covered = new Set<number>();
	const places = w.places.map((p): Place => {
		const inside = Array.from({ length: p.end - p.start }, (_, k) => p.start + k).filter(i => at.has(i));
		if (!inside.length) return p;
		for (const i of inside) covered.add(i);
		const now = w.out.slice(p.start, p.end);
		const other = inside.flatMap(i => [was.get(i)!, at.get(i)!.form].map(form => now.map((c, k) => (p.start + k === i ? form : c)).join('')));
		return { ...p, choices: unique([now.join(''), ...p.choices, ...other]), shown: true };
	});
	for (const [i, { form }] of at) if (!covered.has(i)) places.push({ start: i, end: i + 1, source: w.src[i], choices: unique([w.out[i], was.get(i)!, form]), kind: 'multiple', folded: true, shown: true, gloss: '' });
	w.places = places.sort((a, b) => a.start - b.start || b.end - a.end);
}
