// Conversion schemes: which OpenCC and TerryTian configs run in which order, and which of our
// corrections are layered on them. Lookup tables are built the first time a scheme is used
// (decision 18), from text the caller supplies, so the core reads no files itself.

import { DictionaryGroup, parseDictionary, reverseDictionary, tofuRiskEntries, triesOf, Trie } from './dictionary.ts';
import type { Entry, Matcher } from './dictionary.ts';
import { Engine } from './engine.ts';
import { applyCorrections, listingRules, parseCorrections, toMap } from './corrections.ts';
import type { Correction, ListingRule } from './corrections.ts';

// Reads a data file by its repository path, such as 'third_party/opencc/dictionary/STPhrases.txt'
// or 'src/data/corrections.tsv'.
export type ReadData = (path: string) => string;

export const CORRECTIONS_PATH = 'src/data/corrections.tsv';

export type Project = 'opencc' | 'terrytian';

interface Part {
	project: Project;
	config: string;
	// Our corrections: a corrections scheme for the first conversion stage of this config, or one
	// per stage (null where a stage has none). 'a+b' layers scheme b's rows over scheme a's.
	corrections?: string | readonly (string | null)[];
}

// The general standard (TerryTian plus our corrections) is the default Traditional target (decision 9).
export const SCHEMES = {
	// Simplified source
	s2gov: [{ project: 'terrytian', config: 's2t', corrections: 's2gov' }],
	// Taiwan and Hong Kong: the regional stage carries the regional corrections (decision 39).
	s2tw: [{ project: 'opencc', config: 's2tw', corrections: ['s2tw', 't2tw'] }],
	s2hk: [{ project: 'opencc', config: 's2hk', corrections: ['s2hk', 't2hk'] }],
	s2jp: [{ project: 'opencc', config: 's2t', corrections: 's2jp' }, { project: 'opencc', config: 't2jp', corrections: 't2jp' }],
	// Traditional source
	t2s: [{ project: 'terrytian', config: 't2s', corrections: 't2s' }],
	t2gov: [{ project: 'terrytian', config: 't2gov', corrections: 't2gov' }],
	t2tw: [{ project: 'opencc', config: 't2tw', corrections: 't2tw' }],
	t2hk: [{ project: 'opencc', config: 't2hk', corrections: 't2hk' }],
	t2jp: [{ project: 'opencc', config: 't2jp', corrections: 't2jp' }],
	// Japanese source: the first stage carries our corrections for Japanese words (decision 41).
	// Into Simplified, the jp2s rows drop what only Traditional needs listed (豫 in 予定, decision 42).
	jp2s: [{ project: 'opencc', config: 'jp2t', corrections: 'jp2t+jp2s' }, { project: 'terrytian', config: 't2s', corrections: 't2s' }],
	jp2gov: [{ project: 'opencc', config: 'jp2t', corrections: 'jp2t' }, { project: 'terrytian', config: 't2gov', corrections: 't2gov' }],
	jp2tw: [{ project: 'opencc', config: 'jp2t', corrections: 'jp2t' }, { project: 'opencc', config: 't2tw', corrections: 't2tw' }],
	jp2hk: [{ project: 'opencc', config: 'jp2t', corrections: 'jp2t' }, { project: 'opencc', config: 't2hk', corrections: 't2hk' }],
} as const satisfies Record<string, readonly Part[]>;

export type SchemeId = keyof typeof SCHEMES;

// The 著 context rule applies where Traditional text becomes Simplified or general-standard
// Traditional (decision 35).
export const ZHU_SCHEMES: ReadonlySet<SchemeId> = new Set<SchemeId>(['t2s', 't2gov']);

// Schemes that turn Traditional text into Simplified: characters whose Simplified form is in an
// extension block are listed, converted or not (decisions 22, 38).
export const RARE_SCHEMES: ReadonlySet<SchemeId> = new Set<SchemeId>(['t2s', 'jp2s']);

export interface BuiltScheme {
	id: SchemeId;
	engine: Engine;
	// Listing rules from our corrections, by listingKey(dictionary, key).
	listing: Map<string, ListingRule>;
	// Characters written the same way in the target, whatever the dictionaries do with them.
	pinned: Map<string, string>;
	// Phrase dictionaries of the first conversion stage, for the overlap check (decision 36).
	firstPhrases: Trie[];
	// Whether the 著 rule applies (decision 35).
	zhu: boolean;
	// Rare characters TerryTian leaves as they are, with their extension-block forms (decision 22).
	rare: Map<string, readonly string[]>;
}

export const listingKey = (dict: string, key: string): string => `${dict}\t${key}`;

type DictSpec = { type: 'group'; dicts: DictSpec[]; match_policy?: string } | { type: string; file: string };

interface Config {
	normalization?: Array<{ dict: DictSpec }>;
	segmentation?: { dict: DictSpec };
	conversion_chain: Array<{ dict: DictSpec }>;
}

const dirOf = (project: Project): string => (project === 'opencc' ? 'third_party/opencc' : 'third_party/terrytian/t2gov');
const configPath = (project: Project, name: string): string =>
	project === 'opencc' ? `third_party/opencc/config/${name}.json` : `third_party/terrytian/t2gov/${name}.json`;
const dictPath = (project: Project, base: string): string =>
	project === 'opencc' ? `${dirOf(project)}/dictionary/${base}.txt` : `${dirOf(project)}/${base}.txt`;

const files = (d: DictSpec): string[] => ('dicts' in d ? d.dicts.flatMap(files) : [d.file]);
const baseName = (file: string): string => file.replace(/\.(ocd2|txt)$/, '');

export class SchemeLibrary {
	private readonly read: ReadData;
	private readonly corrections: Correction[];
	private readonly entryCache = new Map<string, Entry[]>();
	private readonly built = new Map<SchemeId, BuiltScheme>();

	constructor(read: ReadData) {
		this.read = read;
		this.corrections = parseCorrections(read(CORRECTIONS_PATH));
	}

	correctionsFor(scheme: string): Correction[] {
		const ids = scheme.split('+');
		return ids.flatMap(id => this.corrections.filter(r => r.scheme === id));
	}

	get(id: SchemeId): BuiltScheme {
		let b = this.built.get(id);
		if (!b) this.built.set(id, (b = this.build(id)));
		return b;
	}

	private config(project: Project, name: string): Config {
		return JSON.parse(this.read(configPath(project, name))) as Config;
	}

	// Entries of a dictionary file a config names, deriving the ones OpenCC generates at build time.
	entries(project: Project, file: string): Entry[] {
		const base = baseName(file);
		const key = `${project}/${base}`;
		const cached = this.entryCache.get(key);
		if (cached) return cached;
		let entries: Entry[];
		if (project === 'opencc' && base === 'TSCharactersExt') {
			entries = tofuRiskEntries(this.read(dictPath('opencc', 'TSCharacters')));
		} else if (project === 'opencc' && base === 'STPhrases_GeneratedFromRegionalPhrases') {
			entries = this.regionalPhrases();
		} else if (project === 'opencc' && base.endsWith('Rev')) {
			entries = reverseDictionary(parseDictionary(this.read(dictPath('opencc', base.slice(0, -3))), base));
		} else {
			entries = parseDictionary(this.read(dictPath(project, base)), base).entries;
		}
		this.entryCache.set(key, entries);
		return entries;
	}

	// OpenCC's generate_st_phrases_from_regional_phrases.py: the keys of HKPhrases and TWPhrases
	// converted with t2s (tofu-risk dictionary included); keys of three or more characters map back
	// to the first regional key that gives them.
	private regionalPhrases(): Entry[] {
		const t2s = this.engineFor([{ project: 'opencc', config: 't2s' }]).engine;
		const out = new Map<string, string>();
		for (const name of ['HKPhrases', 'TWPhrases']) {
			for (const [key] of parseDictionary(this.read(dictPath('opencc', name)), name).entries) {
				const simplified = t2s.convert(key);
				if ([...simplified].length < 3) continue;
				if (!out.has(simplified)) out.set(simplified, key);
			}
		}
		return [...out].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, v]) => [k, [v]] as Entry);
	}

	private matcher(project: Project, spec: DictSpec, overlay: Map<string, Entry[]> | null): Matcher {
		if ('dicts' in spec) return new DictionaryGroup(spec.dicts.map(d => this.matcher(project, d, overlay)), spec.match_policy);
		const base = baseName(spec.file);
		const changed = overlay?.get(base);
		return new Trie(changed ?? this.entries(project, spec.file), `${project}/${base}`);
	}

	private engineFor(parts: readonly Part[]): { engine: Engine; listing: Map<string, ListingRule>; pinned: Map<string, string> } {
		const normalization: Matcher[] = [];
		let segmentation: Matcher | null = null;
		const chain: Matcher[] = [];
		const listing = new Map<string, ListingRule>();
		const pinned = new Map<string, string>();
		parts.forEach((part, i) => {
			const config = this.config(part.project, part.config);
			const ids = typeof part.corrections === 'string' ? [part.corrections] : (part.corrections ?? []);
			const overlays = config.conversion_chain.map((st, j) => {
				const id = ids[j];
				return id ? this.overlay(part.project, st.dict, id, listing, pinned) : null;
			});
			if (i === 0) {
				for (const st of config.normalization ?? []) normalization.push(this.matcher(part.project, st.dict, null));
				// Our word rows join the segmentation dictionary too, as if they were in the phrase file.
				if (config.segmentation) segmentation = this.matcher(part.project, config.segmentation.dict, overlays[0] ?? null);
			}
			config.conversion_chain.forEach((st, j) => chain.push(this.matcher(part.project, st.dict, overlays[j] ?? null)));
		});
		return { engine: new Engine({ normalization, segmentation, chain }), listing, pinned };
	}

	// Our corrections replace the phrase and character dictionaries of one conversion stage.
	private overlay(project: Project, dict: DictSpec, id: string, listing: Map<string, ListingRule>, pinned: Map<string, string>): Map<string, Entry[]> {
		const rows = this.correctionsFor(id);
		const stageFiles = files(dict);
		const phraseFile = stageFiles.find(f => /Phrases/.test(f));
		const charFile = stageFiles.find(f => !/Phrases/.test(f));
		const phrases = phraseFile ? toMap(this.entries(project, phraseFile)) : null;
		const chars = charFile ? toMap(this.entries(project, charFile)) : null;
		applyCorrections(rows, phrases, chars);
		const overlay = new Map<string, Entry[]>();
		if (phraseFile && phrases) overlay.set(baseName(phraseFile), [...phrases]);
		if (charFile && chars) overlay.set(baseName(charFile), [...chars]);
		// Listing rules, by the dictionary the key is matched in.
		for (const [key, rule] of listingRules(rows)) {
			const file = [...key].length > 1 ? phraseFile : charFile;
			if (file) listing.set(listingKey(`${project}/${baseName(file)}`, key), rule);
		}
		// A character mapped to itself is written that way in the target, phrases included.
		for (const r of rows) if (r.layer === 'char' && r.action === 'map' && r.result.length === 1 && r.result[0] === r.source) pinned.set(r.source, r.source);
		return overlay;
	}

	// Rare Traditional characters whose Simplified form is in a CJK extension block (decision 22).
	private rareTable(): Map<string, readonly string[]> {
		return toMap(this.entries('opencc', 'TSCharactersExt.ocd2'));
	}

	private build(id: SchemeId): BuiltScheme {
		const { engine, listing, pinned } = this.engineFor(SCHEMES[id]);
		const firstPhrases = triesOf(engine.chain[0]!).filter(t => /Phrases/.test(t.name));
		const rare = RARE_SCHEMES.has(id) ? this.rareTable() : new Map<string, readonly string[]>();
		return { id, engine, listing, pinned, firstPhrases, zhu: ZHU_SCHEMES.has(id), rare };
	}
}
