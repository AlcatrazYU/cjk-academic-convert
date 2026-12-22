// Builds the Obsidian plugin: main.js, manifest.json and styles.css.
//
// The community directory ships only these three files, so main.js carries the converter's data
// (scripts/plugin-data.ts), unpacked the first time something is converted. Before the code comes a
// notice of where that data comes from and under which licences.
//
// Usage: node scripts/build-plugin.ts [--out <folder>] [--install <plugin folder in a vault>]
// The folder defaults to build/plugin.

import { build } from 'esbuild';
import type { Plugin } from 'esbuild';
import { copyFileSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { ReadData } from '../src/core/schemes.ts';
import { dataFiles, packData } from './plugin-data.ts';

const ROOT = join(import.meta.dirname, '..');
const option = (name: string): string | undefined => {
	const at = process.argv.indexOf(name);
	return at > 0 ? process.argv[at + 1] : undefined;
};
const out = resolve(option('--out') ?? join(ROOT, 'build/plugin'));
const install = option('--install');

const read: ReadData = path => readFileSync(join(ROOT, path), 'utf8');
const files = dataFiles(read);
const packed = packData(read, files);

const notice = [
	'CJK Academic Convert, https://github.com/AlcatrazYU/cjk-academic-convert',
	readFileSync(join(ROOT, 'LICENSE'), 'utf8').trim(),
	'This file carries the conversion data described below (third_party/README.md in the repository).',
	readFileSync(join(ROOT, 'third_party/README.md'), 'utf8').trim(),
	'The Apache License 2.0, under which the OpenCC and TerryTian-tech data are distributed:',
	readFileSync(join(ROOT, 'third_party/opencc/LICENSE'), 'utf8').trim(),
].join('\n\n');
if (notice.includes('*/')) throw new Error('the licence notice would end the comment early');

const data: Plugin = {
	name: 'data',
	setup(b) {
		b.onResolve({ filter: /^cjk-academic-convert:data$/ }, args => ({ path: args.path, namespace: 'cjk-academic-convert' }));
		b.onLoad({ filter: /.*/, namespace: 'cjk-academic-convert' }, () => ({ contents: packed, loader: 'text' }));
	},
};

mkdirSync(out, { recursive: true });
await build({
	entryPoints: [join(ROOT, 'src/plugin/main.ts')],
	bundle: true,
	outfile: join(out, 'main.js'),
	format: 'cjs',
	platform: 'browser',
	target: 'es2022',
	// Obsidian gives these to plugins at run time.
	external: ['obsidian', 'electron', '@codemirror/*', '@lezer/*'],
	banner: { js: `/*!\n${notice}\n*/` },
	legalComments: 'inline',
	plugins: [data],
	logLevel: 'warning',
});
copyFileSync(join(ROOT, 'manifest.json'), join(out, 'manifest.json'));
copyFileSync(join(ROOT, 'styles.css'), join(out, 'styles.css'));
const mb = (bytes: number): string => (bytes / 1048576).toFixed(2);
console.log(`main.js: ${mb(statSync(join(out, 'main.js')).size)} MB; data: ${files.length} files, ${mb(packed.length)} MB packed`);

if (install) {
	mkdirSync(install, { recursive: true });
	for (const file of ['main.js', 'manifest.json', 'styles.css']) copyFileSync(join(out, file), join(install, file));
	console.log(`Installed into ${install}`);
}
