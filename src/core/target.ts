// What the rules after the route know about one target: its routes, its rows of each kind, the
// characters its text cannot have. Each is made from the target's own tables the first time a rule
// needs it; nothing here reads a table of another target.

import type { GeneralRows } from './corrections.ts';
import type { Script, ScriptTable } from './detect.ts';
import { Trie } from './dictionary.ts';
import { convertRun } from './doubt.ts';
import type { Place } from './doubt.ts';
import { Regions } from './regions.ts';
import { lazy, SCHEMES } from './schemes.ts';
import type { BuiltScheme, Project, SchemeId, SchemeLibrary } from './schemes.ts';
import type { Basis } from './stretch.ts';
import type { Cues } from './cues.ts';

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

export const routeOf = (target: Target, script: Script): SchemeId | null => ROUTES[target][script];

// The dictionaries whose output is written in each target, and our correction schemes for it: a
// character they write is never foreign to that target (the general standard writes 冲, Japanese 芦).
// `words`: its own Traditional phrases (decision 43).
const TARGET_FORMS: Record<Target, { files: Array<[Project, string, 'keys' | 'values']>; words: Array<[Project, string]>; corrections: string }> = {
	s: { files: [['terrytian', 'TSCharacters', 'values'], ['terrytian', 'TSPhrases', 'values']], words: [], corrections: 't2s' },
	gov: {
		files: [['terrytian', 'STCharacters', 'values'], ['terrytian', 'STPhrases', 'values'], ['terrytian', 'TGCharacters', 'values'], ['terrytian', 'TGPhrases', 'values']],
		words: [['terrytian', 'STPhrases'], ['terrytian', 'TGPhrases']],
		corrections: 's2gov+t2gov',
	},
	tw: { files: [['opencc', 'STCharacters', 'values'], ['opencc', 'STPhrases', 'values'], ['opencc', 'TWVariants', 'values']], words: [['opencc', 'TWVariantsPhrases'], ['opencc', 'TWPhrases']], corrections: 's2tw+t2tw' },
	hk: { files: [['opencc', 'STCharacters', 'values'], ['opencc', 'STPhrases', 'values'], ['opencc', 'HKVariants', 'values']], words: [['opencc', 'HKVariantsPhrases'], ['opencc', 'HKPhrases']], corrections: 's2hk+t2hk' },
	jp: { files: [['opencc', 'JPShinjitaiCharacters', 'keys'], ['opencc', 'JPShinjitaiPhrases', 'keys']], words: [], corrections: 's2jp+t2jp' },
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

// The rows of the general standard's own choices (decision 45), old forms in Japanese text (decision
// 48) and the characters Japanese text keeps (decisions 42 (5), 43), by scheme.
const GENERAL: Partial<Record<Target, string>> = { gov: 's2gov' };
const OLD_FORMS: Partial<Record<Target, string>> = { jp: 'jp2jp' };
const JAPANESE_KEEPS = 'jp2t';

// The corrections of the first stage of a route: the rows its source text is matched against.
const firstStage = (id: SchemeId): string => {
	const c = SCHEMES[id][0].corrections;
	return typeof c === 'string' ? c : c[0];
};

// How an old form, a variant or a vulgar form is written for the Japanese target.
export interface OldForm {
	forms: readonly string[];
	doubt: boolean;
	gloss: string;
	basis: Basis;
}

export class TargetTables {
	readonly target: Target;
	readonly cues: Cues;
	readonly scripts: ScriptTable;
	private readonly library: SchemeLibrary;
	private readonly aloneCache = new Map<string, Place | null>();
	private readonly variantCache = new Map<string, boolean>();
	// Decision 45, for the general standard only: its rows, and what the regions write.
	readonly general: () => (GeneralRows & { regions: Regions }) | null;
	// Traditional characters in their own right: OpenCC's Simplified-to-Traditional table lists them
	// among their own forms (于: 於 于), not only others (决: 決).
	private readonly ownForms: () => ReadonlySet<string>;
	readonly surnames: () => ReadonlyMap<string, { forms: readonly string[]; gloss: string }>;
	readonly oldForms: () => ReadonlyMap<string, OldForm> | null;
	// Decision 49: per variant or vulgar form in Japanese text, the common forms, for the Japanese target.
	readonly variants: () => ReadonlyMap<string, readonly string[]>;
	readonly japanese: () => { common: ReadonlySet<string>; joyo: ReadonlySet<string>; keptPairs: ReadonlySet<string>; words: ReadonlyMap<string, readonly (readonly string[])[]> } | null;
	readonly japaneseKeeps: () => ReadonlySet<string>;
	readonly common: () => ReadonlyMap<string, string>;
	readonly foreign: () => ReadonlySet<string>;
	private readonly traditionalWords: () => ReadonlyMap<string, readonly string[]>;

	constructor(target: Target, library: SchemeLibrary) {
		this.target = target;
		this.library = library;
		this.cues = library.cues();
		this.scripts = library.scripts();
		const corrections = library.corrections();
		const fromSimplified = routeOf(target, 's');
		const stage = STANDARD_STAGE[target];
		this.general = lazy(() => {
			const id = GENERAL[target];
			return id ? { ...corrections.general(id), regions: new Regions(library.regions(), library.entries('opencc', 'STPhrases'), new Trie(library.entries('opencc', 'CJK_Compatibility_Ideographs'), 'compatibility')) } : null;
		});
		this.ownForms = lazy(() => new Set(library.entries('opencc', 'STCharacters').filter(([key, values]) => values.includes(key)).map(([key]) => key)));
		this.surnames = lazy(() => (fromSimplified ? corrections.surnames(fromSimplified) : new Map()));
		this.variants = lazy(() => (OLD_FORMS[target] ? library.jpVariants() : new Map()));
		this.oldForms = lazy(() => {
			const id = OLD_FORMS[target];
			if (!id) return null;
			// An old form's row comes before a variant's.
			const map = new Map<string, OldForm>([...corrections.oldForms(id)].map(([c, r]) => [c, { forms: [r.form], doubt: r.doubt, gloss: r.gloss, basis: 'oldform' }]));
			for (const [v, forms] of this.variants()) if (!map.has(v)) map.set(v, { forms, doubt: forms.length > 1, gloss: '', basis: 'variant' });
			return map;
		});
		this.japanese = lazy(() => {
			if (target !== 'jp' || !fromSimplified) return null;
			const { all, joyo } = library.jpCommon();
			const ids = firstStage(fromSimplified);
			return { common: all, joyo, keptPairs: corrections.keptPairs(ids), words: corrections.decidedWords(ids) };
		});
		this.japaneseKeeps = lazy(() => corrections.kept(JAPANESE_KEEPS));
		this.common = lazy(() => (stage ? corrections.common(stage.scheme) : new Map()));
		this.foreign = lazy(() => this.foreignChars());
		this.traditionalWords = lazy(() => this.wordsWith());
	}

	// Every table at once: what reads which data files (scripts/plugin-data.ts).
	build(): void {
		for (const script of ['s', 't', 'j'] as const) this.scheme(script);
		for (const table of [this.general, this.ownForms, this.surnames, this.oldForms, this.variants, this.japanese, this.japaneseKeeps, this.common, this.foreign, this.traditionalWords]) table();
	}

	scheme(script: Script): BuiltScheme | null {
		const id = routeOf(this.target, script);
		return id && this.library.get(id);
	}

	regionsKeep(c: string): boolean {
		return this.ownForms().has(c);
	}

	// Decision 45 (4): a Traditional character the target's own route turns into one of the standard
	// characters decision 45 covers, which Taiwan and Hong Kong both leave as it is (彊 for 强).
	regionalVariant(c: string): boolean {
		const general = this.general();
		if (!general) return false;
		let kept = this.variantCache.get(c);
		if (kept === undefined) {
			const x = convertRun(this.scheme('t')!, c).output;
			kept = x !== c && general.chars.has(x);
			if (kept) {
				const { tw, hk } = general.regions.read('t', c);
				kept = tw.join('') === c && hk.join('') === c;
			}
			this.variantCache.set(c, kept);
		}
		return kept;
	}

	// The place a route gives a character on its own, if it lists it.
	alone(script: Script, c: string): Place | null {
		const key = script + c;
		if (!this.aloneCache.has(key)) this.aloneCache.set(key, convertRun(this.scheme(script)!, c).places.find(q => q.start === 0 && q.end === 1 && q.choices.length > 1) ?? null);
		return this.aloneCache.get(key)!;
	}

	// Decision 43: whether a Traditional word that writes c covers position i of the stretch, as it
	// came (source) or as the target's route wrote it (叶韻, 党項, 張三丰, 涂爾幹).
	inTraditionalWord(c: string, i: number, src: readonly string[], out: readonly string[]): boolean {
		for (const w of this.traditionalWords().get(c) ?? []) {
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
	private wordsWith(): Map<string, string[]> {
		const { library, target } = this;
		const common = this.common();
		const map = new Map<string, Set<string>>();
		const take = (w: string): void => {
			if ([...w].length < 2) return;
			for (const c of w) if (common.has(c)) map.set(c, (map.get(c) ?? new Set()).add(w));
		};
		for (const [, values] of library.entries('opencc', 'STPhrases')) values.forEach(take);
		for (const [k] of library.entries('opencc', 'TSPhrases')) take(k);
		for (const [project, file] of TARGET_FORMS[target].words) for (const [, values] of library.entries(project, file)) values.forEach(take);
		library.corrections().writtenWords(TARGET_FORMS[target].corrections).forEach(take);
		return new Map([...map].map(([c, ws]) => [c, [...ws]]));
	}

	// Characters that cannot stand in the target's text: Traditional-only and Japanese-only forms in
	// Simplified, Simplified-only and Japanese-only forms in Traditional, Simplified-only forms in
	// Japanese (Japanese text may use any Traditional character); less whatever the target's own
	// dictionaries and corrections write.
	private foreignChars(): Set<string> {
		const { library, target, scripts: sets } = this;
		const corrections = library.corrections();
		const foreign = new Set(target === 's' ? [...sets.traditional, ...sets.japanese] : target === 'jp' ? sets.simplified : [...sets.simplified, ...sets.japanese]);
		const { files, corrections: ids } = TARGET_FORMS[target];
		for (const [project, file, side] of files) {
			for (const [k, values] of library.entries(project, file)) for (const w of side === 'keys' ? [k] : values) for (const c of w) foreign.delete(c);
		}
		const stage = STANDARD_STAGE[target];
		if (stage) {
			const scheme = library.get(stage.scheme);
			const keys = new Set<string>(corrections.ruledChars(stage.scheme));
			for (const [project, file] of stage.files) for (const [k] of library.entries(project, file)) if ([...k].length === 1) keys.add(k);
			for (const c of keys) {
				const run = convertRun(scheme, c);
				// Not where the standard keeps the form as one of the choices (著).
				if (run.output !== c && !run.places.some(p => p.choices.includes(c))) foreign.add(c);
			}
		}
		// What our corrections write, the target writes (Hong Kong line names keep 綫).
		for (const c of corrections.writtenChars(ids)) foreign.delete(c);
		return foreign;
	}
}
