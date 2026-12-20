// Runs inside Obsidian (obsidian eval). Parses each note listed in the cache's record/in.json with
// Obsidian's own Markdown parser and writes the syntax nodes to record/out.json.
//
// Read-only for Obsidian: the parser is taken from a Markdown editor that is already open, and each
// note is parsed in a new editor state that is never dispatched, so no view, selection or file
// changes. Steps: PROJECT.md §16.5 (rule 8) and scripts/record-nodes.ts.
(() => {
	const fs = window.require('fs');
	const os = window.require('os');
	const dir = os.homedir() + '/Library/Caches/cjk-academic-convert/record';
	// The app version; the user agent carries the installer's version instead.
	const version = (() => { try { return window.require('electron').ipcRenderer.sendSync('version'); } catch (e) { return 'unknown'; } })();
	const out = { obsidian: version, results: [] };
	try {
		const leaf = app.workspace.getLeavesOfType('markdown').find((l) => l.view && l.view.editor && l.view.editor.cm);
		if (!leaf) throw new Error('no Markdown editor is open');
		const live = leaf.view.editor.cm.state;
		const languageState = (state) => (state.values || []).find((v) => v && v.tree && v.context && typeof v.context.work === 'function');
		if (!languageState(live)) throw new Error('no syntax tree in the open editor');
		const notes = JSON.parse(fs.readFileSync(dir + '/in.json', 'utf8'));
		for (const { id, text } of notes) {
			const state = live.update({ changes: { from: 0, to: live.doc.length, insert: text } }).state;
			const context = languageState(state).context;
			context.updateViewport({ from: 0, to: state.doc.length });
			const done = context.isDone(state.doc.length) || context.work(5000, state.doc.length);
			if (!done) throw new Error('parse not finished: ' + id);
			const nodes = [];
			context.tree.iterate({ enter: (n) => { if (n.name !== 'Document' && n.to > n.from) nodes.push([n.from, n.to, n.name]); } });
			out.results.push({ id, text, nodes });
		}
		out.untouched = leaf.view.editor.cm.state === live;
	} catch (e) {
		out.error = String((e && e.stack) || e);
	}
	fs.writeFileSync(dir + '/out.json', JSON.stringify(out));
})();
'recorded';
