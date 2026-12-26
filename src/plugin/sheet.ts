// The list to look over, kept so that it can be opened again (decision 88). It remembers nothing of what the
// user did since: it compares the note as it was written with the note as it is now, and lists the words that
// are still there, in the form they have now. So edits, an undo, or a list half done need no case of their own.
// Kept in memory only.

import { aliasAt, changesOf, writtenText } from '../core/convert.ts';
import type { Change, Converter, Piece, Target } from '../core/convert.ts';
import { countHan } from '../core/han.ts';
import { convertJoined } from '../core/joined.ts';
import { unique } from '../core/place.ts';
import type { Place, PlaceKind } from '../core/place.ts';
import type { Range, Segmentation } from '../core/segment.ts';
import { STANDARDS } from '../core/tables.ts';
import { offsets, standing } from './logic.ts';
import type { Listed, Written } from './logic.ts';

const meet = (x: Range, y: Range): boolean => x.from < y.to && y.from < x.to;

// A stretch two texts have in common: where it starts in each, and its length.
interface Match {
	a: number;
	b: number;
	n: number;
}

// How many differences are looked for in one stretch, and in all of a note: past that, a stretch counts as written
// anew, and its words are looked for by what stands beside them.
const MOST = 2000;
const IN_ALL = 6000;
// How many times as long as a match what differs around it must be, for the match to be chance.
const FAR = 4;
// How far beside a word is looked, and how much of it must be the same.
const BESIDE = 8;
const ENOUGH = 6;
// The lists kept for a note.
const KEPT = 100;

// What two sequences have in common, in order: the ends that are the same, and between them the fewest
// differences (Myers' algorithm); nothing between them if there are too many.
function common<T>(x: ArrayLike<T>, y: ArrayLike<T>, most: number): { out: Match[]; looked: number } {
	const least = Math.min(x.length, y.length);
	let head = 0;
	while (head < least && x[head] === y[head]) head++;
	let tail = 0;
	while (tail < least - head && x[x.length - 1 - tail] === y[y.length - 1 - tail]) tail++;
	const out: Match[] = head ? [{ a: 0, b: 0, n: head }] : [];
	let looked = 0;
	const n = x.length - head - tail;
	const m = y.length - head - tail;
	if (n && m) {
		const max = Math.min(n + m, most);
		const mid = max + 1;
		const reach = new Int32Array(2 * max + 3);
		const trace: Int32Array[] = [];
		// How far each diagonal k reached in fewer than d steps; `mid` is where diagonal 0 stands.
		const down = (v: Int32Array, mid: number, d: number, k: number): boolean => k === -d || (k !== d && v[mid + k - 1] < v[mid + k + 1]);
		let found = -1;
		for (let d = 0; d <= max && found < 0; d++) {
			looked = d;
			trace.push(reach.slice(mid - d - 1, mid + d + 2));
			for (let k = -d; k <= d; k += 2) {
				let i = down(reach, mid, d, k) ? reach[mid + k + 1] : reach[mid + k - 1] + 1;
				while (i < n && i - k < m && x[head + i] === y[head + i - k]) i++;
				reach[mid + k] = i;
				if (i >= n && i - k >= m) {
					found = d;
					break;
				}
			}
		}
		const between: Match[] = [];
		let i = n;
		let k = n - m;
		for (let d = found; d >= 0; d--) {
			const v = trace[d];
			const step = d ? down(v, d + 1, d, k) : false;
			const start = d ? (step ? v[d + 1 + k + 1] : v[d + 1 + k - 1] + 1) : 0;
			if (i > start) between.push({ a: head + start, b: head + start - k, n: i - start });
			if (!d) break;
			i = step ? start : start - 1;
			k += step ? 1 : -1;
		}
		out.push(...between.reverse());
	}
	if (tail) out.push({ a: x.length - tail, b: y.length - tail, n: tail });
	return { out, looked };
}

// Characters replaced one for one (a conversion, a choice, an undo): each stands where it stood.
function oneForOne(x: string, y: string): Match[] {
	const runs: Match[] = [];
	if (x.length !== y.length) return runs;
	for (let i = 0; i < x.length; i++) {
		if (x[i] !== y[i]) continue;
		const last = runs.at(-1);
		if (last && last.a + last.n === i) last.n++;
		else runs.push({ a: i, b: i, n: 1 });
	}
	return runs;
}

// Without the matches that are far shorter than what differs on either side of them: those are the same by chance.
function withoutChance(found: readonly Match[], a: number, b: number): Match[] {
	const out: Match[] = [];
	const gap = (from: Match | undefined, to: Match | undefined): number => {
		const x = (to ? to.a : a) - (from ? from.a + from.n : 0);
		const y = (to ? to.b : b) - (from ? from.b + from.n : 0);
		return Math.max(x, y);
	};
	found.forEach((m, i) => {
		out.push(m);
		// Dropping one leaves more that differs beside the one before it.
		while (out.length && out.at(-1)!.n * FAR <= Math.min(gap(out.at(-2), out.at(-1)), gap(out.at(-1), found[i + 1]))) out.pop();
	});
	return out;
}

// Whether at least half of a stretch is among its matches.
const mostly = (found: readonly Match[], size: number): boolean => found.reduce((n, m) => n + m.n, 0) * 2 >= size;

// What stretches were found to have in common: the lists of a note were made from much the same text.
type Known = Map<string, readonly Match[]>;

// A line that is not blank, and where it starts.
interface Line {
	text: string;
	at: number;
}

// Blank lines are alike everywhere: they do not tell where a line went.
function linesOf(text: string): Line[] {
	let at = 0;
	return text.split('\n').map(line => {
		const start = at;
		at += line.length + 1;
		return { text: line, at: start };
	}).filter(line => line.text.trim());
}

// The lines most like others, as pairs: at least half of the shorter one's pairs of characters are in the other too.
function alike(gone: readonly Line[], come: readonly Line[]): Array<[Line, Line]> {
	const pairsIn = (text: string): Set<string> => new Set(Array.from({ length: Math.max(0, text.length - 1) }, (_, i) => text.slice(i, i + 2)));
	const having = new Map<string, number[]>();
	const sizes = come.map((line, i) => {
		const pairs = pairsIn(line.text);
		for (const pair of pairs) having.set(pair, [...(having.get(pair) ?? []), i]);
		return pairs.size;
	});
	const taken = new Set<number>();
	return gone.flatMap(line => {
		const pairs = pairsIn(line.text);
		const shared = new Map<number, number>();
		for (const pair of pairs) for (const i of having.get(pair) ?? []) if (!taken.has(i)) shared.set(i, (shared.get(i) ?? 0) + 1);
		const [best, n] = [...shared].reduce((x, y) => (y[1] > x[1] ? y : x), [-1, 0]);
		if (best < 0 || n * 2 < Math.min(pairs.size, sizes[best])) return [];
		taken.add(best);
		return [[line, come[best]] as [Line, Line]];
	});
}

// What two versions of a note have in common: the lines that stayed, then those that were moved, then the
// characters of the lines that changed, and of those that changed and were moved. In the order of the earlier one.
export function matches(before: string, now: string, known: Known): Match[] {
	if (before === now) return before ? [{ a: 0, b: 0, n: before.length }] : [];
	const out: Match[] = [];
	const same = (x: Line, y: Line): void => void out.push({ a: x.at, b: y.at, n: x.text.length });
	let budget = IN_ALL;
	// Lines as one stretch each side, and what these have in common, line by line.
	const stretch = (x: readonly Line[], y: readonly Line[]): Match[] => {
		const [a, b] = [x, y].map(lines => lines.map(l => l.text).join('\n')) as [string, string];
		const key = `${a}\0${b}`;
		let found = known.get(key);
		if (!found) {
			found = oneForOne(a, b);
			if (!mostly(found, a.length)) {
				const { out: few, looked } = common(a, b, Math.min(MOST, budget));
				budget -= looked;
				found = withoutChance(few, a.length, b.length);
			}
			known.set(key, found);
		}
		const cut: Array<Match & { x: number; y: number }> = [];
		let i = 0;
		let j = 0;
		let iAt = 0;
		let jAt = 0;
		for (let { a: p, b: q, n } of found) {
			while (n > 0) {
				while (p > iAt + x[i].text.length) iAt += x[i++].text.length + 1;
				while (q > jAt + y[j].text.length) jAt += y[j++].text.length + 1;
				const size = Math.min(n, iAt + x[i].text.length - p, jAt + y[j].text.length - q);
				if (size) cut.push({ a: x[i].at + p - iAt, b: y[j].at + q - jAt, n: size, x: i, y: j });
				// The end of a line is skipped, with the line break it may be matched to.
				const step = size || 1;
				p += step;
				q += step;
				n -= step;
			}
		}
		if (x.length === 1 && y.length === 1) return cut;
		// A line that has little in common with one and more with another went to the other: two paragraphs may begin alike.
		const shared = new Map<string, number>();
		const most = new Map<string, number>();
		for (const m of cut) {
			const n = (shared.get(`${m.x} ${m.y}`) ?? 0) + m.n;
			shared.set(`${m.x} ${m.y}`, n);
			most.set(`x${m.x}`, Math.max(n, most.get(`x${m.x}`) ?? 0));
			most.set(`y${m.y}`, Math.max(n, most.get(`y${m.y}`) ?? 0));
		}
		return cut.filter(m => {
			const n = shared.get(`${m.x} ${m.y}`)!;
			return n * 2 >= Math.min(x[m.x].text.length, y[m.y].text.length) || n >= Math.max(most.get(`x${m.x}`)!, most.get(`y${m.y}`)!);
		});
	};
	const changed = (x: readonly Line[], y: readonly Line[]): void => {
		if (!x.length || !y.length) return;
		// As many lines as before: most likely the same lines, each changed a little.
		if (x.length === y.length) {
			const spent = budget;
			const found = x.flatMap((line, k) => stretch([line], [y[k]]));
			if (mostly(found, x.reduce((n, l) => n + l.text.length, 0))) {
				out.push(...found);
				return;
			}
			budget = spent;
		}
		out.push(...stretch(x, y));
	};
	const x = linesOf(before);
	const y = linesOf(now);
	const stayed = common(x.map(l => l.text), y.map(l => l.text), MOST).out;
	const gaps: Array<[Line[], Line[]]> = [];
	let i = 0;
	let j = 0;
	for (const m of [...stayed, { a: x.length, b: y.length, n: 0 }]) {
		gaps.push([x.slice(i, m.a), y.slice(j, m.b)]);
		for (let k = 0; k < m.n; k++) same(x[m.a + k], y[m.b + k]);
		i = m.a + m.n;
		j = m.b + m.n;
	}
	const moved = new Map<string, Line[]>();
	for (const [gone] of gaps) for (const line of gone) moved.set(line.text, [...(moved.get(line.text) ?? []), line]);
	for (const gap of gaps) {
		gap[1] = gap[1].filter(line => {
			const from = moved.get(line.text)?.shift();
			if (!from) return true;
			same(from, line);
			from.text = '';
			return false;
		});
	}
	const gone = gaps.map(gap => gap[0].filter(line => line.text));
	gaps.forEach(([, come], i) => changed(gone[i], come));
	out.sort((x, y) => x.a - y.a);
	// Lines mostly without a match on their side.
	const without = (lines: readonly Line[], found: readonly Match[], side: 'a' | 'b'): Line[] => {
		let i = 0;
		return lines.filter(({ text, at }) => {
			while (found[i] && found[i][side] + found[i].n <= at) i++;
			let n = 0;
			for (let k = i; found[k] && found[k][side] < at + text.length; k++) n += found[k].n;
			return n * 2 < text.length;
		});
	};
	const pairs = alike(without(gone.flat(), out, 'a'), without(gaps.flatMap(gap => gap[1]), [...out].sort((x, y) => x.b - y.b), 'b'));
	if (!pairs.length) return out;
	const within = (at: number, side: 0 | 1): boolean => pairs.some(pair => pair[side].at <= at && at < pair[side].at + pair[side].text.length);
	return [...out.filter(m => !within(m.a, 0) && !within(m.b, 1)), ...pairs.flatMap(([x, y]) => stretch([x], [y]))].sort((x, y) => x.a - y.a);
}

// Where the text of an earlier version of a note is now.
export class Follow {
	private readonly before: string;
	private readonly now: string;
	private readonly matches: Match[];

	constructor(before: string, now: string, known: Known = new Map()) {
		this.before = before;
		this.now = now;
		this.matches = matches(before, now, known);
	}

	// The first match that a test, once true, stays true for.
	private first(test: (m: Match) => boolean): number {
		let low = 0;
		let high = this.matches.length;
		while (low < high) {
			const mid = (low + high) >> 1;
			if (test(this.matches[mid])) high = mid;
			else low = mid + 1;
		}
		return low;
	}

	// A word, in whichever of its forms it has now; null if none of them stands where it stood.
	word(from: number, to: number, forms: readonly string[]): Range | null {
		const whole = this.matches[this.first(m => m.a + m.n >= to)];
		if (whole && whole.a <= from) return { from: whole.b + from - whole.a, to: whole.b + to - whole.a };
		// Next to the text beside it that is still there, of its own line: the lines around it may have gone elsewhere.
		const lineStart = this.before.lastIndexOf('\n', from - 1) + 1;
		const next = this.before.indexOf('\n', to);
		const lineEnd = next < 0 ? this.before.length : next;
		let left: Match | undefined = this.matches[this.first(m => m.a >= from) - 1];
		let right: Match | undefined = this.matches[this.first(m => m.a + m.n > to)];
		const alone = (!left || left.a + left.n <= lineStart) && (!right || right.a >= lineEnd);
		if (!alone) {
			if (left && left.a + left.n <= lineStart) left = undefined;
			if (right && right.a >= lineEnd) right = undefined;
		}
		const before = left ? Math.min(from, left.a + left.n) : 0;
		const start = left ? left.b + before - left.a : 0;
		const after = right ? Math.max(to, right.a) : 0;
		const end = right ? right.b + after - right.a : this.now.length;
		const places = (form: string): number[] => [...(left || alone ? [start + from - before] : []), ...(right ? [end - (after - to) - form.length] : [])];
		for (const form of forms) {
			for (const at of places(form)) {
				if (at < start || at + form.length > end || !this.now.startsWith(form, at)) continue;
				// All of its line that is left: then it is still a line of its own.
				if (alone && !(from === lineStart && to === lineEnd && (at === 0 || this.now[at - 1] === '\n') && (this.now[at + form.length] ?? '\n') === '\n')) continue;
				return { from: at, to: at + form.length };
			}
		}
		return null;
	}

	// A word whose stretch was moved or written anew: where one of its forms stands with the same text beside it, and
	// not where another word is.
	elsewhere(from: number, to: number, forms: readonly string[], taken: readonly Range[]): Range | null {
		const line = (s: string): string => s.replace(/^[^]*\n/, '');
		const left = line(this.before.slice(Math.max(0, from - BESIDE), from));
		const right = this.before.slice(to, to + BESIDE).replace(/\n[^]*$/, '');
		let best: Range | null = null;
		let most = Math.min(ENOUGH, Math.max(2, left.length + right.length)) - 1;
		for (const form of forms) {
			for (let at = this.now.indexOf(form); at >= 0; at = this.now.indexOf(form, at + 1)) {
				const end = at + form.length;
				let same = 0;
				for (let k = 1; k <= left.length && this.now[at - k] === left[left.length - k]; k++) same++;
				for (let k = 0; k < right.length && this.now[end + k] === right[k]; k++) same++;
				if (same <= most || taken.some(r => meet(r, { from: at, to: end }))) continue;
				most = same;
				best = { from: at, to: end };
			}
		}
		return best;
	}

	// What is left of ranges, in order.
	left(ranges: readonly Range[]): Range[] {
		const out: Range[] = [];
		for (const { from, to } of ranges) {
			for (let i = this.first(m => m.a + m.n > from); i < this.matches.length && this.matches[i].a < to; i++) {
				const m = this.matches[i];
				const start = m.b + Math.max(from, m.a) - m.a;
				out.push({ from: start, to: m.b + Math.min(to, m.a + m.n) - m.a });
			}
		}
		return out;
	}

	// Ranges as they are now, one for each line: what was written otherwise inside a line is still in it.
	lines(ranges: readonly Range[]): Range[] {
		return ranges.flatMap(range => {
			const out: Range[] = [];
			for (const r of this.left([range]).sort((x, y) => x.from - y.from)) {
				const last = out.at(-1);
				if (last && !this.now.slice(last.to, r.from).includes('\n')) last.to = Math.max(last.to, r.to);
				else out.push({ ...r });
			}
			return out;
		});
	}
}

// A word to look over, where it stands in the text of its list.
interface Word extends Range {
	forms: string[];
	kind: PlaceKind;
	rate: number;
	// The converter could not settle it.
	undecided: boolean;
	// The target of a wikilink without an alias it is in: another form is written as the alias (decision 23).
	link: Range | null;
}

// A list: the text it was made from, what was selected then, the ranges it answers for, and its words.
export interface Sheet {
	target: Target;
	text: string;
	selected: readonly Range[];
	ranges: Range[];
	words: Word[];
	// The characters a conversion wrote otherwise, to tell whether it was undone; none if nothing was converted.
	changes: Array<{ at: number; was: string; is: string; inWord: boolean }>;
	// Whether a choice was made in the list: the words' own characters then no longer tell.
	picked: boolean;
}

// The words of a list, in order; of two that share a character, the first.
function wordsOf(pieces: readonly Piece[]): Word[] {
	const words = pieces.flatMap(piece => {
		const at = offsets([...piece.source]).map(n => piece.from + n);
		return piece.places.map((p: Place & Partial<Listed>): Word => ({
			from: at[p.start],
			to: at[p.end],
			forms: p.choices,
			kind: p.kind,
			rate: p.rate ?? 0,
			undecided: p.undecided ?? false,
			link: piece.wikilink ? { from: piece.from, to: piece.to } : null,
		}));
	}).sort((x, y) => x.from - y.from);
	let end = 0;
	return words.filter(w => {
		if (w.from < end) return false;
		end = w.to;
		return true;
	});
}

// Whether something in a list could not be settled: then it is shown without being asked for.
export const undecided = (sheet: Sheet): boolean => sheet.words.some(w => w.undecided);

// The list of a conversion just written; null if it answers for nothing.
export function sheetOf(target: Target, text: string, pieces: readonly Piece[], { pieces: converted, moved, ranges: selected }: Written): Sheet | null {
	const words = wordsOf(pieces);
	const ranges: Range[] = [];
	const changes: Sheet['changes'] = [];
	let next = 0;
	for (const piece of converted) {
		const start = moved(piece.from);
		const end = start + writtenText(piece).length;
		let at = end - standing(piece).length;
		if (piece.converts) ranges.push({ from: at, to: end });
		// Text in the target's script already, but with a word the user wants to be asked about.
		else if (piece.places.some(p => !p.folded)) ranges.push(...words.filter(w => w.undecided && at <= w.from && w.to <= end).map(({ from, to }) => ({ from, to })));
		else continue;
		const inWord = (to: number): boolean => {
			while (words[next] && words[next].to <= at) next++;
			return !!words[next] && words[next].from < to;
		};
		if (piece.wikilink) {
			// What was added is the alias: without it, the bracket comes right after the target.
			const from = start + (piece.wikilink.target ?? piece.source).length;
			if (from < end) changes.push({ at: from, was: text[end], is: text.slice(from, end + 1), inWord: inWord(end) });
			continue;
		}
		const source = [...piece.source];
		[...piece.output].forEach((is, i) => {
			if (is !== source[i]) changes.push({ at, was: source[i], is, inWord: inWord(at + is.length) });
			at += is.length;
		});
	}
	return ranges.length ? { target, text, selected, ranges, words, changes, picked: false } : null;
}

// A list added to those of a note, the newest first.
export const withSheet = (sheets: readonly Sheet[], sheet: Sheet): Sheet[] => [sheet, ...sheets].slice(0, KEPT);

// Whether a conversion was undone: more of what it changed is back as it was than is still as it was written.
function undone(sheet: Sheet, follow: Follow, now: string): boolean {
	let back = 0;
	let there = 0;
	for (const { at, was, is, inWord } of sheet.changes) {
		if (inWord && sheet.picked) continue;
		const found = follow.word(at, at + is.length, [is, was]);
		if (!found) continue;
		if (now.slice(found.from, found.to) === is) there++;
		else back++;
	}
	return back > there;
}

// A word of a list that is still in the note.
export interface Found extends Range {
	word: Word;
	sheet: Sheet;
}

// Where a word is now. The target of a wikilink stays as it is, and the word is in the alias once it has one.
function find({ from, to, forms, link }: Word, sheet: Sheet, follow: Follow, now: string): Range | null {
	if (!link) return follow.word(from, to, forms);
	const target = follow.word(link.from, link.to, [sheet.text.slice(link.from, link.to)]);
	if (!target) return follow.word(from, to, forms);
	const alias = /^\\?\|/.exec(now.slice(target.to, target.to + 2));
	const at = alias ? target.to + alias[0].length + aliasAt(sheet.text.slice(link.from, link.to), from - link.from) : target.from + from - link.from;
	const form = forms.find(f => now.startsWith(f, at));
	return form === undefined ? null : { from: at, to: at + form.length };
}

// What the lists of a note come to now: the words still there, in order, what the lists answer for, and what was
// selected for them. Text converted again belongs to the newer list; a conversion that was undone has none.
export function together(sheets: readonly Sheet[], now: string): { words: Found[]; covered: Range[]; selected: Range[] } {
	const words: Found[] = [];
	const selected: Range[] = [];
	let covered: Range[] = [];
	const known: Known = new Map();
	for (const sheet of sheets) {
		const follow = new Follow(sheet.text, now, known);
		if (undone(sheet, follow, now)) continue;
		const found: Found[] = [];
		const lost: Word[] = [];
		for (const word of sheet.words) {
			const at = find(word, sheet, follow, now);
			if (at) found.push({ ...at, word, sheet });
			else lost.push(word);
		}
		for (const word of lost) {
			const at = follow.elsewhere(word.from, word.to, word.forms, found);
			if (at) found.push({ ...at, word, sheet });
		}
		// In the order of the note; of two that share a character now, the first.
		let end = 0;
		const standing = found.sort((x, y) => x.from - y.from).filter(w => {
			if (w.from < end) return false;
			end = w.to;
			return true;
		});
		words.push(...outside(standing, covered));
		selected.push(...follow.lines(sheet.selected));
		covered = [...covered, ...follow.left(sheet.ranges), ...standing].sort((x, y) => x.from - y.from);
	}
	return { words: words.sort((x, y) => x.from - y.from), covered, selected };
}

// The items that no range touches, both in order.
function outside<T extends Range>(items: readonly T[], ranges: readonly Range[]): T[] {
	let at = 0;
	return items.filter(item => {
		while (ranges[at] && ranges[at].to <= item.from) at++;
		return !ranges[at] || !meet(item, ranges[at]);
	});
}

// The parts of ranges that others, in order, do not cover.
function uncovered(ranges: readonly Range[], covered: readonly Range[]): Range[] {
	const out: Range[] = [];
	for (const { from, to } of ranges) {
		let at = from;
		for (const c of covered) {
			if (c.to <= at) continue;
			if (c.from >= to) break;
			if (c.from > at) out.push({ from: at, to: c.from });
			at = c.to;
		}
		if (at < to) out.push({ from: at, to });
	}
	return out;
}

// The lists that still hold: text looked over by a standard no longer chosen is looked over again.
export const holding = (sheets: readonly Sheet[], standard: Target): Sheet[] => sheets.filter(s => s.changes.length || !(STANDARDS as readonly Target[]).includes(s.target) || s.target === standard);

// The list of selected text the lists of its note do not answer for: text written by hand, or converted before.
// Null if there is none, or nothing in it; Simplified text has none, since it does not tell what it was.
export function lookOver(sheets: readonly Sheet[], text: string, selected: readonly Range[], standard: Target, converter: Pick<Converter, 'targetOf'>, look: (target: Target) => Piece[]): { sheet: Sheet | null; simplified: boolean } {
	const ranges = uncovered(selected, together(sheets, text).covered).filter(r => countHan(text, r.from, r.to));
	if (!ranges.length) return { sheet: null, simplified: false };
	const target = converter.targetOf(ranges.map(r => text.slice(r.from, r.to)).join('\n'), standard);
	if (target === 's') return { sheet: null, simplified: true };
	const words = wordsOf(look(target)).filter(w => ranges.some(r => meet(w, r)));
	return { sheet: words.length ? { target, text, selected, ranges, words, changes: [], picked: false } : null, simplified: false };
}

// The words as the window shows them and writes them: in the pieces of the note as it is now, each with the form
// it has now first. A word that now stands in text we do not change (code, a link's address) is left out.
export function piecesOf(text: string, segmentation: Segmentation, words: readonly Found[]): { pieces: Piece[]; at: Map<Piece, Found[]> } {
	const bare = (source: string): Piece => ({ from: 0, to: source.length, source, output: source, script: 't', converts: false, places: [], basis: [...source].map(() => 'source' as const), wikilink: null });
	const all = segmentation.ranges.flatMap(({ segments }) => [
		...convertJoined(text, segments, joined => [bare(joined)]),
		...segments.flatMap(s => (s.kind === 'wikilink' ? [{ ...bare(text.slice(s.from, s.to)), from: s.from, to: s.to, wikilink: { inTable: s.inTable } }] : [])),
	]).sort((x, y) => x.from - y.from);
	const pieces: Piece[] = [];
	const at = new Map<Piece, Found[]>();
	// How far into the piece at hand its characters are counted: a piece can be a whole long note.
	let counted = { upTo: 0, n: 0 };
	let i = 0;
	for (const word of words) {
		const last = pieces.at(-1);
		let piece: Piece | undefined;
		if (last && last.from <= word.from && word.to <= last.to) piece = last;
		else {
			while (all[i] && all[i].to <= word.from) i++;
			const first = all[i];
			if (!first || first.from > word.from) continue;
			// A word may cross from one piece to the next, over the marks of bold or italic text.
			let end = i;
			while (all[end] && all[end].to < word.to) end++;
			const until = all[end];
			if (!until || until.from >= word.to) continue;
			if (last && first.from < last.to) {
				({ source: last.source, output: last.output, basis: last.basis, converts: last.converts, wikilink: last.wikilink } = bare(text.slice(last.from, until.to)));
				last.to = until.to;
				piece = last;
			}
			else {
				piece = first === until ? first : { ...bare(text.slice(first.from, until.to)), from: first.from, to: until.to };
				pieces.push(piece);
				at.set(piece, []);
			}
		}
		if (piece !== last) counted = { upTo: piece.from, n: 0 };
		const start = counted.n + [...text.slice(counted.upTo, word.from)].length;
		counted = { upTo: word.from, n: start };
		const form = text.slice(word.from, word.to);
		const { forms, kind, rate, undecided } = word.word;
		const place: Listed = { start, end: start + [...form].length, source: form, choices: unique([form, ...forms]), kind, folded: false, gloss: '', rate, undecided, target: word.sheet.target };
		piece.places.push(place);
		at.get(piece)!.push(word);
	}
	return { pieces, at };
}

// The replacements to make for choices made in the window. A choice of the user's own is one more form of its word.
export function chosen(pieces: readonly Piece[], at: ReadonlyMap<Piece, readonly Found[]>, choices: ReadonlyMap<Piece, ReadonlyMap<number, string>>): Change[] {
	const out: Change[] = [];
	for (const piece of pieces) {
		const made = choices.get(piece);
		if (!made?.size) continue;
		for (const [index, form] of made) {
			const { word, sheet } = at.get(piece)![index];
			sheet.picked = true;
			if (!word.forms.includes(form)) word.forms = [...word.forms, form];
		}
		out.push(...changesOf(piece, writtenText(piece, made)));
	}
	return out;
}
