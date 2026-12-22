// What stands beside a character or a word often settles its meaning (很乾, 乾了, decision 59): beside
// one of these the written form is certain and is not asked about. A rule is the characters before, an
// underscore, the characters after; * stands for anything. A third part, 'vernacular', makes it certain
// in any stretch of vernacular Chinese (著 there is 着; in a classical text it may be 著);
// 'vernacular=' and a form writes that form there (藉 is 借 today, 藉 in older texts).

export interface Neighbours {
	before: ReadonlySet<string>;
	after: ReadonlySet<string>;
	vernacular: boolean;
	// What vernacular text writes for it, where that is not the default.
	today: string | null;
}

export function parseNear(rules: ReadonlyArray<readonly [key: string, value: string, gloss: string]>): Map<string, Neighbours> {
	const near = new Map<string, Neighbours>();
	for (const [source, rule] of rules) {
		const m = /^([^_]*)_([^_]*)(?:_vernacular(?:=(.))?)?$/u.exec(rule);
		if (!m) throw new Error(`near ${source}: ${rule}`);
		const own = near.get(source);
		near.set(source, { before: new Set([...(own?.before ?? []), ...m[1]!]), after: new Set([...(own?.after ?? []), ...m[2]!]), vernacular: rule.includes('_vernacular') || !!own?.vernacular, today: m[3] ?? own?.today ?? null });
	}
	return near;
}

export function settledBy(near: Neighbours | undefined, before: string | undefined, after: string | undefined, vernacular: boolean): boolean {
	return !!near && ((near.vernacular && vernacular) || near.before.has('*') || near.after.has('*') || near.before.has(before ?? '') || near.after.has(after ?? ''));
}
