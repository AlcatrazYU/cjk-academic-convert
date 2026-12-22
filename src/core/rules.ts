// Context rules that no dictionary entry can express.

import { KEPT } from './detect.ts';

// 著 in Traditional text becomes 着 in Simplified and general-standard Traditional, except where it
// marks authorship (decision 35, narrowed after measurement). The place stays listed either way.
//   A. a book title follows (著《 or 著：《), unless the character before is a verb that takes 着;
//   B. a comma follows and the clause names a publisher (王力著，商務印書館), with the same exception;
//   C. the character before is 編 合 譯 原 撰;
//   D. 有 follows (他著有多部小說), with the same exception.
// Which characters take 着 after them (看著, 沿著) is the near row of 著 in the correction data.
// 著 before a full stop, a comma alone or the line end is not kept: 接著，站著。 are far more common.
// Words only vernacular Chinese uses: a stretch with one of them is not classical.
const VERNACULAR = /[的了這这們们嗎吗呢吧很]|什[麼么]|[沒没]有/;
export const isVernacular = (s: string): boolean => VERNACULAR.test(s);

const AUTHOR_PREFIX = new Set('編编合譯译原撰');
const PUBLISHER = /^[^。！？\n]{0,14}?(出版社|出版公司|書局|书局|印書館|印书馆|書店|书店|出版)/;

// Whether the 著 at s[i] marks authorship. Kept text between (a link's address, decision 51) is
// passed over, as a reader passes over it: [王力著](…)，商務印書館 reads 王力著，商務印書館.
export function zhuKept(s: string, i: number, takesZhe: ReadonlySet<string>): boolean {
	const before = s.slice(Math.max(0, i - 8), i).replaceAll(KEPT, '');
	const after = s.slice(i + 1, i + 40).replaceAll(KEPT, '');
	const prev = before.slice(-1);
	const next = after[0] ?? '';
	const next2 = after[1] ?? '';
	if (AUTHOR_PREFIX.has(prev)) return true;
	if (takesZhe.has(prev)) return false;
	if (next === '有') return true;
	if (next === '《' || next === '〈') return true;
	if ((next === '：' || next === ':') && (next2 === '《' || next2 === '〈')) return true;
	if ((next === '，' || next === ',' || next === '、') && PUBLISHER.test(after.slice(1))) return true;
	return false;
}

// The other way round: a word for writing (著書, 著說, 著錄) read across a verb and its 着
// (抱著書包, 笑著說, 帶著錄音機); after 愁, 有 and 關 it is the word (憂愁著書, 有著述, 相關著述). 著名 and 著作 stay: 看著名畫家的展覽 is as good a reading.
const WRITING = new Set('書书說说述譯译論论錄录録稱称');
export function zheBeforeWord(s: string, i: number, takesZhe: ReadonlySet<string>): boolean {
	const prev = s.slice(Math.max(0, i - 8), i).replaceAll(KEPT, '').slice(-1);
	return takesZhe.has(prev) && prev !== '愁' && prev !== '有' && prev !== '關' && prev !== '关' && !AUTHOR_PREFIX.has(prev) && WRITING.has(s.slice(i + 1, i + 40).replaceAll(KEPT, '')[0] ?? '');
}

// Whether a character beside the 著 at s[i] shows it is 着 (看著, 著急): the near row of 著 lists them.
// Some of them also end an author's name or stand before 著 in classical text (李樂著, 王朝著, 有著錄):
// those show it in vernacular text only.
const NAME_OR_CLASSICAL = new Set('有沉沈樂乐張张燉頤颐亮朝藏蓋盖因亂乱動动教本循長长高光白黑紅红綠绿反流飛飞舉举美衣雕刻畫画閒闲閑計计顧顾愁暖彎弯直明暗平');
export function zheBeside(s: string, i: number, takesZhe: ReadonlySet<string>, afterZhe: ReadonlySet<string>): boolean {
	if (zhuKept(s, i, takesZhe)) return false;
	const prev = s.slice(Math.max(0, i - 8), i).replaceAll(KEPT, '').slice(-1);
	const next = s.slice(i + 1, i + 40).replaceAll(KEPT, '')[0] ?? '';
	if (prev === '有' && WRITING.has(next)) return false;
	return afterZhe.has(next) || (takesZhe.has(prev) && (!NAME_OR_CLASSICAL.has(prev) || isVernacular(s)));
}
