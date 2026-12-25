// Where to say that something was converted wrongly: a form in the browser, which needs no account (decision
// 108). The plugin only opens the address: it sends nothing itself, and passes on nothing of the notes.

import type { Standard } from '../core/tables.ts';

/** The address to open: the form knows the plugin's version and the chosen standard, and nothing else. */
export function feedbackUrl(form: string, version: string, standard: Standard): string {
	const url = new URL(form);
	url.searchParams.set('version', version);
	url.searchParams.set('standard', standard);
	return url.href;
}
