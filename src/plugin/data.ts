// The converter's data (dictionaries and our corrections), carried inside main.js: the community
// directory ships only main.js, manifest.json and styles.css. Unpacked the first time a conversion
// needs it, not when Obsidian starts.

import packed from 'cjk-academic-convert:data';
import type { ReadData } from '../core/schemes.ts';

let files: Promise<Map<string, string>> | null = null;

async function unpack(base64: string): Promise<Map<string, string>> {
	const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
	const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
	const text = await new Response(stream).text();
	return new Map(Object.entries(JSON.parse(text) as Record<string, string>));
}

/** Reads the bundled data by repository path, as the core asks for it. */
export async function bundledData(): Promise<ReadData> {
	files ??= unpack(packed);
	const map = await files;
	return path => {
		const text = map.get(path);
		if (text === undefined) throw new Error(`data file not bundled: ${path}`);
		return text;
	};
}
