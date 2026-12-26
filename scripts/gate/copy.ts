// A copy of the repository as the gate looks at it: the release, or the one about to be accepted. What the plugin
// would write, list in its window and say beside each form is read here from the copy's own programs and data. A
// sheet of changes can be laid over the data, in memory only: that is how the gate is tried on changes known to be bad.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Piece, Target } from '../../src/core/convert.ts';
import type { Script } from '../../src/core/detect.ts';

export const TARGETS: readonly Target[] = ['s', 'gov', 'tw', 'hk', 'mo', 'jp', 'old', 'kr'];
export const WORDS: Record<Script, string> = { s: 'src/data/tables/simplified.tsv', t: 'src/data/tables/traditional.tsv', j: 'src/data/tables/japanese.tsv' };
const SETTLED = 'src/data/settled.tsv';
// The targets whose text is looked over by the list of another (src/core/forms.ts).
const BY: Partial<Record<Target, Target>> = { mo: 'tw', old: 'jp', kr: 'tw' };

/** Lines added to data files, and lines put in the place of others. `edit` is for programs: pieces of a file put in the place of others. */
export interface Sheet {
	edit?: Record<string, Array<[was: string, now: string]>>;
	append?: Record<string, string[]>;
	replace?: Record<string, Array<[was: string, now: string]>>;
}

/** A place of the window, by code points of the text converted. */
export interface Seen {
	start: number;
	end: number;
	// The form it has first.
	forms: string[];
	// The script it was converted from.
	from: Script;
	undecided: boolean;
	kind: string;
	rate: number;
	// Another word stands across its edge: its characters are told apart, not the words.
	crossed: boolean;
}

export interface Looked {
	// What is written, how the text was divided by script, and what the converter asks about.
	out: string;
	scripts: string;
	asked: string;
	// The window after the conversion; and that for the text it wrote, selected and looked over as it is.
	after: Seen[];
	alone: Seen[];
}

function laid(root: string, sheet: Sheet): (path: string) => string {
	const files = new Map<string, string>();
	const read = (path: string): string => files.get(path) ?? readFileSync(join(root, path), 'utf8');
	// A sheet that changes nothing would seem to do no harm.
	for (const path of Object.keys({ ...sheet.append, ...sheet.replace })) if (!existsSync(join(root, path))) throw new Error(`no ${path} in ${root}: the sheet cannot be laid over it`);
	for (const [path, rows] of Object.entries(sheet.replace ?? {})) {
		const lines = read(path).split('\n');
		for (const [was, now] of rows) {
			const at = lines.indexOf(was);
			if (at < 0) throw new Error(`${path} has no line: ${was}`);
			lines[at] = now;
		}
		files.set(path, lines.join('\n'));
	}
	for (const [path, rows] of Object.entries(sheet.append ?? {})) files.set(path, `${read(path).replace(/\n*$/, '\n')}${rows.join('\n')}\n`);
	return read;
}

export async function open(root: string, sheet: Sheet = {}) {
	const from = <T>(path: string): Promise<T> => import(pathToFileURL(join(root, path)).href) as Promise<T>;
	const { make } = await from<typeof import('../tables/make.ts')>('scripts/tables/make.ts');
	const { Tables } = await from<typeof import('../../src/core/tables.ts')>('src/core/tables.ts');
	const { Converter } = await from<typeof import('../../src/core/convert.ts')>('src/core/convert.ts');
	const { segment } = await from<typeof import('../../src/core/segment.ts')>('src/core/segment.ts');
	const { parseCell } = await from<typeof import('../../src/core/table.ts')>('src/core/table.ts');
	const logic = await from<typeof import('../../src/plugin/logic.ts')>('src/plugin/logic.ts');
	const { uiStrings } = await from<typeof import('../../src/plugin/i18n.ts')>('src/plugin/i18n.ts');

	const read = laid(root, sheet);
	const made = make(read);
	const converter = new Converter(new Tables(path => made.get(path) ?? read(path)));
	const ui = uiStrings('zh');
	const settled = existsSync(join(root, SETTLED)) ? read(SETTLED).split('\n').filter(l => l && !l.startsWith('#')).slice(1).map(l => l.split('\t')) : [];
	// The words the texts never have otherwise, by the form written: how Simplified text has them.
	const right = new Map(TARGETS.map(target => {
		const words = new Map<string, Set<string>>();
		const path = `src/data/review/${BY[target] ?? target}.tsv`;
		for (const [kind, source, form] of existsSync(join(root, path)) ? read(path).split('\n').map(l => l.split('\t')) : []) if (kind === 'r') words.set(form, (words.get(form) ?? new Set()).add(source));
		return [target, words];
	}));
	const whole = (text: string) => segment(text, [], [{ from: 0, to: text.length }]);

	const seen = (pieces: readonly Piece[], out: string, scriptAt: (position: number) => Script): Seen[] => {
		// Code points before each position.
		const before = new Map<number, number>();
		let n = 0;
		let at = 0;
		for (const c of out) {
			before.set(at, n++);
			at += c.length;
		}
		return pieces.flatMap(piece => piece.places.map((p): Seen => {
			const start = before.get(piece.from)! + p.start;
			const { undecided = false, rate = 0, crossed = false } = p as Partial<import('../../src/plugin/logic.ts').Listed>;
			return { start, end: start + p.end - p.start, forms: p.choices, from: scriptAt(start), undecided, kind: p.kind, rate, crossed };
		})).sort((a, b) => a.start - b.start || a.end - b.end);
	};

	return {
		made,
		/** A word read as a script. */
		word: (target: Target, script: Script, text: string): string => converter.convertText(target, text, 0, script, script).map(p => p.output + (p.places.some(q => !q.folded) ? '?' : '')).join(''),
		/** A text as the plugin converts it, and what its window lists. */
		text(target: Target, text: string): Looked {
			const { pieces } = converter.convert(target, text, whole(text));
			let out = '';
			let at = 0;
			const starts = new Map<number, number>();
			for (const p of pieces) {
				out += text.slice(at, p.from);
				starts.set(p.from, out.length);
				out += p.output;
				at = p.to;
			}
			out += text.slice(at);
			const written = { pieces, moved: (position: number): number => starts.get(position)!, ranges: [{ from: 0, to: out.length }] };
			const spans = pieces.map(p => ({ start: [...text.slice(0, p.from)].length, size: [...p.source].length, script: p.script }));
			const scriptAt = (n: number): Script => spans.find(s => s.start <= n && n < s.start + s.size)!.script;
			const looked = converter.review(target, out, segment(out, [], logic.fromSimplified(written)));
			return {
				out,
				scripts: spans.map(s => `${s.start}${s.script}`).join(' '),
				asked: pieces.flatMap((p, k) => p.places.filter(q => !q.folded).map(q => `${spans[k].start + q.start}:${q.choices.join('/')}`)).join(' '),
				after: seen(logic.toLookOver(looked, written, 'settled' in converter ? converter.settled(target) : () => false), out, scriptAt),
				alone: seen(converter.review(target, out, whole(out)), out, scriptAt),
			};
		},
		/** Whether a place of the release's window is one that need not be listed, by the data alone: not by the program that is looked at. `text` is what was converted, or null where text is looked over as it is. */
		dropped(target: Target, text: readonly string[] | null, out: readonly string[], p: Seen): boolean {
			if (p.undecided) return false;
			// A word the texts never have otherwise. In the forms of a target without a list, the word is that of the other.
			if (!text || p.from === 's') {
				const by = BY[target];
				const script = by === 'jp' ? 'j' : 't';
				const sources = right.get(target)!.get(by ? converter.convertText(by, p.forms[0], 0, script, script).map(q => q.output).join('') : p.forms[0]);
				// The text may have it in other forms than Simplified text does: 乾脆, 茶馀.
				const plain = [text?.slice(p.start, p.end).join('') ?? '', converter.convertText('s', p.forms[0], 0, 't', 't').map(q => q.output).join('')];
				if (sources && (!text || plain.some(s => sources.has(s)))) return true;
				if (!text) return false;
			}
			if (p.from === 's') return false;
			return settled.some(([targets, source, written]) => {
				if (!targets.split(',').includes(target)) return false;
				const size = [...source].length;
				for (let from = Math.max(0, p.end - size); from <= p.start; from++) if (text!.slice(from, from + size).join('') === source && out.slice(from, from + size).join('') === written) return true;
				return false;
			});
		},
		/** What the window says beside each form. */
		labels(target: Target, forms: readonly string[], crossed = false): string[] {
			const meanings = converter.meaningsOf(target, forms, crossed);
			return forms.map(form => logic.labelOf(ui.meaning, form, meanings.get(form) ?? []));
		},
		/** The forms of every place the tables have, by target. */
		*places(): Generator<[Target, string[]]> {
			for (const path of Object.values(WORDS)) {
				const [head, ...rows] = made.get(path)!.split('\n').filter(l => l && !l.startsWith('#')).map(l => l.split('\t'));
				for (const [word, ...cells] of rows) for (const [k, cell] of cells.entries()) {
					const target = head[k + 1] as Target;
					if (!cell || cell === '-' || !TARGETS.includes(target)) continue;
					const row = parseCell(word, cell);
					for (const p of row.places) yield [target, [...new Set([row.out.slice(p.start, p.end).join(''), ...p.forms])]];
				}
			}
		},
	};
}
export type Copy = Awaited<ReturnType<typeof open>>;
