// What settles a character no word of the tables settles, or a word that is written two ways (那只: 那隻, or
// 那 and 只): what stands beside it. Each such character and word has one list of evidence, and the
// strongest that fits the text decides; no list looks at another's, so what is learnt about one changes
// nothing in how any other is written (decision 79). The lists for Simplified text are counted from official
// texts (src/data/evidence, never edited by hand); the few for Traditional text, which only tell that a
// form is certain, are the near rows of our corrections.
//
// Evidence is a pattern: what stands before, an underscore, what stands after, two characters each way at
// most. In it 0 is a figure or a run of them, a Latin letters, : a colon or an opening quotation mark that
// follows, ^ any other mark or the edge of the text; a space between a figure or a letter and a Chinese
// character is passed over, and figures joined to a letter or to more figures (B2, 5.7) are letters. The
// pattern ~ alone is vernacular text, = the rest. With marks on both sides nothing stands beside it, and only
// the first of these can tell.
//
// Where nothing beside it tells, the rest of the sentence may (面还没煮好: 煮). * and one or two
// characters is a clue anywhere in the same sentence, ten characters each way at most, and * alone what a
// form has to begin with; *~ is vernacular text. No clue decides by itself: those that are there are added up for each form.

import { KEPT } from './detect.ts';
import { isHan } from './han.ts';

const FIGURE = /[0-9\uff10-\uff19]/;
const LETTER = /[A-Za-z\uff21-\uff3a\uff41-\uff5a]/;
const KANA = /[\u3041-\u3096\u30a1-\u30fa]/;
const SPACE = /[ \u00a0\u2009\u202f]/;
const JOINT = /[.:\/\uff0e\uff1a]/;
const SPEECH = /[:\uff1a\u201c\u2018\u300c\u300e]/;
const kind = (c: string | undefined): string => (c === undefined ? '^' : isHan(c) || KANA.test(c) ? c : FIGURE.test(c) ? '0' : LETTER.test(c) ? 'a' : SPEECH.test(c) ? ':' : '^');
const mark = (k: string): boolean => k === '^' || k === ':';
const run = (k: string): boolean => k === '0' || k === 'a';

// The two nearest things on one side of the character at i, nearest first.
export function side(src: readonly string[], i: number, step: 1 | -1, reach = 2): string[] {
	const out: string[] = [];
	for (let at = i + step; out.length < reach; at += step) {
		// What is left as it is (code, the markup of a link) does not part what stands around it.
		if (src[at] === KEPT) continue;
		const last = out.at(-1) ?? '';
		let k = kind(src[at]);
		if (SPACE.test(src[at] ?? '')) {
			const next = kind(src[at + step]);
			if (!mark(next) && (run(next) || run(last))) {
				at += step;
				k = next;
			}
		}
		if (run(k) && k === last) continue;
		// Figures joined to a letter or to more figures are a name, not a number: B2, 5.7, 3:49.
		if (step < 0 && run(last) && !SPACE.test(src[at + 1]!)) {
			const joint = JOINT.test(src[at]!) && kind(src[at + 1]) === '0' && kind(src[at - 1]) === '0';
			if (run(k) || joint) {
				out[out.length - 1] = 'a';
				continue;
			}
		}
		out.push(k === ':' && step < 0 ? '^' : k);
		if (mark(k)) break;
	}
	return out;
}

// What stands beside the characters from start to end.
export function patterns(src: readonly string[], start: number, end: number, vernacular: boolean): string[] {
	const before = side(src, start, -1);
	const after = side(src, end - 1, 1);
	const [b1, a1] = [before[0]!, after[0]!];
	const b2 = before[1] === undefined ? null : before[1] + b1;
	const a2 = after[1] === undefined ? null : a1 + after[1];
	if (b1 === '^' && mark(a1)) return vernacular ? ['~'] : [];
	const out = [vernacular ? '~' : '=', `${b1}_`, `_${a1}`, `${b1}_${a1}`];
	if (a1 === ':') out.push('_^', `${b1}_^`);
	if (b2 !== null) out.push(`${b2}_`, `${b2}_${a1}`);
	if (a2 !== null) out.push(`_${a2}`, `${b1}_${a2}`);
	if (b2 !== null && a2 !== null) out.push(`${b2}_${a2}`);
	return out;
}

const FAR = 10;
const STOP = /[\u3002\uff01\uff1f\uff1b!?;\n]/;

// The clues in the rest of the sentence, each once.
export function clues(src: readonly string[], start: number, end: number, vernacular: boolean): Set<string> {
	const out = new Set<string>(vernacular ? ['*~'] : []);
	const walk = (from: number, step: 1 | -1): void => {
		let last = '';
		for (let k = 0, at = from; k < FAR; k++, at += step) {
			const c = src[at];
			if (c === undefined || STOP.test(c)) return;
			const han = isHan(c);
			if (han) {
				out.add(`*${c}`);
				if (last) out.add(step < 0 ? `*${c}${last}` : `*${last}${c}`);
			}
			last = han ? c : '';
		}
	};
	walk(start - 1, -1);
	walk(end, 1);
	return out;
}

// A verdict: the form, or null where whatever the tables write is certain. Evidence that fits both ways is
// kept as OPEN: it is stronger than what is weaker, and settles nothing. Where the evidence is right too
// seldom to be silent about it, sure is false: the form is written, and what the tables ask about is asked.
export interface Verdict {
	form: string | null;
	weight: number;
	sure: boolean;
}
const OPEN = '?';
// After a form: likely, not certain.
const LIKELY = '?';
// Evidence that only tells that what the tables write is certain: nothing to ask about.
const CERTAIN = '=';

const WEIGHTS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZbcdefghijklmnopqrstuvwxyz';
export const weightMark = (weight: number): string => WEIGHTS[Math.max(0, Math.min(WEIGHTS.length - 1, Math.round(weight)))]!;

export class Evidence {
	// Per character or word: its lines as they are in the file, until it is met.
	private readonly lines = new Map<string, Array<readonly [form: string, patterns: string]>>();
	private readonly lists = new Map<string, Map<string, Verdict>>();
	// Per character or word: each form with its clues.
	private readonly far = new Map<string, Array<readonly [form: string, clues: ReadonlyMap<string, number>]>>();

	// Lines of a character, a form and patterns, each with its weight as its last letter.
	constructor(text: string) {
		for (const line of text.split('\n')) {
			if (!line || line.startsWith('#')) continue;
			const [c, form, list] = line.split('\t');
			if (!c || !form || !list) throw new Error(`evidence: ${line}`);
			this.lines.set(c, [...(this.lines.get(c) ?? []), [form, list]]);
		}
	}

	// That what the tables write is certain beside these characters; `form` where vernacular text writes that.
	settle(c: string, { before, after, vernacular, today }: Beside): void {
		const list = this.list(c) ?? new Map<string, Verdict>();
		for (const b of before) list.set(`${b}_`, { form: null, weight: 0, sure: true });
		for (const a of after) list.set(`_${a}`, { form: null, weight: 0, sure: true });
		if (vernacular) list.set('~', { form: today, weight: 0, sure: true });
		this.lists.set(c, list);
	}

	private list(c: string): Map<string, Verdict> | null {
		const made = this.lists.get(c);
		if (made) return made;
		const lines = this.lines.get(c);
		if (!lines) return null;
		const list = new Map<string, Verdict>();
		for (const [written, text] of lines) {
			const sure = written === OPEN || !written.endsWith(LIKELY);
			const form = written === CERTAIN ? null : sure ? written : written.slice(0, -1);
			if (text.startsWith('*')) {
				this.far.set(c, [...(this.far.get(c) ?? []), [written, new Map(text.split(' ').map(p => [p.slice(0, -1), WEIGHTS.indexOf(p.at(-1)!)]))]]);
				continue;
			}
			for (const p of text.split(' ')) list.set(p.slice(0, -1), { form, weight: WEIGHTS.indexOf(p.at(-1)!), sure });
		}
		this.lists.set(c, list);
		return list;
	}

	// What stands from start to end, by the strongest evidence; null where none fits.
	at(src: readonly string[], start: number, end: number, vernacular: boolean): Verdict | null {
		const list = this.list(src.slice(start, end).join(''));
		if (!list) return null;
		let best: Verdict | null = null;
		for (const p of patterns(src, start, end, vernacular)) {
			const v = list.get(p);
			if (v && (!best || v.weight > best.weight)) best = v;
		}
		return best && best.form !== OPEN ? best : this.fromAfar(src, start, end, vernacular);
	}

	// What the rest of the sentence tells: likely, never certain.
	private fromAfar(src: readonly string[], start: number, end: number, vernacular: boolean): Verdict | null {
		const forms = this.far.get(src.slice(start, end).join(''));
		if (!forms) return null;
		const found = ['*', ...clues(src, start, end, vernacular)];
		let best: Verdict | null = null;
		for (const [form, weights] of forms) {
			let weight = 0;
			for (const p of found) weight += weights.get(p) ?? 0;
			if (!best || weight > best.weight) best = { form, weight, sure: false };
		}
		return best;
	}
}

// A near row of our corrections: characters before, an underscore, characters after; a third part,
// 'vernacular', makes it certain in any stretch of vernacular Chinese, 'vernacular=' and a form writes that
// form there (藉 is 借 today, 藉 in older texts). A word's row is _* alone: it is never asked about.
export interface Beside {
	before: ReadonlySet<string>;
	after: ReadonlySet<string>;
	vernacular: boolean;
	today: string | null;
}

export function parseBeside(source: string, rule: string): Beside {
	const m = /^([^_]*)_([^_]*)(_vernacular(?:=(.))?)?$/u.exec(rule);
	if (!m) throw new Error(`near ${source}: ${rule}`);
	return { before: new Set(m[1]!), after: new Set(m[2]!), vernacular: m[3] !== undefined, today: m[4] ?? null };
}
