// Context rules that no dictionary entry can express.

import { KEPT } from './detect.ts';

// 著 in Traditional text becomes 着 in Simplified and general-standard Traditional, except where it
// marks authorship (decision 35, narrowed after measurement). The place stays listed either way.
//   A. a book title follows (著《 or 著：《), unless the character before is a verb that takes 着;
//   B. a comma follows and the clause names a publisher (王力著，商務印書館), with the same exception;
//   C. the character before is 編 合 譯 原 撰.
// 著 before a full stop, a comma alone or the line end is not kept: 接著，站著。 are far more common.
const VERBS = new Set('看讀读念拿捧翻抱寫写唱背抄聽听演談谈講讲說说想記记接跟隨随緊紧站坐躺走跑笑哭等望盯握抓提扛帶带穿戴含忍挨靠憑凭趁順顺沿朝向對对照按睡醒活忙');
const AUTHOR_PREFIX = new Set('編编合譯译原撰');
const PUBLISHER = /^[^。！？\n]{0,14}?(出版社|出版公司|書局|书局|印書館|印书馆|書店|书店|出版)/;

// Whether the 著 at s[i] marks authorship. Kept text between (a link's address, decision 51) is
// passed over, as a reader passes over it: [王力著](…)，商務印書館 reads 王力著，商務印書館.
export function zhuKept(s: string, i: number): boolean {
	const before = s.slice(Math.max(0, i - 8), i).replaceAll(KEPT, '');
	const after = s.slice(i + 1, i + 40).replaceAll(KEPT, '');
	const prev = before.slice(-1);
	const next = after[0] ?? '';
	const next2 = after[1] ?? '';
	if (AUTHOR_PREFIX.has(prev)) return true;
	if (VERBS.has(prev)) return false;
	if (next === '《' || next === '〈') return true;
	if ((next === '：' || next === ':') && (next2 === '《' || next2 === '〈')) return true;
	if ((next === '，' || next === ',' || next === '、') && PUBLISHER.test(after.slice(1))) return true;
	return false;
}
