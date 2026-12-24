// Our corrections (src/data/corrections.tsv; its header explains the columns). The kinds of row are
// closed (decision 67): new knowledge is a row, not a new kind. After them, the words the targets share
// (src/data/shared.tsv, a line a word) and proper names (src/data/names.tsv, the same): word rows like any other.

export const CORRECTIONS = 'src/data/corrections.tsv';
export const SHARED = 'src/data/shared.tsv';
export const NAMES = 'src/data/names.tsv';
export const ACTIONS = ['default', 'add', 'remove', 'fold', 'map', 'keep', 'common', 'surname', 'general', 'oldform', 'only', 'near'] as const;
export type Action = (typeof ACTIONS)[number];

export interface Row {
	scheme: string;
	layer: 'char' | 'word';
	action: Action;
	source: string;
	// The forms, the one written first.
	result: string[];
	// Whether the place is asked about.
	doubt: boolean;
	// Where it comes from, and how firm that is.
	basis: string;
	level: string;
	gloss: string;
	decision: string;
	// From shared.tsv or names.tsv: one sense for all targets, for Simplified text only.
	shared?: true;
}

export function parseRows(text: string): Row[] {
	const [header, ...lines] = text.split('\n').filter(line => line.trim() && !line.startsWith('#'));
	if (!header?.startsWith('scheme\tlayer\taction\tsource\tresult\tdoubt')) throw new Error('corrections.tsv: unexpected header');
	return lines.map(line => {
		const [scheme = '', layer = '', action = '', source = '', result = '', doubt = '', basis = '', level = '', gloss = '', decision = ''] = line.split('\t');
		if ((layer !== 'char' && layer !== 'word') || !(ACTIONS as readonly string[]).includes(action) || !source || !result || (doubt !== 'yes' && doubt !== 'no')) throw new Error(`corrections.tsv: ${line}`);
		return { scheme, layer, action: action as Action, source, result: result.split(' '), doubt: doubt === 'yes', basis, level, gloss, decision };
	});
}

export function sharedRows(text: string, file = SHARED, decision = '82'): Row[] {
	const [header, ...lines] = text.split('\n').filter(line => line.trim() && !line.startsWith('#'));
	const [word, ...targets] = (header ?? '').split('\t');
	if (word !== 'word' || !targets.length) throw new Error(`${file}: unexpected header`);
	return lines.flatMap(line => {
		const [source = '', ...cells] = line.split('\t');
		if (!cells.some(c => c) || cells.length > targets.length || cells.some(c => c && [...c].length !== [...source].length)) throw new Error(`${file}: ${line}`);
		return cells.flatMap((result, k): Row[] => (result ? [{ scheme: `s2${targets[k]}`, layer: 'word', action: 'map', source, result: [result], doubt: false, basis: '', level: 'usage', gloss: '', decision, shared: true }] : []));
	});
}

// All of them, the corrections first.
export const ourRows = (read: (path: string) => string): Row[] => [...parseRows(read(CORRECTIONS)), ...sharedRows(read(SHARED)), ...sharedRows(read(NAMES), NAMES, '84')];

// The rows of a scheme, in file order; 'a+b' gives scheme b's after scheme a's.
export const rowsOf = (rows: readonly Row[], ids: string): Row[] => ids.split('+').flatMap(id => rows.filter(r => r.scheme === id));
