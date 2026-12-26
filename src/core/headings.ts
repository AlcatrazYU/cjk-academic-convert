// Links to the headings of a note (decision 98). A link finds a heading by its text, so a heading written in other
// characters leaves the links to it without a target. The links among what is converted go with their heading; the
// others are counted, for the user to be told: nothing outside the selection is written (hard rule 4).
//
// Which heading a link finds is Obsidian's rule (resolveSubpath and stripHeading in its API): the parts between # are
// looked for in order, each at a deeper level than the one before, without case and ASCII punctuation.

import { aliasOf } from './convert.ts';
import type { Change, Piece } from './convert.ts';
import { isHan } from './han.ts';
import { classesOf } from './markdown-nodes.ts';
import type { Range, SyntaxNode } from './segment.ts';

interface Heading extends Range {
	level: number;
}

/** What a link points to: the note's path, empty for its own, and the heading from the # on, as they are written. */
interface Target extends Range {
	path: string;
	sub: string;
	// In a Markdown link, where %E5%8F%A4 stands for a character.
	url: boolean;
}

export interface Followed {
	/** The targets to write anew: whole, in the note as it is. */
	links: Change[];
	/** The links of the note whose heading is lost to them. */
	lost: number;
	/** Whether a link from another note, by what stands after its path, loses its heading. */
	loses: (sub: string) => boolean;
}

const plain = (heading: string): string => heading.replace(/[!"#$%&()*+,.:;<=>?@^`{|}~/[\]\\\r\n]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();

// The text a link to a heading is given by Obsidian (stripHeadingForLink).
const forLink = (heading: string): string => heading.replace(/([:#|^\\\r\n]|%%|\[\[|]])/g, ' ').replace(/\s+/g, ' ').trim();

// The headings links find, in order: those of the note itself, not of a quote, a list or a comment.
function headingsOf(text: string, nodes: readonly SyntaxNode[]): Heading[] {
	const comments = nodes.filter(([, , name]) => name.includes('comment') && name.includes('header'));
	const out: Heading[] = [];
	for (const [from, to, name] of nodes) {
		const level = /(?:^|_)HyperMD-header-(\d)/.exec(name)?.[1];
		if (!level || !classesOf(name).includes('HyperMD-header') || comments.some(c => from <= c[0] && c[1] <= to)) continue;
		const line = text.slice(from, to);
		const start = /^\s*(?:#{1,6}(?:\s+|$))?/.exec(line)![0].length;
		const end = Math.max(start, line.replace(/(?:\s+#+)?\s*$/, '').length);
		out.push({ from: from + start, to: from + end, level: Number(level) });
	}
	return out.sort((x, y) => x.from - y.from);
}

function targetsOf(text: string, nodes: readonly SyntaxNode[]): Target[] {
	// The target of a wikilink may be in several nodes, one after the other.
	const found: Array<Range & { url: boolean }> = [];
	for (const [from, to, name] of nodes) {
		const classes = classesOf(name);
		const wiki = classes.includes('hmd-internal-link') && !classes.some(c => c === 'link-alias' || c === 'link-alias-pipe' || c === 'formatting-escape');
		const url = classes.includes('url') && classes.includes('string') && !classes.some(c => c.startsWith('formatting'));
		const last = found.at(-1);
		if (wiki && last && !last.url && last.to === from) last.to = to;
		else if (wiki || url) found.push({ from, to, url });
	}
	const out: Target[] = [];
	for (const { from, to, url } of found) {
		// An address may have a title after it: (#heading "title").
		const whole = url ? text.slice(from, to).replace(/[ \t]+(?:"[^"]*"|'[^']*'|\([^()]*\))[ \t]*$/, '') : text.slice(from, to);
		const target = /^([^#]*)(#[^]*)$/.exec(url ? whole.replace(/^<([^]*)>$/, '$1') : whole);
		if (!target || (url && /^[a-z][a-z\d+.-]*:/i.test(target[1]))) continue;
		const start = from + (url && whole.startsWith('<') ? 1 : 0);
		out.push({ from: start, to: start + target[0].length, path: target[1], sub: target[2], url });
	}
	return out;
}

function decoded(s: string): string {
	try {
		return decodeURIComponent(s);
	}
	catch {
		return s;
	}
}

const partsOf = (sub: string): string[] => sub.split('#').filter(Boolean);

// The headings the parts of a link find, or null.
function resolve(headings: ReadonlyArray<{ level: number; plain: string }>, parts: readonly string[]): number[] | null {
	const found: number[] = [];
	let level = 0;
	for (let i = 0; i < headings.length && found.length < parts.length; i++) {
		const h = headings[i];
		if (h.level <= level || h.plain !== plain(parts[found.length])) continue;
		found.push(i);
		level = h.level;
	}
	return parts.length && found.length === parts.length ? found : null;
}

// One part of a link, with the Han characters of the heading it finds as that is now.
function renamed(part: string, heading: string, url: boolean): string {
	const han = [...heading].filter(isHan);
	const units = url ? part.match(/(?:%[\da-f]{2})+|[^]/giu) ?? [] : [part];
	if ([...(url ? decoded(part) : part)].filter(isHan).length !== han.length) {
		const text = forLink(heading);
		return !url ? text : part.includes('%') ? encodeURIComponent(text) : text.replace(/ /g, '%20');
	}
	let k = 0;
	return units.map(unit => {
		const was = url && unit.length > 1 && unit.startsWith('%') ? decoded(unit) : unit;
		const now = [...was].map(c => (isHan(c) ? han[k++] : c)).join('');
		return now === was ? unit : was === unit ? now : encodeURIComponent(now);
	}).join('');
}

// The text of a stretch after the changes in it.
function after(text: string, { from, to }: Range, changes: readonly Change[]): string {
	let out = '';
	let at = from;
	for (const c of changes) {
		if (c.from < at || c.to > to || c.from >= to && c.from !== c.to) continue;
		out += text.slice(at, c.from) + c.insert;
		at = c.to;
	}
	return out + text.slice(at, to);
}

/** Whether part of a note holds a heading: only then can the links to one lose it. */
export const holdsHeading = (nodes: readonly SyntaxNode[]): boolean => nodes.some(([, , name]) => classesOf(name).includes('HyperMD-header'));

/**
 * What changes to a note do to the links to its headings. `nodes` are of the whole note; `own` tells whether the path
 * of a link is the note's own; `within`, whether a link may be written.
 */
export function followHeadings(text: string, nodes: readonly SyntaxNode[], changes: readonly Change[], own: (path: string) => boolean, within: (link: Range) => boolean): Followed {
	const headings = headingsOf(text, nodes);
	const sorted = [...changes].sort((x, y) => x.from - y.from || x.to - y.to);
	const written = headings.map(h => after(text, h, sorted));
	const was = headings.map(h => ({ level: h.level, plain: plain(text.slice(h.from, h.to)) }));
	const now = headings.map((h, i) => ({ level: h.level, plain: plain(written[i]) }));
	const finds = (found: readonly number[], parts: readonly string[]): boolean => resolve(now, parts)?.at(-1) === found.at(-1);
	const links: Change[] = [];
	let lost = 0;
	if (was.some((h, i) => h.plain !== now[i].plain)) {
		for (const link of targetsOf(text, nodes)) {
			const read = link.url ? decoded : (s: string): string => s;
			const found = resolve(was, partsOf(link.sub).map(read));
			const path = read(link.path).trim();
			if (!found || (path && !own(path))) continue;
			let sub = link.sub;
			if (within(link)) {
				let k = 0;
				sub = link.sub.split('#').map(part => {
					if (!part) return part;
					const i = found[k++];
					return was[i].plain === now[i].plain ? part : renamed(part, written[i], link.url);
				}).join('#');
				if (sub !== link.sub) links.push({ from: link.from, to: link.to, insert: link.path + sub });
			}
			if (!finds(found, partsOf(sub).map(read))) lost++;
		}
	}
	const loses = (sub: string): boolean => {
		const parts = partsOf(sub);
		const found = resolve(was, parts);
		return !!found && !finds(found, parts);
	};
	return { links, lost, loses };
}

/**
 * The pieces of a conversion with the links that go with their heading, and the changes no piece makes: the target of a
 * link with an alias, an embed, a Markdown link. A link without an alias needs none where only its heading changed.
 */
export function withLinks(pieces: readonly Piece[], links: readonly Change[]): { pieces: Piece[]; rest: Change[] } {
	const of = new Map(links.map(l => [l.from, l]));
	const out = pieces.flatMap((piece): Piece[] => {
		const link = piece.wikilink ? of.get(piece.from) : undefined;
		if (!link || link.to !== piece.to) return [piece];
		const target = link.insert;
		const chars = [...piece.output];
		const name = chars.slice(0, chars.indexOf('#'));
		const shown = name.join('') + target.slice(target.indexOf('#'));
		// Not character for character (the heading holds a link that was given an alias): written as it is.
		if (shown === target && target.length !== piece.source.length) return [];
		of.delete(piece.from);
		if (shown === target) return [{ ...piece, output: target, places: [], wikilink: null }];
		return [{ ...piece, output: shown, places: piece.places.filter(p => p.end <= name.length), wikilink: { ...piece.wikilink!, target } }];
	});
	return { pieces: out, rest: [...of.values()] };
}

/** The changes made in the window with those of the links: a link that now says what its alias would needs no alias. */
export function joinLinks(changes: readonly Change[], links: readonly Change[]): Change[] {
	const said = new Map(links.map(l => [l.to, aliasOf(l.insert)]));
	return [...changes.filter(c => c.from !== c.to || c.insert.replace(/^\\?\|/, '') !== said.get(c.from)), ...links].sort((x, y) => x.from - y.from || x.to - y.to);
}

/** The links of a canvas, on its cards and of the notes shown on it by a heading: Obsidian keeps no list of them. */
export function canvasLinks(canvas: string): string[] {
	let nodes: unknown;
	try {
		nodes = (JSON.parse(canvas) as { nodes?: unknown } | null)?.nodes;
	}
	catch {
		return [];
	}
	const links: string[] = [];
	for (const node of Array.isArray(nodes) ? nodes as unknown[] : []) {
		const { file, subpath, text } = (node ?? {}) as Record<string, unknown>;
		if (typeof file === 'string' && typeof subpath === 'string') links.push(file + subpath);
		if (typeof text !== 'string') continue;
		const written = text.replace(/(`+)[^`][\s\S]*?\1/g, '');
		for (const [, link] of written.matchAll(/\[\[([^\]|\\]+)/g)) links.push(link);
		for (const [, angled, link] of written.matchAll(/\]\((?:<([^>\n]+)>|([^()\s]+))/g)) links.push(decoded(angled ?? link));
	}
	return links;
}
