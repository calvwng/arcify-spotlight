import assert from 'node:assert/strict';
import test from 'node:test';
import { assertOriginalBrowseView, parentFocus } from './folder-path-observations.mjs';

const expected = { path: 'Bookmarks bar / Fictional destination / Shared name', title: 'Shared name',
    query: 'open Fictional Folders', selectedWitness: 'Selected child', decoyWitness: 'Duplicate child' };
const valid = { heading: expected.path, label: `Browse ${expected.title}`, query: expected.query, surfaceVisible: true,
    samePanel: true, sameFocus: true, sameInput: true, blurCount: 0, focusedText: parentFocus, hasStandaloneNotice: true,
    actions: ['Back to search', parentFocus, `▸ ${expected.selectedWitness}`] };

test('valid standalone model holds the original query, panel, exact focus and child identity', () => assertOriginalBrowseView(valid, expected));
for (const [name, patch, error] of [
    ['equivalent focus replacement', { sameFocus: false }, /exact focused control/],
    ['transient blur followed by refocus', { blurCount: 1 }, /must not blur then restore/],
    ['equivalent panel replacement', { samePanel: false }, /Do not replace the live browse panel/],
    ['breadcrumb-only stale accessible label', { label: 'Browse Prior label' }, /Accessible label/],
    ['same-path decoy identity', { actions: [parentFocus, `▸ ${expected.selectedWitness}`, `▸ ${expected.decoyWitness}`] }, /same-name neighbor/],
    ['silent keyboard reset', { focusedText: 'Back to search' }, /keyboard position/],
    ['overlaid paired test mistake', { hasStandaloneNotice: false }, /standalone browse/]
]) test(`native observation contract rejects ${name}`, () => assert.throws(() => assertOriginalBrowseView({ ...valid, ...patch }, expected), error));
