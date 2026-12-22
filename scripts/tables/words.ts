// What a word or a character on its own is written as, by the layers of its route: the cells of the
// tables. A later layer reads what the one before wrote.

import type { Layer, Route } from './layers.ts';

// A place offering more than one form, in characters of the word.
export interface CellPlace {
	start: number;
	end: number;
	forms: string[];
	asked: boolean;
	gloss: string;
}

export interface Cell {
	out: string;
	places: CellPlace[];
}

const unique = <T>(xs: readonly T[]): T[] => [...new Set(xs)];

interface Taken {
	start: number;
	end: number;
	key: string;
	forms: readonly string[] | null;
}

// The longest words of a layer, from the left.
function take(layer: Layer, chars: readonly string[]): Taken[] {
	const out: Taken[] = [];
	for (let i = 0; i < chars.length; ) {
		let hit: Taken = { start: i, end: i + 1, key: chars[i]!, forms: null };
		for (let end = chars.length; end > i; end--) {
			const key = chars.slice(i, end).join('');
			const forms = layer.forms.get(key);
			if (forms) {
				hit = { start: i, end, key, forms };
				break;
			}
		}
		out.push(hit);
		i = hit.end;
	}
	return out;
}

export const write = (layers: readonly Layer[], text: string): string => layers.reduce((t, layer) => take(layer, [...t]).map(x => x.forms?.[0] ?? x.key).join(''), text);

// A gloss names its forms as its own layer writes them; the later layers write them their way (裏 is 裡
// for Taiwan).
export const glossIn = (gloss: string, finish: (form: string) => string): string =>
	gloss.split('；').map(part => {
		const at = part.indexOf('：');
		return at > 0 ? finish(part.slice(0, at)) + part.slice(at) : part;
	}).join('；');

// With `after`, the word is Japanese and what it is written as is read again by the Traditional table:
// the forms offered are what they become there, the word itself stays as this route writes it.
export function cellOf({ layers, pinned }: Route, word: string, after: readonly Layer[] = []): Cell {
	const src = [...word];
	const pin = (start: number, text: string): string => [...text].map((c, i) => (pinned.has(src[start + i]!) ? src[start + i]! : c)).join('');
	let now: string[] = src;
	// The spans one word of a layer so far wrote: a form offered inside one stands for all of it.
	let spans: Array<[number, number]> = src.map((_, i) => [i, i + 1]);
	const offered: Array<{ start: number; end: number; forms: string[]; asked: boolean; gloss: string }> = [];
	layers.forEach((layer, n) => {
		const next: string[] = [];
		const nextSpans: Array<[number, number]> = [];
		for (const t of take(layer, now)) {
			const over = spans.filter(([a, b]) => a < t.end && t.start < b);
			const span: [number, number] = [over[0]![0], over.at(-1)![1]];
			const rule = layer.listing.get(t.key);
			if (t.forms && t.forms.length > 1 && (!rule || rule.listed)) {
				const forms = rule?.fold && !t.forms.includes(rule.fold) ? [...t.forms, rule.fold] : t.forms;
				const finish = (f: string): string => write([...layers.slice(n + 1), ...after], f);
				const whole = (f: string): string => now.slice(span[0], t.start).join('') + f + now.slice(t.end, span[1]).join('');
				offered.push({ start: span[0], end: span[1], forms: forms.map(f => pin(span[0], finish(whole(f)))), asked: !!rule && !rule.fold, gloss: rule ? glossIn(rule.gloss, finish) : '' });
			}
			next.push(...(t.forms?.[0] ?? t.key));
			if (nextSpans.at(-1)?.[0] !== span[0]) nextSpans.push(span);
		}
		now = next;
		spans = nextSpans;
	});
	if (now.length !== src.length) throw new Error(`${word}: ${src.length} characters in, ${now.length} out`);
	const out = pin(0, now.join(''));
	const places: CellPlace[] = [];
	for (const o of offered) {
		const forms = unique([write(after, [...out].slice(o.start, o.end).join('')), ...o.forms]).filter(f => [...f].length === o.end - o.start);
		if (forms.length < 2) continue;
		const same = places.find(p => p.start === o.start && p.end === o.end);
		if (!same) places.push({ ...o, forms });
		else {
			same.forms = unique([...same.forms, ...forms]);
			same.asked ||= o.asked;
			same.gloss ||= o.gloss;
		}
	}
	return { out, places: places.sort((a, b) => a.start - b.start || b.end - a.end) };
}

// The words a later layer has that characters the first layer writes one by one can form, as the text
// has them. A later layer's word never crosses the words of the first (牛驥|同一|皁).
export function lateWords({ layers }: Route): string[] {
	const [first, ...later] = layers as [Layer, ...Layer[]];
	const from = new Map<string, string[]>();
	for (const [k, forms] of first.forms) if ([...k].length === 1) from.set(forms[0]!, [...(from.get(forms[0]!) ?? []), k]);
	const sources = (c: string): string[] => [...(from.get(c) ?? []), ...(first.forms.has(c) ? [] : [c])];
	return later.flatMap(l => [...l.forms.keys()]).filter(k => [...k].length > 1).flatMap(k => [...k].reduce((made, c) => made.flatMap(w => sources(c).map(x => w + x)), [''])).filter(w => !first.forms.has(w) && take(first, [...w]).every(t => t.end - t.start === 1));
}
