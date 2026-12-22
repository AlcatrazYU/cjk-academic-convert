// Our corrections (src/data/corrections.tsv; its header explains the columns). The kinds of row are
// closed (decision 67): new knowledge is a row, not a new kind.

export const CORRECTIONS = 'src/data/corrections.tsv';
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

// The rows of a scheme, in file order; 'a+b' gives scheme b's after scheme a's.
export const rowsOf = (rows: readonly Row[], ids: string): Row[] => ids.split('+').flatMap(id => rows.filter(r => r.scheme === id));
