// What the rules look for around a character (src/data/cues.tsv; its header explains the columns):
// titles after a surname, words only vernacular Chinese uses, publishers after an author. The lists
// are data, so that a word can be added without touching a rule.

interface Cue {
	words: readonly string[];
	notBefore: string;
	notAfter: string;
}

const HEADER = 'list\twords\tnot-before\tnot-after';

export class Cues {
	private readonly lists = new Map<string, Cue[]>();
	private readonly patterns = new Map<string, RegExp>();
	private readonly sets = new Map<string, ReadonlySet<string>>();

	constructor(text: string) {
		const rows = text.split('\n').filter(line => line && !line.startsWith('#'));
		if (!rows.shift()?.startsWith(HEADER)) throw new Error('cues.tsv: unexpected header');
		for (const line of rows) {
			const [list, words, notBefore = '', notAfter = ''] = line.split('\t');
			if (!list || !words) throw new Error(`cues.tsv: ${line}`);
			this.lists.set(list, [...(this.lists.get(list) ?? []), { words: words.split(' '), notBefore, notAfter }]);
		}
	}

	private rows(list: string): readonly Cue[] {
		const rows = this.lists.get(list);
		if (!rows) throw new Error(`cues.tsv: no list ${list}`);
		return rows;
	}

	// The words of a list, whatever their conditions.
	set(list: string): ReadonlySet<string> {
		let set = this.sets.get(list);
		if (!set) this.sets.set(list, (set = new Set(this.rows(list).flatMap(r => r.words))));
		return set;
	}

	// The one word of a list.
	one(list: string): string {
		const [word, ...rest] = this.set(list);
		if (word === undefined || rest.length) throw new Error(`cues.tsv: ${list} is one word`);
		return word;
	}

	// Finds a word of the list with its conditions met, between two patterns that must stand around it.
	pattern(list: string, prefix = '', suffix = ''): RegExp {
		const key = `${list}\t${prefix}\t${suffix}`;
		let pattern = this.patterns.get(key);
		if (!pattern) {
			const each = this.rows(list).map(r => `${r.notBefore && `(?<![${r.notBefore}])`}(?:${r.words.join('|')})${r.notAfter && `(?![${r.notAfter}])`}`);
			this.patterns.set(key, (pattern = new RegExp(`${prefix}(?:${each.join('|')})${suffix}`, 'u')));
		}
		return pattern;
	}
}
