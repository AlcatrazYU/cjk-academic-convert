// Converting the selected text of a note: script detection, the tables for each stretch, the rules a
// table cannot hold, and the report of what was and was not converted (方案第二稿 §3, steps 2 to 5).
// Nothing here writes: the result says what to replace, and the editor layer writes it in one
// transaction after the user has confirmed.

import { detectScripts, maybeJapanese, overallScript, scriptEvidence, writesZhu } from './detect.ts';
import type { DetectUnit, Script, ScriptSets } from './detect.ts';
import { DERIVED, HANGUL } from './forms.ts';
import { isHan } from './han.ts';
import { convertJoined } from './joined.ts';
import { Meanings } from './meanings.ts';
import type { Meaning } from './meanings.ts';
import { ownFormOf, OwnWords, ownWordFrom } from './own.ts';
import type { OwnWord } from './own.ts';
import { groupPlaces, InvariantError, unique } from './place.ts';
import type { DoubtRow, Place } from './place.ts';
import { gaveWay } from './review.ts';
import { read } from './read.ts';
import type { Basis, Written } from './read.ts';
import { mixed } from './rules/mixed.ts';
import { surnames } from './rules/surname.ts';
import { tally } from './segment.ts';
import type { Segmentation, Tally } from './segment.ts';
import { lazy } from './tables.ts';
import type { Tables, Target } from './tables.ts';

export type { Target } from './tables.ts';

const NOWHERE: ReadonlySet<number> = new Set();

// How far around a selection to look for what tells its script.
const AROUND = 2000;

// Where nothing in the text tells the script, assume the one the user is converting from.
const FALLBACK: Record<Target, Script> = { s: 't', gov: 's', tw: 's', hk: 's', mo: 's', jp: 's', old: 'j', kr: 't' };

export interface Piece {
	// UTF-16 span of the note.
	from: number;
	to: number;
	source: string;
	// The text written with every place at its first choice.
	output: string;
	script: Script;
	// Whether the text is in another script than the target's.
	converts: boolean;
	// Places within this piece, in code points of source and output.
	places: Place[];
	// Per code point of the output, what decided it.
	basis: Basis[];
	// A wikilink target without an alias: written as `target|output` (decision 23). The target is the source, unless
	// the heading it names was converted too (decision 98).
	wikilink: { inTable: boolean; target?: string } | null;
}

export interface Report {
	// Han characters sent to the converter.
	sent: number;
	// Han characters the written text changes.
	changed: number;
	places: number;
	rows: number;
	foldedRows: number;
	// Han characters left as they are, by reason (structure, properties, unknown, wikilink part).
	kept: Tally['kept'];
	// Han characters in text already in the target script.
	unrouted: number;
	unknownNames: string[];
}

export interface Conversion {
	pieces: Piece[];
	rows: DoubtRow[];
	report: Report;
}

export class Converter {
	readonly tables: Tables;
	readonly unit: DetectUnit;
	private readonly evidenceSets: () => ScriptSets;
	private readonly meanings: () => Meanings;
	private own: OwnWords | null = null;

	constructor(tables: Tables, unit: DetectUnit = 'clause') {
		this.tables = tables;
		this.unit = unit;
		this.evidenceSets = lazy(() => scriptEvidence(tables.scripts(), tables.cues()));
		this.meanings = lazy(() => {
			const written = new Map<string, string | null>();
			return new Meanings(tables.meanings(), (target, word) => {
				const key = `${target}\t${word}`;
				if (!written.has(key)) {
					const { out, places } = this.written(target, 's', word);
					written.set(key, places.some(p => !p.folded) ? null : out.join(''));
				}
				return written.get(key)!;
			}, form => tables.vocabulary().crossed(this.written('s', 't', form).out));
		});
	}

	// The script of text no character decides: the target's usual source; but 著 where only Traditional
	// text writes it (坐著) is Traditional.
	private fallbackFor(target: Target, text: string): Script {
		if (DERIVED[target] && FALLBACK[target] !== 's' && this.hasSimplifiedWord(target, text)) return 's';
		return FALLBACK[target] !== 't' && writesZhu(this.evidenceSets(), this.tables.cues(), text) ? 't' : FALLBACK[target];
	}

	// Whether a text no character decides has a word only Simplified Chinese writes so (建筑 谷物), or one only Chinese
	// sentences have (decision 112). For kyujitai it is to be a word that Japanese writes otherwise.
	private hasSimplifiedWord(target: Target, text: string): boolean {
		if (this.evidenceSets().chinese.test(text)) return true;
		const { src, out, places, words } = this.written('tw', 's', text);
		return words.some(({ start, end }) => {
			const word = src.slice(start, end).join('');
			return out.slice(start, end).join('') !== word && this.tables.vocabulary().has(word) && !places.some(p => !p.folded && p.start < end && start < p.end) && (target === 'kr' ? ['hk'] as const : ['hk', 'gov', 'jp'] as const).every(other => this.written(other, 's', word).out.join('') !== word);
		});
	}

	// Whether selected text that does not show its script stands in Japanese (decision 112): 予定 in これからの予定は.
	private inJapanese(note: string, segments: ReadonlyArray<{ from: number; to: number }>): boolean {
		const first = segments[0];
		const last = segments.at(-1);
		if (!first || !last || !maybeJapanese(this.evidenceSets(), segments.map(s => note.slice(s.from, s.to)).join('\n'))) return false;
		const from = note.lastIndexOf('\n', Math.max(0, first.from - AROUND)) + 1;
		const end = note.indexOf('\n', last.to + AROUND);
		const spans = detectScripts(this.evidenceSets(), note.slice(from, end < 0 ? note.length : end), 's', this.unit).filter(s => s.script !== 'j');
		return !segments.some(s => spans.some(p => p.from + from < s.to && s.from < p.to + from));
	}

	// The user's own words (decision 85), instead of those given before.
	useOwnWords(words: readonly OwnWord[]): void {
		this.own = words.length ? new OwnWords(this.tables, this.written, words) : null;
	}

	// Whether a word of the user's own had better be asked about at each place, for one of the targets.
	betterAsked(word: OwnWord, targets: readonly Target[]): boolean {
		const own = new OwnWords(this.tables, this.written, []);
		return targets.some(target => own.betterAsked(word, target));
	}

	// A word of the user's own as a target writes it.
	ownForm(target: Target, word: OwnWord): string {
		return new OwnWords(this.tables, this.written, []).formOf(target, word);
	}

	// A word of the user's own from the one form given, and that form in its script's characters.
	ownWord(script: Script, text: string, standard: Target): OwnWord {
		const form = ownFormOf(this.written, script, text, standard);
		return ownWordFrom(script === 's' && this.isName(form) ? this.writtenName : this.written, script, form, standard);
	}

	// Whether a word given on its own is taken for a name (于国强): two or three characters, a surname first, and no
	// word the tables have nor the beginning of an ordinary one (范围内). In a sentence more is asked for; here
	// nothing else tells it.
	private isName(text: string): boolean {
		const src = [...text];
		if (src.length < 2 || src.length > 3 || !src.every(isHan) || !this.tables.cues().set('surname-alone').has(src[0])) return false;
		return !this.tables.vocabulary().has(src.slice(0, 2).join('')) && !this.written('gov', 's', text).words.some(w => w.start === 0 && w.end === src.length);
	}

	// A name as a target writes it: as after the character that says a surname follows.
	private readonly writtenName = (target: Target, script: Script, source: string): Written => {
		if (script !== 's') return this.written(target, script, source);
		const [mark] = this.tables.cues().set('surname-mark');
		const w = this.written(target, script, mark + source);
		return { ...w, src: w.src.slice(1), out: w.out.slice(1), basis: w.basis.slice(1), places: [], words: [], yielded: [] };
	};

	// Text of one script as a target writes it. `begins`: where in it kept text is a mark that begins a line. Where it is only
	// read for its words (null), what stands around a character is left aside: 座標 is written 坐标, but it is the word 座标.
	private readonly written = (target: Target, script: Script, source: string, begins: ReadonlySet<number> | null = NOWHERE): Written => {
		const { tables } = this;
		const derived = DERIVED[target];
		if (derived) return tables.forms(target)!.write(script, this.written(derived.by, script, source, begins), this.written(derived.sense, script, source, begins));
		const src = [...source];
		const column = src.some(isHan) ? tables.column(target, script) : null;
		const w: Written = column ? read(column, source) : { src, out: [...src], basis: src.map(() => 'source'), places: [], words: [], yielded: [] };
		if (column && script === 's') surnames(tables.target(target).surnames, column, w);
		mixed(tables, target, script, source, w);
		if (begins) tables.around().write(script, target, w, begins);
		return w;
	};

	// Convert one stretch of plain text: pieces by script. `fallback` is the script assumed where
	// nothing in the stretch decides it; `known` the script, where that is settled.
	convertText(target: Target, text: string, offset = 0, fallback: Script = this.fallbackFor(target, text), known?: Script, begins: ReadonlySet<number> = NOWHERE): Piece[] {
		const spans = known ? [{ from: 0, to: text.length, script: known }] : detectScripts(this.evidenceSets(), text, fallback, this.unit, this.fallbackFor(target, text));
		const marks = [...begins];
		let next = 0;
		return spans.map(({ from, to, script }) => {
			const source = text.slice(from, to);
			const here = new Set<number>();
			for (let last = from, points = 0; marks[next] < to; next++) {
				points += [...text.slice(last, marks[next])].length;
				last = marks[next];
				here.add(points);
			}
			const w = this.written(target, script, source, here);
			if (target !== 's' || script !== 's') this.own?.write(target, script, source, w);
			const output = w.out.join('');
			checkInvariant(source, output);
			return { from: offset + from, to: offset + to, source, output, script, converts: !(script === 's' && target === 's') && !(script === 'j' && target === 'jp'), places: w.places, basis: w.basis, wikilink: null };
		});
	}

	// Whether a place the converter settled in Traditional or Japanese text need not be listed: a character that is
	// written right for the target wherever it stands (decision 127), or one in a word that is (decision 131), where no
	// other word may claim a part of it (名|著重 is not 著重), no title follows (關於先生: a surname) and no name may end in
	// its first character (李承乾|杯中, 本書由顧隨|著: decision 135).
	settled(target: Target): (place: Place, piece: Piece) => boolean {
		const rows = this.tables.settled(target);
		const longest = Math.max(0, ...[...rows].map(row => [...row].indexOf(' ')));
		const cues = this.tables.cues();
		const title = cues.pattern('surname-title', '^.');
		const nameBefore = (src: readonly string[], out: readonly string[], from: number): boolean => {
			if (cues.set('name-at-word').has(src.slice(from - 1, from + 1).join(''))) return true;
			// The two before are no name if they are a word: 高溫|乾旱.
			if (from > 1 && this.tables.vocabulary().has(out.slice(from - 2, from).join(''))) return false;
			return cues.set('author-surname').has(src[from - 1]) || (from > 1 && cues.set('author-surname').has(src[from - 2]));
		};
		const splits = (src: readonly string[], from: number, to: number): boolean => (to > from + 1 && src[from + 1] === cues.one('zhu')) || cues.set('name-splits').has(src[from]) || cues.set('name-at-word').has(src.slice(from - 1, from + 1).join(''));
		return ({ start, end, source, choices }, piece) => {
			if (rows.has(`${source} ${choices[0]}`)) return true;
			if (longest < 2) return false;
			const [src, out] = [[...piece.source], [...piece.output]];
			let crossed: ((from: number, to: number) => boolean) | null = null;
			for (let from = Math.max(0, end - longest); from <= start; from++) for (let to = Math.max(end, from + 2); to <= Math.min(src.length, from + longest); to++) {
				if (!rows.has(`${src.slice(from, to).join('')} ${out.slice(from, to).join('')}`)) continue;
				// 沿著|作業, 沿|著作: the word does not settle it.
				if (src[to - 1] === cues.one('zhu') && cues.set('zhu-or-zhe').has(src[to])) continue;
				crossed ??= this.tables.vocabulary().crossed(out);
				if (!crossed(from, to) && !title.test(out.slice(to - 1, to + 3).join('')) && !(from > 0 && splits(src, from, to) && nameBefore(src, out, from))) return true;
			}
			return false;
		};
	}

	// What tells the forms of a place apart, in text written for a target (decision 90). Where another word stands across
	// the edge of the place (`crossed`), that is told by its characters.
	meaningsOf(target: Target, forms: readonly string[], crossed = false): Map<string, Meaning[]> {
		if (!DERIVED[target]) return this.meanings().of(target, forms, crossed);
		const said = this.derivedMeanings(target, forms, crossed);
		// A word written with other characters since the reforms (decision 105): where nothing else tells the two apart.
		const before = this.tables.forms(target)!;
		const each = forms.map(form => JSON.stringify(said.get(form)));
		if (!forms.some(form => before.wasWritten(form)) || (!each.includes('[]') && new Set(each).size === forms.length)) return said;
		return new Map(forms.map(form => [form, [{ kind: before.wasWritten(form) ? 'before' : 'today' }]]));
	}

	// A target of forms alone has no lists of its own: what tells two forms apart is told by the target that keeps the
	// senses apart, else by the one it is read by.
	private derivedMeanings(target: Target, forms: readonly string[], crossed: boolean): Map<string, Meaning[]> {
		const { sense, by } = DERIVED[target]!;
		const written = (other: Target): string[] => forms.map(form => this.written(other, 't', form).out.join(''));
		const told = (other: Target, asked: readonly string[]) => {
			// What is official there is not said to be official here.
			const said = new Map([...this.meanings().of(other, asked, crossed, target, forms)].map(([form, list]) => [form, list.map((m): Meaning => ('char' in m ? m : { kind: 'same' }))]));
			const each = [...said.values()].map(list => JSON.stringify(list));
			// A character seldom used there may be the usual one here.
			return { said, whole: !each.includes('[]'), rare: [...said.values()].some(list => list.some(m => m.kind === 'rare')), apart: new Set(each).size };
		};
		const asked = written(sense);
		const first = told(sense, asked);
		// As they stand, where it has them; in its own forms (麪 for 麵); and by the other.
		const tries = [told(sense, forms), ...(new Set(asked).size === forms.length ? [first] : []), told(by, written(by)), told(by, forms)].filter(t => t.whole);
		// A form of which the same words are said as of one before it (周庄 beside 周莊) is said to mean the same.
		const once = (said: Map<string, Meaning[]>): Map<string, Meaning[]> => {
			const before = new Set<string>();
			return new Map([...said].map(([form, list]) => {
				const text = JSON.stringify(list);
				const again = before.has(text) && list.every(m => m.kind === 'words');
				before.add(text);
				return [form, again ? [{ kind: 'same' }] : list];
			}));
		};
		for (const some of [tries.filter(t => !t.rare), tries]) for (const n of [forms.length, 2, 1]) for (const t of some) if (t.apart >= n) return once(t.said);
		return new Set(asked).size === 1 ? new Map(forms.map(form => [form, [{ kind: 'same' }]])) : once(first.said);
	}

	// What to look over in text written for a target, as it stands: nothing is converted, the pieces hold the
	// places and the forms they may have instead.
	review(target: Target, text: string, segmentation: Segmentation): Piece[] {
		// Text in the forms of another target is looked over by its list.
		const derived = DERIVED[target];
		const forms = this.tables.forms(target);
		const by = derived?.by ?? target;
		const script: Script = by === 'jp' ? 'j' : 't';
		const list = this.tables.review(by);
		// What its own texts write in more than one way comes first (decision 104).
		const first = derived && this.tables.review(target);
		const column = this.tables.column(by, 's');
		if (!list || !column) return [];
		const look = (source: string): Piece => {
			const chars = [...source];
			const simplified = this.written('s', script, source, null).out;
			const { words, yielded } = read(column, simplified.join(''));
			const form = forms ? this.written(by, script, source).out : this.own?.standard(target, chars) ?? chars;
			const own = this.own?.at(script, source, words) ?? new Set<number>();
			const crossed = this.tables.vocabulary().crossed(simplified, column.tables[0], form);
			const housed = this.tables.vocabulary().housed(simplified);
			const ends = this.tables.cues().pattern('one-character', '', '$');
			const places = gaveWay(form, yielded.filter(y => !housed(y.start, y.end)), list.places(form, simplified, words, crossed, ends)).filter(p => !own.has(p.start)).map(p => {
				const asWritten = (choice: string): string => [...choice].map((c, k) => (c === form[p.start + k] ? chars[p.start + k] : forms?.usual(c) ?? c)).join('');
				return { ...p, source: asWritten(p.source), choices: unique(p.choices.map(asWritten)) };
			}).filter(p => p.choices.length > 1);
			for (const p of first?.places(chars, simplified, words, crossed, ends) ?? []) if (!own.has(p.start)) places.splice(0, places.length, ...places.filter(q => q.end <= p.start || q.start >= p.end), p);
			for (const p of forms?.doubts(form, chars) ?? []) if (!own.has(p.start) && !places.some(q => p.start < q.end && q.start < p.end)) places.push({ ...p, folded: false });
			places.sort((a, b) => a.start - b.start);
			for (const p of places) if (crossed(p.start, p.end)) p.crossed = true;
			return { from: 0, to: source.length, source, output: source, script, converts: false, places, basis: chars.map(() => 'source' as const), wikilink: null };
		};
		const links = segmentation.ranges.flatMap(range => range.segments).flatMap(s => (s.kind === 'wikilink' ? [{ ...look(text.slice(s.from, s.to)), from: s.from, to: s.to, wikilink: { inTable: s.inTable } }] : []));
		return [...segmentation.ranges.flatMap(range => convertJoined(text, range.segments, joined => [look(joined)])), ...links].sort((x, y) => x.from - y.from);
	}

	// The script most of a text is in, if its characters tell.
	scriptOf(text: string): Script | null {
		return overallScript(this.evidenceSets(), text);
	}

	// The target whose writing a text is in; `standard`, if it is Traditional Chinese or its characters do not tell.
	targetOf(text: string, standard: Target): Target {
		const script = this.scriptOf(text);
		if (script === 's') return 's';
		if (script !== 'j') return HANGUL.test(text) ? 'kr' : standard;
		const src = [...text];
		const [today, before] = (['jp', 'old'] as const).map(target => this.written(target, 'j', text).out.filter((c, i) => c !== src[i]).length);
		return today > before ? 'old' : 'jp';
	}

	// Text copied from a PDF file may have signs for parts of characters (U+2E80 to U+2FD5) where the characters
	// themselves belong, which look the same: it is read, and written, with the characters (decision 111).
	private readonly characters = lazy(() => new Map([...this.tables.cues().set('radical')].map(pair => [...pair] as [string, string])));

	private withCharacters(text: string): string {
		return text.replace(/[\u2e80-\u2fd5]/g, c => this.characters().get(c) ?? (c >= '\u2f00' ? c.normalize('NFKC') : c));
	}

	// Convert the text segments of the selections, and the targets of wikilinks without an alias.
	convert(target: Target, note: string, segmentation: Segmentation): Conversion {
		const text = this.withCharacters(note);
		const segments = segmentation.ranges.flatMap(r => r.segments).filter(s => s.kind !== 'keep');
		const all = segments.map(s => text.slice(s.from, s.to)).join('\n');
		const fallback = overallScript(this.evidenceSets(), all) ?? this.fallbackFor(target, segments.map(s => text.slice(s.from, s.to)).join(''));
		const known = this.inJapanese(text, segments) ? 'j' : undefined;
		const pieces: Piece[] = [];
		for (const range of segmentation.ranges) {
			pieces.push(...convertJoined(text, range.segments, (joined, begins) => this.convertText(target, joined, 0, fallback, known, begins)));
			for (const seg of range.segments) {
				if (seg.kind !== 'wikilink') continue;
				const converted = this.convertText(target, text.slice(seg.from, seg.to), seg.from, fallback, known);
				// One piece for the whole target: the alias is the converted target.
				const output = converted.map(p => p.output).join('');
				const places: Place[] = [];
				let shift = 0;
				for (const p of converted) {
					for (const place of p.places) places.push({ ...place, start: place.start + shift, end: place.end + shift });
					shift += [...p.source].length;
				}
				pieces.push({
					from: seg.from,
					to: seg.to,
					source: text.slice(seg.from, seg.to),
					output,
					script: converted[0]?.script ?? fallback,
					converts: converted.some(p => p.converts),
					places,
					basis: converted.flatMap(p => p.basis),
					wikilink: { inTable: seg.inTable },
				});
			}
		}
		if (text !== note) for (const p of pieces) p.source = note.slice(p.from, p.to);
		pieces.sort((x, y) => x.from - y.from);
		const rows = groupPlaces(pieces.flatMap(p => p.places));
		return { pieces, rows, report: report(text, segmentation, pieces, rows) };
	}
}

// Before anything is written: the output has as many code points as the source, and every code
// point that is not Han is unchanged (方案第二稿 §3, step 5).
export function checkInvariant(source: string, output: string): void {
	const a = [...source];
	const b = [...output];
	if (a.length !== b.length) throw new InvariantError(`${a.length} code points in, ${b.length} out`);
	a.forEach((c, i) => {
		if (c !== b[i] && !(isHan(c) && isHan(b[i]))) throw new InvariantError(`non-Han character changed at ${i}`);
	});
}

function hanChanged(source: string, output: string): number {
	const b = [...output];
	return [...source].filter((c, i) => isHan(c) && c !== b[i]).length;
}

function report(text: string, segmentation: Segmentation, pieces: readonly Piece[], rows: readonly DoubtRow[]): Report {
	const t = tally(text, segmentation);
	let sent = 0;
	let unrouted = 0;
	let changed = 0;
	for (const p of pieces) {
		const han = [...p.source].filter(isHan).length;
		// Text of the target's own script counts as sent where some of it was changed.
		if (p.converts || p.output !== p.source) sent += han;
		else unrouted += han;
		changed += hanChanged(p.source, p.output);
	}
	return {
		sent,
		changed,
		places: pieces.reduce((n, p) => n + p.places.length, 0),
		rows: rows.length,
		foldedRows: rows.filter(r => r.folded).length,
		kept: t.kept,
		unrouted,
		unknownNames: segmentation.unknownNames,
	};
}

// A choice fits a place when it has a Han character wherever the place has one and the place's other
// characters (formatting marks) unchanged: what is written still lines up with the note.
function fits(place: Place, choice: string): boolean {
	const a = [...place.source];
	const b = [...choice];
	return a.length === b.length && a.every((c, i) => (isHan(c) ? isHan(b[i]) : c === b[i]));
}

// What the user typed for a place in the confirmation window, instead of a choice: as many Han
// characters as the place has, put where the place has them; null when it does not fit.
export function typedChoice(place: Place, typed: string): string | null {
	const han = [...typed.trim()];
	const src = [...place.source];
	if (han.length !== src.filter(isHan).length || !han.every(isHan)) return null;
	let k = 0;
	return src.map(c => (isHan(c) ? han[k++] : c)).join('');
}

// The piece's text with the user's choice for each place (by index into piece.places; a missing
// entry, or one that does not fit, keeps the first choice). A choice is one of the place's or one
// the user typed (typedChoice).
export function chosenText(piece: Piece, choices: ReadonlyMap<number, string> = new Map()): string {
	const out = [...piece.output];
	piece.places.forEach((place, i) => {
		const choice = choices.get(i);
		if (choice === undefined || !(place.choices.includes(choice) || fits(place, choice))) return;
		out.splice(place.start, place.end - place.start, ...[...choice]);
	});
	return out.join('');
}

// What a link to a heading shows without an alias, in reading view: the note and the headings with “ > ” between them,
// and no “#” (Obsidian's own rule, seen in 1.x). An alias we give says the same.
export const aliasOf = (link: string): string => link.split('#').filter(Boolean).join(' > ');

// Where a position of the link is in that alias; both count UTF-16 units.
export function aliasAt(link: string, position: number): number {
	let from = 0;
	let at = 0;
	for (const part of link.split('#')) {
		if (part && at) at += 3;
		if (position <= from + part.length) return at + position - from;
		from += part.length + 1;
		at += part.length;
	}
	return at;
}

// The text to write for a piece: chosenText, and a wikilink target given its alias (decision 23).
export function writtenText(piece: Piece, choices: ReadonlyMap<number, string> = new Map()): string {
	const written = chosenText(piece, choices);
	if (!piece.wikilink || written === piece.source) return written;
	return `${piece.wikilink.target ?? piece.source}${piece.wikilink.inTable ? '\\|' : '|'}${aliasOf(written)}`;
}

/** A replacement in the note. */
export interface Change {
	from: number;
	to: number;
	insert: string;
}

// The replacements that write a piece as text: only the characters that differ, so that the cursor and the
// folded sections of the note stay as they are. A wikilink gets its alias at the end.
export function changesOf(piece: Piece, text: string): Change[] {
	if (text === piece.source) return [];
	if (piece.wikilink?.target !== undefined) return [{ from: piece.from, to: piece.to, insert: text }];
	if (piece.wikilink) return [{ from: piece.to, to: piece.to, insert: text.slice(piece.source.length) }];
	const out: Change[] = [];
	const written = [...text];
	let from = piece.from;
	[...piece.source].forEach((was, i) => {
		const now = written[i];
		const last = out.at(-1);
		if (now !== was) {
			if (last?.to === from) {
				last.to += was.length;
				last.insert += now;
			}
			else out.push({ from, to: from + was.length, insert: now });
		}
		from += was.length;
	});
	return out;
}

// The replacements to make in the note, in order.
export function edits(pieces: readonly Piece[], choices: ReadonlyMap<Piece, ReadonlyMap<number, string>> = new Map()): Change[] {
	return pieces.flatMap(p => changesOf(p, writtenText(p, choices.get(p))));
}
