// Decisions 41 to 43: one selection, one target. What the target's text cannot have is written as
// the target writes it, whichever script it came in.

import type { Script } from '../detect.ts';
import { convertRun } from '../doubt.ts';
import type { Place } from '../doubt.ts';
import { unique } from '../stretch.ts';
import type { Stretch } from '../stretch.ts';
import type { TargetTables } from '../target.ts';
import { held } from './holds.ts';

const SCRIPTS: readonly Script[] = ['s', 't', 'j'];
const NO_READINGS: ReadonlyMap<string, string> = new Map();

// One selection, one target (decision 41): a stretch detected as one script can still hold
// characters of another, such as a Japanese name in a Chinese sentence. Each character the target
// cannot have is written the way the route of another script writes it in this stretch, when
// that route changes it into a character the target can have. Places that route lists over the
// rewritten characters come along.
export function unify(t: TargetTables, st: Stretch): void {
	const foreign = t.foreign();
	const { src, out, script, source } = st;
	const bad = out.flatMap((c, i) => (foreign.has(c) ? [i] : []));
	const common = script === 's' ? NO_READINGS : t.common();
	if (!bad.length && !out.some(c => common.has(c))) return;
	const sets = t.scripts;
	const runs = new Map<Script, { output: string[]; places: Place[] }>();
	const runOf = (other: Script): { output: string[]; places: Place[] } | null => {
		const scheme = t.scheme(other);
		if (!scheme) return null;
		let r = runs.get(other);
		if (!r) {
			const run = convertRun(scheme, source);
			runs.set(other, (r = { output: [...run.output], places: run.places }));
		}
		return r;
	};
	const fixedBy = new Map<number, Script>();
	let rewritten = false;
	for (const i of bad) {
		const c = out[i]!;
		const hold = held('foreign', t, st, i);
		if (hold) {
			st.hold(i, 'foreign', hold);
			continue;
		}
		// A character Japanese writes is Japanese in Japanese text, not a stray Simplified one
		// (机 is a desk, 剥 is written by the Japanese route's own rows); the Japanese route's own
		// choice the target writes still wins (群: 羣 for Hong Kong), 机 has none.
		if (script === 'j' && c === src[i] && t.japaneseKeeps().has(c)) {
			const q = st.single(i);
			const alt = q?.choices.find(ch => ch !== c && !foreign.has(ch));
			if (q && alt) {
				st.write(i, alt, 'japanese');
				rewritten = true;
				st.places = st.places.map(p => (p === q ? { ...p, choices: unique([alt, ...p.choices]) } : p));
			} else st.hold(i, 'foreign', 'japanese-keep');
			continue;
		}
		// A variant form Japanese text writes (decision 49: 卧 for 臥) is the old-form rule's to write in
		// Japanese, the variant folded.
		if (script === 'j' && c === src[i] && t.variants().has(c)) continue;
		// The script the character belongs to first, then the others.
		const own: Script = sets.japanese.has(c) ? 'j' : sets.simplified.has(c) ? 's' : 't';
		for (const other of [own, ...SCRIPTS.filter(x => x !== own)]) {
			if (other === script) continue;
			const fix = runOf(other)?.output[i];
			if (fix && fix !== c && fix !== src[i] && !foreign.has(fix)) {
				st.write(i, fix, 'foreign');
				fixedBy.set(i, other);
				break;
			}
		}
	}
	// Decision 43: a character the target's table lacks, which the stretch's route leaves as it is
	// although its common reading is in the table (广 in Traditional text for Taiwan). Words decide
	// first: the route from Simplified carries the Traditional word lists (拮据 and 白洋淀 keep their
	// characters), and Japanese text keeps a character Japanese writes (淀川, 叶う). Folded either way.
	const soft: Place[] = [];
	for (let i = 0; i < out.length; i++) {
		const c = out[i]!;
		const reading = common.get(c);
		if (!reading || c !== src[i]) continue;
		// Pinned or already listed: nothing to add. Held otherwise (a word, a Japanese character, a
		// surname in a surname context such as 涂先生): it stays, the common reading folded.
		const hold = held('common', t, st, i);
		if (hold) st.hold(i, 'common', hold);
		if (hold === 'pinned' || hold === 'listed') continue;
		let written = c;
		if (!hold) {
			const fix = runOf('s')?.output[i];
			if (fix && fix !== c && !foreign.has(fix)) written = fix;
		}
		st.write(i, written, 'common');
		soft.push({ start: i, end: i + 1, source: c, choices: written === c ? [c, reading] : [written, c], kind: 'multiple', folded: true, gloss: '' });
	}
	if (!fixedBy.size && !soft.length && !rewritten) return;
	const added: Place[] = [...soft];
	for (const [other, run] of runs) {
		const alt = run.output;
		for (const p of run.places) {
			const span = Array.from({ length: p.end - p.start }, (_, k) => p.start + k);
			if (!span.some(k => fixedBy.get(k) === other) || span.some(k => out[k] !== alt[k])) continue;
			if ([...st.places, ...added].some(q => q.start < p.end && p.start < q.end)) continue;
			added.push(p);
		}
	}
	st.places = [...st.places, ...added];
	st.sort();
}
