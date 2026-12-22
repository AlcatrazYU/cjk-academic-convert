// Converting the selected text of a note: script detection, the scheme for each stretch, the places
// to confirm, and the report of what was and was not converted (方案第二稿 §3, steps 2 to 5).
// Nothing here writes: the result says what to replace, and the editor layer writes it in one
// transaction after the user has confirmed.

import { isHan } from './han.ts';
import { convertRun, groupPlaces, InvariantError } from './doubt.ts';
import type { DoubtRow, Place } from './doubt.ts';
import { detectScripts, KEPT, overallScript, scriptSets } from './detect.ts';
import type { DetectUnit, Script, ScriptSets } from './detect.ts';
import { tally } from './segment.ts';
import type { Segment, Segmentation, Tally } from './segment.ts';
import type { Correction } from './corrections.ts';
import { SCHEMES, SchemeLibrary } from './schemes.ts';
import { Stretch } from './stretch.ts';
import type { Basis, Conflict, Hold } from './stretch.ts';
import type { Project, SchemeId } from './schemes.ts';

// What the user converts to: Simplified, Traditional by a standard, or Japanese shinjitai.
export type Target = 's' | 'gov' | 'tw' | 'hk' | 'jp';

// The scheme for each source script; null where the text is already in the target script.
// Traditional to OpenCC general Traditional is settled in the Taiwan and Hong Kong phase
// (decision 37); until then such text is left as it is and counted as not converted.
const ROUTES: Record<Target, Record<Script, SchemeId | null>> = {
	s: { s: null, t: 't2s', j: 'jp2s' },
	gov: { s: 's2gov', t: 't2gov', j: 'jp2gov' },
	tw: { s: 's2tw', t: 't2tw', j: 'jp2tw' },
	hk: { s: 's2hk', t: 't2hk', j: 'jp2hk' },
	jp: { s: 's2jp', t: 't2jp', j: null },
};

// Where nothing in the text tells the script, assume the one the user is converting from.
const FALLBACK: Record<Target, Script> = { s: 't', gov: 's', tw: 's', hk: 's', jp: 's' };

export const routeOf = (target: Target, script: Script): SchemeId | null => ROUTES[target][script];

const SCRIPTS: readonly Script[] = ['s', 't', 'j'];
// The general standard writes what these targets agree on where Annex 1 gives only variants (decision 45).
const GENERAL_FROM: readonly Target[] = ['tw', 'hk'];
const unique = <T>(xs: readonly T[]): T[] => [...new Set(xs)];

// The first of words that chars spell over code point i, with its span.
const wordOver = (chars: readonly string[], i: number, words: readonly (readonly string[])[]): { word: readonly string[]; start: number; end: number } | null => {
	for (const word of words) {
		for (let start = Math.max(0, i - word.length + 1); start <= i; start++) {
			if (word.every((c, j) => chars[start + j] === c)) return { word, start, end: start + word.length };
		}
	}
	return null;
};

// Decision 44: what shows that a character is a surname. A title after it (both scripts), or 姓 before
// it; and before the character, the start of the text, a non-Han character or one of these, so that
// 这种老师, 对于老师, 之后老师 are not read as surnames. 主席, 委员 and 书记 often follow 党 (党主席),
// so they are left out.
const SURNAME_TITLES = (
	'先生 女士 小姐 太太 夫人 老师 老師 教授 博士 同学 同學 师傅 師傅 师父 師父 医生 醫生 医师 醫師 大夫 律师 律師 ' +
	'经理 經理 总经理 總經理 老板 老闆 董事长 董事長 总裁 總裁 主任 局长 局長 部长 部長 处长 處長 科长 科長 厅长 廳長 ' +
	'院长 院長 校长 校長 所长 所長 社长 社長 会长 會長 市长 市長 县长 縣長 省长 省長 镇长 鎮長 村长 村長 队长 隊長 ' +
	'班长 班長 将军 將軍 教练 教練 编辑 編輯 记者 記者 导演 導演 护士 護士 工程师 工程師 秘书 秘書 祕書 助理 同志 ' +
	'阿姨 叔叔 伯伯 爷爷 爺爺 奶奶 大哥 大姐 大爷 大爺 大妈 大媽 大叔 大娘 氏 某 姓'
).split(' ');
const SURNAME_BEFORE = new Set('的和与與跟及请請问問叫找是给給让讓被把');

// Kept text between (a link's brackets and address, decision 51) is passed over, as a reader passes
// over it: 姓[涂](…)的人 reads 姓涂的人.
export function surnameContext(src: readonly string[], i: number): boolean {
	const back = (k: number): number => {
		while (src[k] === KEPT) k--;
		return k;
	};
	const b = back(i - 1);
	const before = src[b];
	if (before === '姓') return src[back(b - 1)] !== '百';
	if (before !== undefined && isHan(before) && !SURNAME_BEFORE.has(before)) return false;
	const after = src.slice(i + 1, i + 8).filter(c => c !== KEPT).slice(0, 3).join('');
	return SURNAME_TITLES.some(t => after.startsWith(t) && !(t === '姓' && /^姓[名氏]/.test(after)));
}

// The dictionaries whose output is written in each target, and our correction schemes for it: a
// character they write is never foreign to that target (the general standard writes 冲, Japanese 芦).
const TARGET_FORMS: Record<Target, { files: Array<[Project, string, 'keys' | 'values']>; corrections: string[] }> = {
	s: { files: [['terrytian', 'TSCharacters', 'values'], ['terrytian', 'TSPhrases', 'values']], corrections: ['t2s'] },
	gov: {
		files: [['terrytian', 'STCharacters', 'values'], ['terrytian', 'STPhrases', 'values'], ['terrytian', 'TGCharacters', 'values'], ['terrytian', 'TGPhrases', 'values']],
		corrections: ['s2gov', 't2gov'],
	},
	tw: { files: [['opencc', 'STCharacters', 'values'], ['opencc', 'STPhrases', 'values'], ['opencc', 'TWVariants', 'values']], corrections: ['s2tw', 't2tw'] },
	hk: { files: [['opencc', 'STCharacters', 'values'], ['opencc', 'STPhrases', 'values'], ['opencc', 'HKVariants', 'values']], corrections: ['s2hk', 't2hk'] },
	jp: { files: [['opencc', 'JPShinjitaiCharacters', 'keys'], ['opencc', 'JPShinjitaiPhrases', 'keys']], corrections: ['s2jp', 't2jp'] },
};

// Each Chinese target's own standard rewrites some Traditional forms: Simplified writes 它 for 牠,
// the general standard 丢 for 丟, Taiwan 裡 for 裏, and both regions 綠 for 緑. Whatever the route
// from Traditional changes there is foreign to the target too, though another dictionary may write it.
// (Japanese text may keep any old form.)
const STANDARD_STAGE: Partial<Record<Target, { scheme: SchemeId; files: Array<[Project, string]> }>> = {
	s: { scheme: 't2s', files: [['terrytian', 'TSCharacters']] },
	gov: { scheme: 't2gov', files: [['terrytian', 'TGCharacters']] },
	tw: { scheme: 't2tw', files: [['opencc', 'TWVariants']] },
	hk: { scheme: 't2hk', files: [['opencc', 'HKVariants']] },
};

// The rules after the route, in order, and the scripts of the stretches each reads (decision 46).
// 'unify' is decision 42 (with the Japanese route's own choices, 42 (5)) and decision 43.
type Rule = 'general' | 'surname' | 'foreign' | 'common' | 'oldform' | 'jp-common';
const RULES: ReadonlyArray<{ rule: 'general' | 'surname' | 'jp-common' | 'unify' | 'oldform'; scripts: readonly Script[]; route: boolean }> = [
	{ rule: 'general', scripts: ['s', 't', 'j'], route: true },
	{ rule: 'surname', scripts: ['s'], route: false },
	{ rule: 'jp-common', scripts: ['s'], route: true },
	{ rule: 'unify', scripts: ['s', 't', 'j'], route: false },
	{ rule: 'oldform', scripts: ['s', 't', 'j'], route: false },
];

// Decision 48: the rows of old forms in Japanese text, by target.
const OLD_FORMS: Partial<Record<Target, string>> = { jp: 'jp2jp' };

// What holds each rule back (decision 46): it writes no character one of these holds for. Measured
// on the copy of the notes, 2026-12-21: the regions' variant held decision 42 back 6,413 times (毀),
// Japanese characters held decisions 42 and 43 back about 1,000 times, words 230.
const HELD_BY: Record<Rule, readonly Hold[]> = {
	general: ['regions-write'],
	surname: ['word'],
	foreign: ['pinned', 'regional-variant'],
	common: ['pinned', 'listed', 'japanese-keep', 'word-list', 'surname-context'],
	oldform: ['listed'],
	'jp-common': ['word-row'],
};

export interface Piece {
	// UTF-16 span of the note.
	from: number;
	to: number;
	source: string;
	// The text written with every place at its first choice.
	output: string;
	script: Script;
	scheme: SchemeId | null;
	// Places within this piece, in code points of source and output.
	places: Place[];
	// Per code point of the output, the evidence that wrote it, and where rules met (decision 46).
	basis: Basis[];
	conflicts: Conflict[];
	// A wikilink target without an alias: written as `target|output` (decision 23).
	wikilink: { inTable: boolean } | null;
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
	// Han characters in text already in the target script, or with no scheme yet.
	unrouted: number;
	unknownNames: string[];
}

export interface Conversion {
	pieces: Piece[];
	rows: DoubtRow[];
	report: Report;
}

export class Converter {
	readonly library: SchemeLibrary;
	readonly unit: DetectUnit;
	private sets: ScriptSets | null = null;
	private evidence: ScriptSets | null = null;
	private readonly foreign = new Map<Target, Set<string>>();
	private readonly common = new Map<Target, Map<string, string>>();
	private keeps: Set<string> | null = null;
	private readonly traditionalWords = new Map<Target, Map<string, string[]>>();
	private readonly surnameForms = new Map<Target, Map<string, { forms: string[]; gloss: string }>>();
	private readonly generalForms = new Map<Target, Map<string, string[]>>();
	private readonly generalWordList = new Map<Target, Array<{ word: string[]; forms: string[][] }>>();
	private readonly generalOnlyWords = new Map<Target, Map<string, string[][]>>();
	private ownForm: Set<string> | null = null;
	private readonly variantKept = new Map<string, boolean>();
	private readonly oldFormRow = new Map<Target, Map<string, { forms: string[]; doubt: boolean; gloss: string; basis: Basis }>>();
	private readonly keptPairs = new Map<SchemeId, Set<string>>();
	private readonly wordRows = new Map<SchemeId, Map<string, string[][]>>();
	private readonly covers = new WeakMap<Stretch, Set<number>>();
	private readonly aloneCache = new Map<string, Place | null>();

	constructor(library: SchemeLibrary, unit: DetectUnit = 'clause') {
		this.library = library;
		this.unit = unit;
	}

	private scriptSets(): ScriptSets {
		this.sets ??= scriptSets(
			this.library.entries('opencc', 'STCharacters'),
			this.library.entries('opencc', 'TSCharacters'),
			this.library.entries('opencc', 'JPShinjitaiCharacters'),
			['STPhrases', 'TSPhrases', 'TWPhrases', 'HKPhrases', 'TWVariants', 'HKVariants'].map(name => this.library.entries('opencc', name)),
		);
		return this.sets;
	}

	// Decision 55: the sets that decide a stretch's script. The general standard's own forms that
	// Simplified writes otherwise (麽: 么, 藴: 蕴) are no evidence of Simplified; for every other use
	// (the target's foreign forms, the target's own script) they stay in the Simplified set. Nor are
	// the forms the Taiwan or Hong Kong standard writes as Simplified does (群 for 羣, 床, 峰): 山峰下的
	// 羊群跑著 was read as Simplified. 么 and 秘 stay evidence: 么 is Simplified for 麼, and Taiwan's own
	// standard writes 祕.
	private evidenceSets(): ScriptSets {
		if (!this.evidence) {
			const sets = this.scriptSets();
			const own = new Set(this.library.entries('terrytian', 'TGCharacters').flatMap(([, v]) => v.flatMap(w => [...w])));
			const t2s = this.library.get('t2s');
			const twoWay = new Set([...sets.simplified].filter(c => own.has(c) && convertRun(t2s, c).output !== c));
			const regional = new Set(['TWVariants', 'HKVariants'].flatMap(name => this.library.entries('opencc', name).flatMap(([, v]) => v)).filter(c => c !== '么' && c !== '秘'));
			this.evidence = { ...sets, japaneseCommon: this.library.jpCommon(), simplified: new Set([...sets.simplified].filter(c => !twoWay.has(c) && !regional.has(c))) };
		}
		return this.evidence;
	}

	// The script of text no character decides: the target's usual source; but 著 after a verb (坐著,
	// 睡不著) is Traditional, as Simplified writes 着 there.
	private fallbackFor(target: Target, text: string): Script {
		if (FALLBACK[target] === 't' || !text.includes('著')) return FALLBACK[target];
		const { near, zhe } = this.library.get('t2s');
		if ([...zhe].some(w => text.includes(w))) return 't';
		const verbs = near.get('著')?.before;
		const chars = [...text];
		return chars.some((c, i) => c === '著' && i > 0 && (verbs?.has(chars[i - 1]!) || '不得'.includes(chars[i - 1]!))) ? 't' : FALLBACK[target];
	}

	// Convert one stretch of plain text: pieces by script. `fallback` is the script assumed where
	// nothing in the stretch decides it.
	convertText(target: Target, text: string, offset = 0, fallback: Script = this.fallbackFor(target, text)): Piece[] {
		const pieces: Piece[] = [];
		for (const span of detectScripts(this.evidenceSets(), text, fallback, this.unit)) {
			const source = text.slice(span.from, span.to);
			const scheme = routeOf(target, span.script);
			const base = { from: offset + span.from, to: offset + span.to, source, script: span.script, scheme, wikilink: null };
			if (![...source].some(isHan)) {
				pieces.push({ ...base, output: source, places: [], basis: [...source].map(() => 'source'), conflicts: [] });
				continue;
			}
			const converted = scheme ? convertRun(this.library.get(scheme), source) : { output: source, places: [] };
			const st = new Stretch(source, span.script, converted, scheme ? 'route' : 'source');
			for (const { rule, scripts, route } of RULES) {
				if (!scripts.includes(span.script) || (route && !scheme)) continue;
				if (rule === 'general') this.general(target, st);
				else if (rule === 'surname') this.surnames(target, st);
				else if (rule === 'jp-common') this.japaneseCommon(target, st);
				else if (rule === 'unify') this.unify(target, st);
				else this.oldForms(target, st);
			}
			const output = st.output;
			checkInvariant(source, output);
			pieces.push({ ...base, output, places: st.places, basis: st.basis, conflicts: st.conflicts });
		}
		return pieces;
	}

	// Decision 45: per Simplified character Annex 1 gives only variants for, the forms the general
	// standard may write (the regions' forms first, the standard character last).
	private generalRows(target: Target): Map<string, string[]> {
		let map = this.generalForms.get(target);
		if (!map) {
			map = new Map();
			const id = routeOf(target, 's');
			if (id) for (const r of this.library.correctionsFor(id)) if (r.action === 'general' && r.layer === 'char') map.set(r.source, r.result);
			this.generalForms.set(target, map);
		}
		return map;
	}

	// Decision 58 (3): the only words the general standard writes a variant in (彿: 彷彿 髣髴).
	private generalOnly(target: Target): Map<string, string[][]> {
		let map = this.generalOnlyWords.get(target);
		if (!map) {
			map = new Map();
			const id = routeOf(target, 's');
			if (id) for (const r of this.library.correctionsFor(id)) if (r.action === 'only' && r.layer === 'char') map.set(r.source, r.result.map(w => [...w]));
			this.generalOnlyWords.set(target, map);
		}
		return map;
	}

	// Decision 45: words the dictionary decides (并处 併處), longest first; two forms where the meaning
	// decides (凄凉: 淒涼 悽涼).
	private generalWords(target: Target): Array<{ word: string[]; forms: string[][] }> {
		let list = this.generalWordList.get(target);
		if (!list) {
			const id = routeOf(target, 's');
			list = (id ? this.library.correctionsFor(id) : []).filter(r => r.action === 'general' && r.layer === 'word').map(r => ({ word: [...r.source], forms: r.result.map(w => [...w]) }));
			list.sort((a, b) => b.word.length - a.word.length);
			this.generalWordList.set(target, list);
		}
		return list;
	}

	// Decision 45: where the general standard's route leaves such a character, it is written the way
	// Taiwan and Hong Kong both write it here (決定, 關於, 合併, 并州); where they differ, the standard
	// character stays if one of them writes it (峰 峯), else the form the character usually takes
	// (捲煙 for 卷烟, 捲菸 and 捲煙). The regions' choices come along.
	private general(target: Target, st: Stretch): void {
		const rows = this.generalRows(target);
		const { src, out, script, source } = st;
		const at = (i: number): string => (script === 's' ? src[i]! : out[i]!);
		if (!rows.size || !out.some((_, i) => rows.has(at(i)))) return;
		const regions = GENERAL_FROM.map(t => convertRun(this.library.get(routeOf(t, script)!), source));
		// The dictionary's words first (Simplified text only: its words are Simplified).
		const decided = new Map<number, string[]>();
		if (script === 's') {
			for (const { word, forms } of this.generalWords(target)) {
				for (let s = 0; s + word.length <= src.length; s++) {
					if (!word.every((c, j) => src[s + j] === c)) continue;
					word.forEach((c, j) => { if (rows.has(c) && !decided.has(s + j)) decided.set(s + j, unique(forms.map(f => f[j]!))); });
				}
			}
		}
		const [tw, hk] = regions.map(r => [...r.output]);
		// In Traditional or Japanese text a character the regions never write is a Simplified form there:
		// ask the regions' routes from Simplified (强 → 強).
		let fromS: string[][] | null = null;
		const regional = (i: number, x: string): [string, string] => {
			if (script === 's' || src[i] !== x || this.regionsKeep(x)) return [tw![i]!, hk![i]!];
			fromS ??= GENERAL_FROM.map(t => [...convertRun(this.library.get(routeOf(t, 's')!), source).output]);
			return [fromS[0]![i]!, fromS[1]![i]!];
		};
		const initial = st.places;
		for (let i = 0; i < src.length; i++) {
			const x = at(i);
			const forms = rows.get(x);
			// Traditional or Japanese text keeps the character only where the regions write it too (于 并 游);
			// one they never write (强 晋 却) is a mainland or Japanese form there as well.
			if (!forms) continue;
			const hold = this.held('general', target, st, i);
			if (hold) {
				st.hold(i, 'general', hold);
				continue;
			}
			const [a, b] = regional(i, x);
			const dict = decided.get(i);
			// Traditional or Japanese text: what both regions write as the source has it stays (古书的彊), decision 45 (4).
			const asSource = script !== 's' && src[i] !== x && a === src[i] && b === src[i];
			const form = dict ? dict[0]! : asSource ? src[i]! : a === b ? a : a !== x && b !== x && [a, b].includes(forms[0]!) ? forms[0]! : x;
			if (form === out[i] || (!dict && !asSource && a === b && !forms.includes(form))) continue;
			// Decision 58 (3): a variant written only in some words (彿 only in 彷彿) is written only where
			// the text then forms one of them; elsewhere the standard character stays, and the word both
			// regions write over it, if it is one of those words, is offered folded (仿佛: 彷彿).
			const only = this.generalOnly(target).get(form);
			if (only && !wordOver(out.map((c, k) => (k === i ? form : c)), i, only)) {
				const w = wordOver(tw!, i, only);
				if (w && wordOver(hk!, i, [w.word]) && !st.places.some(q => q.start < w.end && w.start < q.end)) {
					const written = out.slice(w.start, w.end).join('');
					st.places = [...st.places, { start: w.start, end: w.end, source: src.slice(w.start, w.end).join(''), choices: [written, w.word.join('')], kind: 'multiple', folded: true, gloss: '' }];
				}
				continue;
			}
			const was = out[i]!;
			st.write(i, form, 'general');
			// The regions' own choices at this character, where both list the same ones; else what they write.
			const listed = regions.map(r => r.places.find(q => q.start === i && q.end === i + 1));
			const choices = dict ? [...dict, a] : a !== b ? [a, b, x] : listed[0] && listed[1] && listed[0].choices.join() === listed[1].choices.join() ? listed[0].choices.filter(c => forms.includes(c)) : [];
			// Decision 52 (3): a word's place has every choice written so at i (復決 複決, not 複决); where
			// that leaves one choice, what was written before stays a choice; one choice is not a place.
			st.places = st.places.flatMap(q => {
				if (q.end <= i || q.start > i) return [q];
				if (q.end - q.start === 1) return [];
				const k = i - q.start;
				const mapped = unique(q.choices.map(c => [...c].map((y, j) => (j === k && y === was ? form : y)).join('')));
				const choices = mapped.length > 1 ? mapped : unique([...mapped, q.choices[0]!]);
				return choices.length > 1 ? [{ ...q, choices }] : [];
			});
			const old = initial.find(q => q.start === i && q.end === i + 1);
			// A character the regions also write in Traditional text (于 姓、古义；并州) stays a choice.
			const own = unique([form, ...choices, ...(old ? old.choices.filter(c => c !== was || forms.includes(c)) : []), ...(form !== x && this.regionsKeep(x) ? [x] : [])]);
			if (own.length > 1 && !st.covered(i)) {
				const like = listed[0] ?? old;
				st.places = [...st.places, { start: i, end: i + 1, source: src[i]!, choices: own, kind: like?.kind ?? 'multiple', folded: like?.folded ?? true, gloss: like?.gloss ?? '' }];
			}
		}
		st.sort();
	}

	// Whether a hold applies at i (decision 46): one definition each, whichever rule asks.
	private holds(h: Hold, target: Target, st: Stretch, i: number): boolean {
		const { src, out, script } = st;
		const c = out[i]!;
		switch (h) {
			case 'pinned': {
				const id = routeOf(target, script);
				return c === src[i] && !!id && this.library.get(id).pinned.has(c);
			}
			case 'regions-write':
				return script !== 's' && c === src[i] && this.regionsKeep(c);
			case 'regional-variant':
				return c === src[i] && this.regionalVariant(target, c);
			case 'japanese-keep':
				return script === 'j' && this.japaneseKeeps().has(c);
			case 'word':
				return st.inWord(i);
			case 'word-list':
				return script !== 'j' && this.inTraditionalWord(target, c, i, src, out);
			case 'listed':
				return st.covered(i);
			case 'surname-context':
				return script !== 'j' && this.surnameRows(target).get(c)?.forms[0] === c && surnameContext(src, i);
			case 'word-row':
				return this.wordRowCover(target, st).has(i);
		}
	}

	private held(rule: Rule, target: Target, st: Stretch, i: number): Hold | null {
		return HELD_BY[rule].find(h => this.holds(h, target, st, i)) ?? null;
	}

	// Decision 45: whether the character is a Traditional character in its own right: OpenCC's
	// Simplified-to-Traditional table, which Taiwan and Hong Kong share, lists it among its own
	// forms (于: 於 于), not only others (决: 決).
	private regionsKeep(x: string): boolean {
		if (!this.ownForm) {
			this.ownForm = new Set();
			for (const [key, values] of this.library.entries('opencc', 'STCharacters')) if (values.includes(key)) this.ownForm.add(key);
		}
		return this.ownForm.has(x);
	}

	// Decision 45 (4): a Traditional character the target's own route turns into one of the standard
	// characters decision 45 covers, which Taiwan and Hong Kong both leave as it is (彊 for 强).
	private regionalVariant(target: Target, c: string): boolean {
		const rows = this.generalRows(target);
		if (!rows.size) return false;
		const key = target + c;
		let kept = this.variantKept.get(key);
		if (kept === undefined) {
			const x = convertRun(this.library.get(routeOf(target, 't')!), c).output;
			kept = x !== c && rows.has(x) && GENERAL_FROM.every(t => convertRun(this.library.get(routeOf(t, 't')!), c).output === c);
			this.variantKept.set(key, kept);
		}
		return kept;
	}

	// Decisions 48 and 49: per old form, variant or vulgar form, the forms the target writes (the first
	// written), and whether it is still listed. An old form's row comes first.
	private oldFormRows(target: Target): Map<string, { forms: string[]; doubt: boolean; gloss: string; basis: Basis }> {
		let map = this.oldFormRow.get(target);
		if (!map) {
			map = new Map();
			const id = OLD_FORMS[target];
			if (id) {
				for (const r of this.library.correctionsFor(id)) if (r.action === 'oldform' && r.layer === 'char') map.set(r.source, { forms: [r.result[0]!], doubt: r.doubt, gloss: r.gloss, basis: 'oldform' });
				for (const [v, forms] of this.library.jpVariants()) if (!map.has(v)) map.set(v, { forms, doubt: forms.length > 1, gloss: '', basis: 'variant' });
			}
			this.oldFormRow.set(target, map);
		}
		return map;
	}

	// Decision 48: an old form in a Japanese stretch is written in shinjitai for the Japanese target, the
	// old form folded (listed where no standard gives the form); decision 49: a variant or vulgar form
	// likewise in its common form (listed where it has more than one). A compatibility ideograph is written as
	// its unified character, the Unicode canonical equivalent (羽 for U+FA1E), or that character's
	// shinjitai where it is itself an old form, folded too.
	private oldForms(target: Target, st: Stretch): void {
		if (!OLD_FORMS[target]) return;
		if (st.script !== 'j') return this.commonForms(target, st);
		const rows = this.oldFormRows(target);
		const { src, out } = st;
		let changed = false;
		for (let i = 0; i < out.length; i++) {
			const c = out[i]!;
			if (c !== src[i]) continue;
			// A compatibility ideograph whose unified character is itself an old form goes on to its shinjitai.
			const unified = isHan(c) ? c.normalize('NFC') : c;
			const row = rows.get(c) ?? rows.get(unified);
			const forms = row ? row.forms : unified !== c ? [unified] : null;
			if (!forms || forms.some(f => [...f].length !== 1)) continue;
			const hold = this.held('oldform', target, st, i);
			if (hold) {
				st.hold(i, 'oldform', hold);
				continue;
			}
			st.write(i, forms[0]!, row?.basis ?? 'oldform');
			st.places = [...st.places, { start: i, end: i + 1, source: c, choices: [...forms, c], kind: 'multiple', folded: !row?.doubt, gloss: row?.gloss ?? '' }];
			changed = true;
		}
		if (changed) st.sort();
	}

	// Decision 49: the Japanese target's text is in the common forms whatever the source, so that
	// converting it again changes nothing. What the route of a Chinese stretch writes or leaves (曬 for
	// 晒, 綫, 窗) is written in the common form too, the route's character folded; where the route lists
	// the place, each choice is written so, the route's choices kept after them. The old forms of
	// decision 48 are mostly written by the route itself.
	private commonForms(target: Target, st: Stretch): void {
		const rows = this.oldFormRows(target);
		const { src, out } = st;
		let changed = false;
		for (let i = 0; i < out.length; i++) {
			const c = out[i]!;
			const row = rows.get(c);
			if (!row || row.forms.some(f => [...f].length !== 1)) continue;
			st.write(i, row.forms[0]!, row.basis);
			const covering = st.places.filter(q => q.start <= i && i < q.end);
			if (covering.length) {
				const swap = (choice: string, k: number): string => {
					const cs = [...choice];
					const r = rows.get(cs[k]!);
					if (r) cs[k] = r.forms[0]!;
					return cs.join('');
				};
				st.places = st.places.map(q => (covering.includes(q) ? { ...q, choices: unique([...q.choices.map(ch => swap(ch, i - q.start)), ...q.choices]), folded: q.folded && !row.doubt } : q));
			} else {
				st.places = [...st.places, { start: i, end: i + 1, source: src[i]!, choices: [...row.forms, c], kind: 'multiple', folded: !row.doubt, gloss: row.gloss }];
				changed = true;
			}
		}
		if (changed) st.sort();
	}

	// Decision 44: per Simplified character that is itself a Traditional surname, the forms to write
	// where it is one (surname forms first, the usual form last).
	private surnameRows(target: Target): Map<string, { forms: string[]; gloss: string }> {
		let map = this.surnameForms.get(target);
		if (!map) {
			map = new Map();
			const id = routeOf(target, 's');
			if (id) for (const r of this.library.correctionsFor(id)) if (r.action === 'surname' && r.layer === 'char') map.set(r.source, { forms: r.result, gloss: r.gloss });
			this.surnameForms.set(target, map);
		}
		return map;
	}

	// Decision 44: in a Simplified stretch, a surname in a surname context (姓涂, 涂先生) is written as
	// the surname, the usual form a choice; not where a longer word decided the character.
	private surnames(target: Target, st: Stretch): void {
		const rows = this.surnameRows(target);
		if (!rows.size) return;
		const { src, out } = st;
		let changed = false;
		for (let i = 0; i < src.length; i++) {
			const row = rows.get(src[i]!);
			// Written as the surname already (钟教授 鍾教授): nothing to ask (decision 59).
			if (row && out[i] === row.forms[0] && surnameContext(src, i)) {
				st.places = st.places.map(q => (q.start === i && q.end === i + 1 ? { ...q, folded: true } : q));
				continue;
			}
			if (!row || out[i] === row.forms[0] || !row.forms.includes(out[i]!) || !surnameContext(src, i)) continue;
			const hold = this.held('surname', target, st, i);
			if (hold) {
				st.hold(i, 'surname', hold);
				continue;
			}
			st.write(i, row.forms[0]!, 'surname');
			st.places = [...st.places.filter(q => q.start !== i), { start: i, end: i + 1, source: src[i]!, choices: row.forms, kind: 'multiple', folded: true, gloss: row.gloss }];
			changed = true;
		}
		// Decision 53 (4): in a surname context, a character the route lists on its own, which an inherited
		// word decided without listing it (钟的 鐘的 in 姓钟的人), is listed as it would be on its own;
		// where the word lists it without the surname's forms (干的: 乾的 幹的 in 姓干的人), they are added.
		const id = routeOf(target, st.script);
		for (let i = 0; id && i < src.length; i++) {
			if (!isHan(src[i]!) || !surnameContext(src, i)) continue;
			if (st.covered(i)) {
				const forms = this.surnameRows(target).get(src[i]!)?.forms ?? this.alone(id, src[i]!)?.choices ?? [];
				st.places = st.places.map(q => {
					if (q.end <= i || q.start > i) return q;
					const k = i - q.start;
					const extra = forms.filter(f => !q.choices.some(c => [...c][k] === f)).map(f => [...q.choices[0]!].map((y, j) => (j === k ? f : y)).join(''));
					if (!extra.length) return q;
					changed = true;
					return { ...q, choices: [...q.choices, ...extra], folded: false };
				});
				continue;
			}
			const alone = this.alone(id, src[i]!);
			if (this.surnameRows(target).get(src[i]!)?.forms[0] === out[i]) continue;
			if (!alone || !alone.choices.includes(out[i]!)) continue;
			st.places = [...st.places, { ...alone, start: i, end: i + 1, choices: unique([out[i]!, ...alone.choices]) }];
			changed = true;
		}
		if (changed) st.sort();
	}

	// The place a route gives a character on its own, if it lists it.
	private alone(id: SchemeId, c: string): Place | null {
		const key = id + c;
		if (!this.aloneCache.has(key)) {
			const place = convertRun(this.library.get(id), c).places.find(q => q.start === 0 && q.end === 1 && q.choices.length > 1) ?? null;
			this.aloneCache.set(key, place);
		}
		return this.aloneCache.get(key)!;
	}

	// Decision 53 (2): Simplified text for the Japanese target. Where the source character is one Japanese
	// uses in common writing (Joyo, Jinmeiyo) and the route writes one general writing does not use (覈
	// for 核, 佈 for 布, 迴 for 回; decision 54: one only the Jinmeiyo table has, 註 for 注, 摺 for 折, as
	// that table is for names), the source character is written, the route's folded; where the route
	// lists the place, each choice is written so. A word row of the route decides first (沉淀 沈殿, 奏折
	// 奏摺), and a keep row names a form of the route Japanese writes for that meaning (鬆 for 松: 骨粗鬆症).
	private japaneseCommon(target: Target, st: Stretch): void {
		if (target !== 'jp') return;
		const common = this.library.jpCommon();
		const joyo = this.library.jpJoyo();
		const kept = this.routeKeeps(routeOf(target, st.script));
		const { src, out } = st;
		let changed = false;
		for (let i = 0; i < out.length; i++) {
			const c = src[i]!;
			const o = out[i]!;
			if (o === c || !common.has(c) || joyo.has(o) || !isHan(o) || kept.has(c + o)) continue;
			const hold = this.held('jp-common', target, st, i);
			if (hold) {
				st.hold(i, 'jp-common', hold);
				continue;
			}
			st.write(i, c, 'jp-common');
			const covering = st.places.filter(q => q.start <= i && i < q.end);
			if (covering.length) {
				const swap = (choice: string, k: number): string => [...choice].map((y, j) => (j === k && y === o ? c : y)).join('');
				st.places = st.places.map(q => (covering.includes(q) ? { ...q, choices: unique([...q.choices.map(ch => swap(ch, i - q.start)), ...q.choices]) } : q));
			} else {
				st.places = [...st.places, { start: i, end: i + 1, source: c, choices: [c, o], kind: 'multiple', folded: true, gloss: '' }];
				changed = true;
			}
		}
		if (changed) st.sort();
	}

	// Decision 53: per route, the source and route characters its keep rows name (松鬆).
	private routeKeeps(id: SchemeId | null): Set<string> {
		if (!id) return new Set();
		let set = this.keptPairs.get(id);
		if (!set) {
			set = new Set(this.firstStageRows(id).filter(r => r.layer === 'char' && r.action === 'keep').flatMap(r => r.result.map(x => r.source + x)));
			this.keptPairs.set(id, set);
		}
		return set;
	}

	// Our correction rows for the first stage of a route: the rows its source text is matched against.
	private firstStageRows(id: SchemeId): Correction[] {
		const c = SCHEMES[id][0]?.corrections;
		const first = Array.isArray(c) ? c[0] : c;
		return first ? this.library.correctionsFor(first) : [];
	}

	// The positions of the stretch a word row of the route's first stage covers (map and keep rows).
	private wordRowCover(target: Target, st: Stretch): Set<number> {
		let cover = this.covers.get(st);
		if (cover) return cover;
		cover = new Set();
		const id = routeOf(target, st.script);
		if (id) {
			let words = this.wordRows.get(id);
			if (!words) {
				words = new Map();
				for (const r of this.firstStageRows(id)) {
					if (r.layer !== 'word' || (r.action !== 'map' && r.action !== 'keep')) continue;
					const w = [...r.source];
					words.set(w[0]!, [...(words.get(w[0]!) ?? []), w]);
				}
				this.wordRows.set(id, words);
			}
			const { src } = st;
			for (let s = 0; s < src.length; s++) {
				for (const w of words.get(src[s]!) ?? []) if (s + w.length <= src.length && w.every((x, j) => src[s + j] === x)) w.forEach((_, j) => cover!.add(s + j));
			}
		}
		this.covers.set(st, cover);
		return cover;
	}

	// Decision 43: common readings for the target (its table lacks the character, the reading it has).
	private commonReadings(target: Target): Map<string, string> {
		let map = this.common.get(target);
		if (!map) {
			map = new Map();
			const stage = STANDARD_STAGE[target];
			if (stage) for (const r of this.library.correctionsFor(stage.scheme)) if (r.action === 'common' && r.layer === 'char') map.set(r.source, r.result[0]!);
			this.common.set(target, map);
		}
		return map;
	}

	// Decision 43: whether a Traditional word that writes c covers position i of the stretch, as it
	// came (source) or as the target's route wrote it (叶韻, 党項, 張三丰, 涂爾幹).
	private inTraditionalWord(target: Target, c: string, i: number, src: readonly string[], out: readonly string[]): boolean {
		let words = this.traditionalWords.get(target);
		if (!words) this.traditionalWords.set(target, (words = this.wordsWith(target)));
		for (const w of words.get(c) ?? []) {
			const cs = [...w];
			for (let k = 0; k < cs.length; k++) {
				if (cs[k] !== c) continue;
				const at = i - k;
				if (at < 0) continue;
				if ([src, out].some(t => cs.every((x, n) => t[at + n] === x))) return true;
			}
		}
		return false;
	}

	// The Traditional words holding each character with a common reading for the target: OpenCC's
	// Traditional phrases, the target's own (regional, or TerryTian's for the general standard), and
	// the words our corrections write.
	private wordsWith(target: Target): Map<string, string[]> {
		const common = this.commonReadings(target);
		const map = new Map<string, string[]>();
		const take = (w: string): void => {
			if ([...w].length < 2) return;
			for (const c of new Set(w)) if (common.has(c)) map.set(c, [...(map.get(c) ?? []), w]);
		};
		for (const [, values] of this.library.entries('opencc', 'STPhrases')) values.forEach(take);
		for (const [k] of this.library.entries('opencc', 'TSPhrases')) take(k);
		const regional: Array<[Project, string]> = target === 'tw' ? [['opencc', 'TWVariantsPhrases'], ['opencc', 'TWPhrases']] : target === 'hk' ? [['opencc', 'HKVariantsPhrases'], ['opencc', 'HKPhrases']] : target === 'gov' ? [['terrytian', 'STPhrases'], ['terrytian', 'TGPhrases']] : [];
		for (const [project, file] of regional) for (const [, values] of this.library.entries(project, file)) values.forEach(take);
		for (const id of TARGET_FORMS[target].corrections) for (const r of this.library.correctionsFor(id)) if (r.layer === 'word' && r.action === 'map') r.result.forEach(take);
		for (const [c, ws] of map) map.set(c, [...new Set(ws)]);
		return map;
	}

	// Characters Japanese writes, kept in Japanese text: never foreign there (decision 42 (5)) and never
	// read the common way (decision 43); the Japanese route alone converts them.
	private japaneseKeeps(): Set<string> {
		return (this.keeps ??= new Set(this.library.correctionsFor('jp2t').filter(r => r.action === 'keep' && r.layer === 'char').map(r => r.source)));
	}

	// Characters that cannot stand in the target's text: Traditional-only and Japanese-only forms in
	// Simplified, Simplified-only and Japanese-only forms in Traditional, Simplified-only forms in
	// Japanese (Japanese text may use any Traditional character); less whatever the target's own
	// dictionaries and corrections write.
	private foreignTo(target: Target): Set<string> {
		const sets = this.scriptSets();
		const foreign = new Set(target === 's' ? [...sets.traditional, ...sets.japanese] : target === 'jp' ? sets.simplified : [...sets.simplified, ...sets.japanese]);
		const { files, corrections } = TARGET_FORMS[target];
		for (const [project, file, side] of files) {
			for (const [k, values] of this.library.entries(project, file)) for (const w of side === 'keys' ? [k] : values) for (const c of w) foreign.delete(c);
		}
		const stage = STANDARD_STAGE[target];
		if (stage) {
			const scheme = this.library.get(stage.scheme);
			const keys = new Set<string>();
			for (const [project, file] of stage.files) for (const [k] of this.library.entries(project, file)) if ([...k].length === 1) keys.add(k);
			for (const r of this.library.correctionsFor(stage.scheme)) if (r.layer === 'char' && r.action !== 'near') keys.add(r.source);
			for (const c of keys) {
				const run = convertRun(scheme, c);
				// Not where the standard keeps the form as one of the choices (著).
				if (run.output !== c && !run.places.some(p => p.choices.includes(c))) foreign.add(c);
			}
		}
		// What our corrections write, the target writes (Hong Kong line names keep 綫); a removed row's
		// result is what it takes away, and a near row's is the characters beside.
		for (const id of corrections) for (const r of this.library.correctionsFor(id)) if (r.action !== 'remove' && r.action !== 'near') for (const w of r.result) for (const c of w) foreign.delete(c);
		return foreign;
	}

	// One selection, one target (decision 41): a stretch detected as one script can still hold
	// characters of another, such as a Japanese name in a Chinese sentence. Each character the target
	// cannot have is written the way the route of another script writes it in this stretch, when
	// that route changes it into a character the target can have. Places that route lists over the
	// rewritten characters come along.
	private unify(target: Target, st: Stretch): void {
		let foreign = this.foreign.get(target);
		if (!foreign) this.foreign.set(target, (foreign = this.foreignTo(target)));
		const { src, out, script, source } = st;
		const bad = out.flatMap((c, i) => (foreign.has(c) ? [i] : []));
		const common = script === 's' ? new Map<string, string>() : this.commonReadings(target);
		if (!bad.length && !out.some(c => common.has(c))) return;
		const sets = this.scriptSets();
		const runs = new Map<Script, { output: string[]; places: Place[] }>();
		const runOf = (other: Script): { output: string[]; places: Place[] } | null => {
			const id = routeOf(target, other);
			if (!id) return null;
			let r = runs.get(other);
			if (!r) {
				const run = convertRun(this.library.get(id), source);
				runs.set(other, (r = { output: [...run.output], places: run.places }));
			}
			return r;
		};
		const fixedBy = new Map<number, Script>();
		let rewritten = false;
		for (const i of bad) {
			const c = out[i]!;
			const hold = this.held('foreign', target, st, i);
			if (hold) {
				st.hold(i, 'foreign', hold);
				continue;
			}
			// A character Japanese writes is Japanese in Japanese text, not a stray Simplified one
			// (机 is a desk, 剥 is written by the Japanese route's own rows); the Japanese route's own
			// choice the target writes still wins (群: 羣 for Hong Kong), 机 has none.
			if (script === 'j' && c === src[i] && this.japaneseKeeps().has(c)) {
				const q = st.single(i);
				const alt = q?.choices.find(ch => ch !== c && !foreign.has(ch));
				if (q && alt) {
					st.write(i, alt, 'japanese');
					rewritten = true;
					st.places = st.places.map(p => (p === q ? { ...p, choices: unique([alt, ...p.choices]) } : p));
				} else st.hold(i, 'foreign', 'japanese-keep');
				continue;
			}
			// A variant form Japanese text writes (decision 49: 卧 for 臥) is the old-form rule's to write in
			// Japanese, the variant folded.
			if (script === 'j' && target === 'jp' && c === src[i] && this.library.jpVariants().has(c)) continue;
			// The script the character belongs to first, then the others.
			const own: Script = sets.japanese.has(c) ? 'j' : sets.simplified.has(c) ? 's' : 't';
			for (const other of [own, ...SCRIPTS.filter(x => x !== own)]) {
				if (other === script) continue;
				const fix = runOf(other)?.output[i];
				if (fix && fix !== c && fix !== src[i] && !foreign.has(fix)) {
					st.write(i, fix, 'foreign');
					fixedBy.set(i, other);
					break;
				}
			}
		}
		// Decision 43: a character the target's table lacks, which the stretch's route leaves as it is
		// although its common reading is in the table (广 in Traditional text for Taiwan). Words decide
		// first: the route from Simplified carries the Traditional word lists (拮据 and 白洋淀 keep their
		// characters), and Japanese text keeps a character Japanese writes (淀川, 叶う). Folded either way.
		const soft: Place[] = [];
		for (let i = 0; i < out.length; i++) {
			const c = out[i]!;
			const reading = common.get(c);
			if (!reading || c !== src[i]) continue;
			// Pinned or already listed: nothing to add. Held otherwise (a word, a Japanese character, a
			// surname in a surname context such as 涂先生): it stays, the common reading folded.
			const hold = this.held('common', target, st, i);
			if (hold) st.hold(i, 'common', hold);
			if (hold === 'pinned' || hold === 'listed') continue;
			let written = c;
			if (!hold) {
				const fix = runOf('s')?.output[i];
				if (fix && fix !== c && !foreign.has(fix)) written = fix;
			}
			st.write(i, written, 'common');
			soft.push({ start: i, end: i + 1, source: c, choices: written === c ? [c, reading] : [written, c], kind: 'multiple', folded: true, gloss: '' });
		}
		if (!fixedBy.size && !soft.length && !rewritten) return;
		const added: Place[] = [...soft];
		for (const [other, run] of runs) {
			const alt = run.output;
			for (const p of run.places) {
				const span = Array.from({ length: p.end - p.start }, (_, k) => p.start + k);
				if (!span.some(k => fixedBy.get(k) === other) || span.some(k => out[k] !== alt[k])) continue;
				if ([...st.places, ...added].some(q => q.start < p.end && p.start < q.end)) continue;
				added.push(p);
			}
		}
		st.places = [...st.places, ...added];
		st.sort();
	}

	// Convert the text segments of the selections, and the targets of wikilinks without an alias.
	convert(target: Target, text: string, segmentation: Segmentation): Conversion {
		const segments = segmentation.ranges.flatMap(r => r.segments).filter(s => s.kind !== 'keep');
		const all = segments.map(s => text.slice(s.from, s.to)).join('\n');
		const fallback = overallScript(this.evidenceSets(), all) ?? this.fallbackFor(target, segments.map(s => text.slice(s.from, s.to)).join(''));
		const pieces: Piece[] = [];
		for (const range of segmentation.ranges) {
			pieces.push(...this.convertJoined(target, text, range.segments, fallback));
			for (const seg of range.segments) {
				if (seg.kind !== 'wikilink') continue;
				const converted = this.convertText(target, text.slice(seg.from, seg.to), seg.from, fallback);
				// One piece for the whole target: the alias is the converted target.
				const output = converted.map(p => p.output).join('');
				const places: Place[] = [];
				const conflicts: Conflict[] = [];
				let shift = 0;
				for (const p of converted) {
					for (const place of p.places) places.push({ ...place, start: place.start + shift, end: place.end + shift });
					for (const c of p.conflicts) conflicts.push({ ...c, i: c.i + shift });
					shift += [...p.source].length;
				}
				pieces.push({
					from: seg.from,
					to: seg.to,
					source: text.slice(seg.from, seg.to),
					output,
					script: converted[0]?.script ?? fallback,
					scheme: converted.find(p => p.scheme)?.scheme ?? null,
					places,
					basis: converted.flatMap(p => p.basis),
					conflicts,
					wikilink: { inTable: seg.inTable },
				});
			}
		}
		pieces.sort((x, y) => x.from - y.from);
		const rows = groupPlaces(pieces.flatMap(p => p.places));
		return { pieces, rows, report: report(text, segmentation, pieces, rows) };
	}

	// Decision 51: the text segments of one range are converted as one text, so that a word or a clause
	// cut by Markdown (これは**芸術**の話です) is read whole. Formatting marks between two segments are left
	// out, so the word goes on across them; any other kept text (code, a link's address, a wikilink)
	// stands as one character that ends a word (a line break where it has one). The output goes back to
	// the segments it came from: one piece per segment and script, or, where a place crosses formatting
	// marks, one piece over both segments with the marks in it, unchanged, in every choice too.
	private convertJoined(target: Target, text: string, segments: readonly Segment[], fallback: Script): Piece[] {
		// Per code point of the joined text: its UTF-16 offset in the note, or -1 for a stand-in.
		const at: number[] = [];
		const seg: number[] = [];
		let joined = '';
		let end: number | null = null;
		segments.forEach((sg, n) => {
			if (sg.kind !== 'text') return;
			const gap = end === null ? '' : text.slice(end, sg.from);
			if (gap && !FORMATTING_MARKS.test(gap)) {
				joined += gap.includes('\n') ? '\n' : KEPT;
				at.push(-1);
				seg.push(-1);
			}
			let off = sg.from;
			for (const ch of text.slice(sg.from, sg.to)) {
				joined += ch;
				at.push(off);
				seg.push(n);
				off += ch.length;
			}
			end = sg.to;
		});
		if (!joined) return [];
		const pieces: Piece[] = [];
		let base = 0;
		for (const p of this.convertText(target, joined, 0, fallback)) {
			const src = [...p.source];
			const out = [...p.output];
			const span = (k: number): number => seg[base + k]!;
			// Runs of the piece within one segment, joined where a place crosses from one to the next.
			const runs: Array<[number, number]> = [];
			for (let k = 0; k < src.length; k++) {
				if (span(k) < 0) continue;
				const last = runs[runs.length - 1];
				if (last && last[1] === k && span(k - 1) === span(k)) last[1] = k + 1;
				else runs.push([k, k + 1]);
			}
			for (const q of p.places) {
				const hit = runs.filter(r => r[0] < q.end && q.start < r[1]);
				if (hit.length < 2) continue;
				const merged: [number, number] = [hit[0]![0], hit[hit.length - 1]![1]];
				runs.splice(runs.indexOf(hit[0]!), hit.length, merged);
			}
			for (const [a, b] of runs) {
				const from = at[base + a]!;
				const last = at[base + b - 1]!;
				const to = last + src[b - 1]!.length;
				const source = text.slice(from, to);
				// Code point m of the piece's source comes from code point k of the converted text, or is a mark.
				const fromK = new Map<number, number>();
				let m = 0;
				for (let u = from, k = a; u < to; m++) {
					if (k < b && at[base + k] === u) fromK.set(m, k++);
					u += String.fromCodePoint(text.codePointAt(u)!).length;
				}
				const cps = [...source];
				const write = (chars: readonly string[], k0: number) => cps.map((c, j) => (fromK.has(j) ? chars[fromK.get(j)! - k0]! : c)).join('');
				const toM = new Map([...fromK].map(([j, k]) => [k, j]));
				const places: Place[] = p.places
					.filter(q => q.start >= a && q.end <= b)
					.map(q => {
						const start = toM.get(q.start)!;
						const stop = toM.get(q.end - 1)! + 1;
						const pick = (choice: string): string => cps.slice(start, stop).map((c, j) => (fromK.has(start + j) ? [...choice][fromK.get(start + j)! - q.start]! : c)).join('');
						return { ...q, start, end: stop, source: pick(q.source), choices: q.choices.map(pick) };
					});
				pieces.push({
					from,
					to,
					source,
					output: write(out, 0),
					script: p.script,
					scheme: p.scheme,
					places,
					basis: cps.map((_, j) => (fromK.has(j) ? p.basis[fromK.get(j)!]! : 'source')),
					conflicts: p.conflicts.filter(c => c.i >= a && c.i < b).map(c => ({ ...c, i: toM.get(c.i)! })),
					wikilink: null,
				});
			}
			base += src.length;
		}
		return pieces;
	}
}

// Decision 51: what may stand between two text segments of one word (bold, italic, highlight, strike).
const FORMATTING_MARKS = /^[*_=~]+$/;

// Before anything is written: the output has as many code points as the source, and every code
// point that is not Han is unchanged (方案第二稿 §3, step 5).
export function checkInvariant(source: string, output: string): void {
	const a = [...source];
	const b = [...output];
	if (a.length !== b.length) throw new InvariantError(`${a.length} code points in, ${b.length} out`);
	a.forEach((c, i) => {
		if (c !== b[i] && !(isHan(c) && isHan(b[i]!))) throw new InvariantError(`non-Han character changed at ${i}`);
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
		// A stretch with no scheme counts as sent when unifying changed some of it.
		if (p.scheme || p.output !== p.source) sent += han;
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
	return a.length === b.length && a.every((c, i) => (isHan(c) ? isHan(b[i]!) : c === b[i]));
}

// What the user typed for a place in the confirmation window, instead of a choice: as many Han
// characters as the place has, put where the place has them; null when it does not fit.
export function typedChoice(place: Place, typed: string): string | null {
	const han = [...typed.trim()];
	const src = [...place.source];
	if (han.length !== src.filter(isHan).length || !han.every(isHan)) return null;
	let k = 0;
	return src.map(c => (isHan(c) ? han[k++]! : c)).join('');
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

// The text to write for a piece: chosenText, and a wikilink target given its alias (decision 23).
export function writtenText(piece: Piece, choices: ReadonlyMap<number, string> = new Map()): string {
	const written = chosenText(piece, choices);
	if (!piece.wikilink || written === piece.source) return written;
	return `${piece.source}${piece.wikilink.inTable ? '\\|' : '|'}${written}`;
}

// The replacements to make in the note, in order, skipping the pieces that stay the same.
export function edits(pieces: readonly Piece[], choices: ReadonlyMap<Piece, ReadonlyMap<number, string>> = new Map()): Array<{ from: number; to: number; insert: string }> {
	return pieces
		.map(p => ({ from: p.from, to: p.to, insert: writtenText(p, choices.get(p)) }))
		.filter((e, i) => e.insert !== pieces[i]!.source);
}
