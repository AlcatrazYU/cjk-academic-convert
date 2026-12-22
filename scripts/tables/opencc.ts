// OpenCC's dictionary format (OpenCC 1.4.2 data/scripts/common.py): one entry a line, key, a tab, the
// forms separated by spaces, the first the default; # starts a comment. TerryTian's files have it too.

export type Dictionary = ReadonlyMap<string, readonly string[]>;

export function parseDictionary(text: string): Dictionary {
	const map = new Map<string, readonly string[]>();
	for (const line of text.split(/\r?\n/)) {
		if (!line.trim() || line.startsWith('#')) continue;
		const tab = line.indexOf('\t');
		if (tab < 0) throw new Error(`no tab: ${line}`);
		// One value of TerryTian's has a trailing tab. The first entry for a key wins.
		if (!map.has(line.slice(0, tab))) map.set(line.slice(0, tab), line.slice(tab + 1).split(/[ \t]+/).filter(Boolean));
	}
	return map;
}

// The dictionary read the other way (OpenCC's *Rev dictionaries); a `# @reverse-prefer: key ... value`
// line names the form to put first.
export function reverseDictionary(text: string): Dictionary {
	const map = new Map<string, string[]>();
	for (const [key, forms] of parseDictionary(text)) for (const f of forms) map.set(f, [...(map.get(f) ?? []), key]);
	for (const [, fields] of text.matchAll(/^# @reverse-prefer:(.*)$/gm)) {
		const [key, ...rest] = fields!.trim().split(/\s+/);
		const first = rest.at(-1)!;
		const list = map.get(key!);
		if (!list?.includes(first)) throw new Error(`reverse-prefer ${key} ${first}`);
		map.set(key!, [first, ...list.filter(f => f !== first)]);
	}
	return map;
}

// The rare Traditional characters whose Simplified form is in an extension block: the entries after a
// `# @tofu-risk:` line, less the character itself (OpenCC's TSCharactersExt).
export function rareForms(text: string): Dictionary {
	const lines = text.split(/\r?\n/);
	return parseDictionary(lines.filter((_, i) => lines[i - 1]?.startsWith('# @tofu-risk:')).map(l => { const [k, v = ''] = l.split('\t'); return `${k}\t${v.split(/\s+/).filter((f, i) => f && !(i === 0 && f === k)).join(' ')}`; }).join('\n'));
}
