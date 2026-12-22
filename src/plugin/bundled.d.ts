// Modules the plugin build provides (scripts/build-plugin.ts).

declare module 'cjk-academic-convert:data' {
	/** The data files the converter reads, as JSON ({ path: text }), compressed (raw deflate) and in base64. */
	const base64: string;
	export default base64;
}
