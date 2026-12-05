import assert from 'node:assert/strict';

export const inputSelector = '[data-testid="spotlight-input"]';
export const parentFocus = '↑ Parent folder';

export function observeOriginalBrowseFocus() {
    const focus = document.activeElement;
    const reference = { panel: document.querySelector('.spotlight-folder-panel'),
        input: document.querySelector('[data-testid="spotlight-input"]'), focus, blurCount: 0 };
    focus.addEventListener('blur', () => { reference.blurCount++; }, { once: true });
    return reference;
}

// This function is serialized into the mounted extension tab; it only reads DOM.
export function inspectFolderPanel(reference) {
    const panel = document.querySelector('.spotlight-folder-panel');
    const input = document.querySelector('[data-testid="spotlight-input"]');
    const active = document.activeElement;
    const box = panel?.getBoundingClientRect();
    return {
        heading: panel?.querySelector('h3')?.textContent ?? null,
        label: panel?.getAttribute('aria-label') ?? null,
        query: input?.value ?? null,
        surfaceVisible: document.visibilityState === 'visible' && box?.width > 0 && box?.height > 0 && getComputedStyle(panel).visibility === 'visible',
        focusedText: panel?.contains(active) ? active.textContent : null,
        samePanel: reference ? reference.panel === panel : null,
        sameFocus: reference ? reference.focus === active && reference.focus.isConnected : null,
        blurCount: reference?.blurCount ?? null,
        sameInput: reference ? reference.input === input : null,
        actions: [...(panel?.querySelectorAll('button') ?? [])].map(node => node.textContent),
        hasStandaloneNotice: panel?.textContent.includes('Inline changes require a matching paired Arcify build') ?? false
    };
}

export function assertOriginalBrowseView(state, { path, title, query, selectedWitness, decoyWitness }) {
    assert.equal(state.heading, path, 'No stale breadcrumb or fallback path');
    assert.equal(state.label, `Browse ${title}`, 'Accessible label must describe the same live folder');
    assert.equal(state.query, query, 'Passive activity must not replace the original query');
    assert.equal(state.surfaceVisible, true, 'Evidence needs the mounted, visible extension surface');
    assert.equal(state.samePanel, true, 'Do not replace the live browse panel during passive refresh');
    assert.equal(state.sameFocus, true, 'The exact focused control must survive, not merely an equivalent new control');
    assert.equal(state.blurCount, 0, 'Passive refresh must not blur then restore the focused control');
    assert.equal(state.focusedText, parentFocus, 'The pre-mutation keyboard position must survive');
    assert.equal(state.sameInput, true, 'The original hidden query input is retained');
    assert(state.actions.includes(`▸ ${selectedWitness}`), 'The selected folder must retain its exact distinct child');
    assert(!state.actions.includes(`▸ ${decoyWitness}`), 'Do not silently retarget to the same-name neighbor');
    assert.equal(state.hasStandaloneNotice, true, 'This fixture is standalone browse, not paired management');
}
