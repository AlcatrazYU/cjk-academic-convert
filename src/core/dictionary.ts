// Plain-text conversion dictionaries in OpenCC's format, and the tries the engine matches against.
// Parsing follows OpenCC 1.4.2 data/scripts/common.py: one entry per line, key, a tab, then the
// candidates separated by spaces, the default first; lines starting with # are comments.

export type Entry = readonly [key: string, values: readonly string[]];

export interface ParsedDictionary {
	entries: Entry[];
	// `# @reverse-prefer: key ... value` lines: the value to put first when the dictionary is reversed.
	reversePrefer: Map<string, string>;
}

export function parseDictionary(text: string, name: string): ParsedDictionary {
	const entries: Entry[] = [];
	const reversePrefer = new Map<string, string>();
	for (const raw of text.split('\n')) {
		const line = raw.endsWith('\r') ? raw.slice(0, -1) : raw;
		if (line.startsWith('# @reverse-prefer:')) {
			const fields = line.slice('# @reverse-prefer:'.length).trim().split(/\s+/);
			reversePrefer.set(fields[0]!, fields[fields.length - 1]!);
			continue;
		}
		if (!line.trim() || line.startsWith('#')) continue;
		const tab = line.indexOf('\t');
		if (tab < 0) throw new Error(`${name}: line without a tab: ${line}`);
		// TerryTian's TSCharacters has one value with a trailing tab; whitespace is never part of a value.
		entries.push([line.slice(0, tab), line.slice(tab + 1).split(/[ \t]+/).filter(Boolean)]);
	}
	return { entries, reversePrefer };
}

// The dictionary read the other way: every candidate becomes a key (OpenCC's *Rev dictionaries).
export function reverseDictionary({ entries, reversePrefer }: ParsedDictionary): Entry[] {
	const reversed = new Map<string, string[]>();
	for (const [key, values] of entries) {
		for (const value of values) {
			const list = reversed.get(value);
			if (list) list.push(key);
			else reversed.set(value, [key]);
		}
	}
	for (const [key, preferred] of reversePrefer) {
		const list = reversed.get(key);
		if (!list || !list.includes(preferred)) throw new Error(`reverse-prefer ${key} -> ${preferred} has no entry`);
		list.splice(list.indexOf(preferred), 1);
		list.unshift(preferred);
	}
	return [...reversed];
}

// The entries marked `# @tofu-risk:` on the line before them (OpenCC's TSCharactersExt): rare
// Traditional characters whose Simplified form is in a CJK extension block. The key itself is
// dropped from the candidates, as OpenCC's extract_tofu_risk.py does.
export function tofuRiskEntries(text: string): Entry[] {
	const lines = text.split('\n');
	const out: Entry[] = [];
	for (let i = 0; i < lines.length - 1; i++) {
		if (!lines[i]!.startsWith('# @tofu-risk:')) continue;
		const line = lines[i + 1]!.replace(/\r$/, '');
		const tab = line.indexOf('\t');
		const key = line.slice(0, tab);
		let values = line.slice(tab + 1).split(/\s+/).filter(Boolean);
		if (values[0] === key) values = values.slice(1);
		out.push([key, values]);
	}
	return out;
}

export interface Match {
	// UTF-16 offset just past the matched key.
	end: number;
	key: string;
	values: readonly string[];
	// The dictionary the match came from, for reporting.
	dict: string;
}

export interface Matcher {
	// The longest key starting at s[i], or null.
	match(s: string, i: number): Match | null;
}

interface TrieNode {
	children: Map<number, TrieNode> | null;
	key: string | null;
	values: readonly string[] | null;
}

const newNode = (): TrieNode => ({ children: null, key: null, values: null });

export class Trie implements Matcher {
	readonly name: string;
	private readonly root: TrieNode = newNode();
	size = 0;

	// The first entry for a key wins, as in OpenCC.
	constructor(entries: Iterable<Entry>, name: string) {
		this.name = name;
		for (const [key, values] of entries) {
			let node = this.root;
			for (const char of key) {
				const code = char.codePointAt(0)!;
				node.children ??= new Map();
				let next = node.children.get(code);
				if (!next) node.children.set(code, (next = newNode()));
				node = next;
			}
			if (node.values === null) {
				node.values = values;
				node.key = key;
				this.size++;
			}
		}
	}

	match(s: string, i: number): Match | null {
		let node: TrieNode | undefined = this.root;
		let hit: TrieNode | null = null;
		let end = -1;
		for (let j = i; j < s.length; ) {
			const code = s.codePointAt(j)!;
			j += code > 0xffff ? 2 : 1;
			node = node.children?.get(code);
			if (!node) break;
			if (node.values !== null) {
				hit = node;
				end = j;
			}
		}
		return hit ? { end, key: hit.key!, values: hit.values!, dict: this.name } : null;
	}

	*entries(): IterableIterator<Entry> {
		const nodes = [this.root];
		for (let node = nodes.pop(); node; node = nodes.pop()) {
			if (node.values !== null) yield [node.key!, node.values];
			if (node.children) nodes.push(...node.children.values());
		}
	}

	// Every key starting at s[i], shortest first.
	matchAll(s: string, i: number): Match[] {
		const out: Match[] = [];
		let node: TrieNode | undefined = this.root;
		for (let j = i; j < s.length; ) {
			const code = s.codePointAt(j)!;
			j += code > 0xffff ? 2 : 1;
			node = node.children?.get(code);
			if (!node) break;
			if (node.values !== null) out.push({ end: j, key: node.key!, values: node.values, dict: this.name });
		}
		return out;
	}
}

// OpenCC's dictionary group: 'short_circuit' (the default) takes the first dictionary that has a
// match; 'union' takes the longest match across them.
export class DictionaryGroup implements Matcher {
	readonly members: readonly Matcher[];
	private readonly union: boolean;

	constructor(members: readonly Matcher[], policy = 'short_circuit') {
		this.members = members;
		this.union = policy === 'union';
	}

	match(s: string, i: number): Match | null {
		let best: Match | null = null;
		for (const member of this.members) {
			const m = member.match(s, i);
			if (!m) continue;
			if (!this.union) return m;
			if (!best || m.end > best.end) best = m;
		}
		return best;
	}
}

// Every trie inside a matcher, in order.
export function triesOf(m: Matcher): Trie[] {
	if (m instanceof Trie) return [m];
	if (m instanceof DictionaryGroup) return m.members.flatMap(triesOf);
	return [];
}
