// Odd notes put together at random from invented parts, for the invariant tests (quality-plan.md
// §2.1). The same seed always gives the same notes; their syntax nodes are recorded from Obsidian
// in tests/fixtures/markdown-nodes.json.

const PARTS = [
	'普通的汉字',
	'日本語の文',
	'**粗体**',
	'*斜体*',
	'==高亮==',
	'~~删除~~',
	'[链接文字](https://example.com/路径 "提示")',
	'![描述](图片.png)',
	'[[目标笔记]]',
	'[[目标笔记|别名]]',
	'[[笔记#小节]]',
	'![[图片.png]]',
	'`行内代码`',
	'$公式$',
	'#标签',
	'%%注释%%',
	'<span title="属性">网页</span>',
	'<!-- 网页注释 -->',
	'https://example.com/网址',
	'[^注]',
	'^[行内脚注]',
	'\\[转义\\]',
	'\n# 标题\n',
	'\n- 列表\n',
	'\n- [ ] 任务\n',
	'\n> 引用\n',
	'\n> [!note] 标注\n',
	'\n> [!注意] 标注\n',
	'\n| 表头 | 列 |\n| --- | --- |\n| 单元格 | [[表格笔记]] |\n',
	'\n```\n代码块\n```\n',
	'\n~~~\n代码块\n~~~\n',
	'\n$$\n块公式\n$$\n',
	'\n[^注]: 脚注定义\n',
	'\n[引用]: https://example.com/引用 "提示"\n',
	' ^abc',
	'𠀀',
];

const SEPARATORS = ['', ' ', '，', '\n', '\n\n'];

const PROPERTIES = '---\ntitle: 标题\ntags: [标签]\n---\n';

// Small seeded generator (mulberry32).
export function random(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export function randomNotes(seed: number, count: number): string[] {
	const next = random(seed);
	const pick = <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)];
	const notes: string[] = [];
	for (let i = 0; i < count; i++) {
		let note = next() < 0.2 ? PROPERTIES : '';
		const parts = 6 + Math.floor(next() * 9);
		for (let j = 0; j < parts; j++) note += pick(SEPARATORS) + pick(PARTS);
		notes.push(note);
	}
	return notes;
}

export const RANDOM_SEED = 20261220;
export const RANDOM_COUNT = 50;
