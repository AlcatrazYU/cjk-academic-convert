import assert from 'node:assert/strict';
import { test } from 'node:test';
import { feedbackUrl } from '../src/plugin/feedback.ts';
import { LANGUAGES } from '../src/plugin/i18n.ts';

test('the feedback form is given the version and the standard, and nothing else', () => {
	const url = new URL(feedbackUrl('https://example.com/r/abc', '1.0.0', 'tw'));
	assert.equal(url.origin + url.pathname, 'https://example.com/r/abc');
	assert.deepEqual([...url.searchParams], [['version', '1.0.0'], ['standard', 'tw']]);
});

test('every language has a feedback form of its own on Tally', () => {
	const forms = Object.values(LANGUAGES).map(ui => ui.feedbackForm);
	for (const form of forms) assert.match(form, /^https:\/\/tally\.so\/r\/\w+$/);
	assert.equal(new Set(forms).size, forms.length);
});
