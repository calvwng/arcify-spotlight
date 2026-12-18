import { DIM_KEY, DIM_STRENGTH_KEY, readDimmingPreference, validDimStrength } from './little-arc-dimming-preferences.js';

export function installStandaloneDimming(api, document) {
    const enabled = document.getElementById('source-dim');
    if (!enabled) return;
    const strength = document.getElementById('dim-strength');
    const save = document.getElementById('save-dim');
    const status = document.getElementById('dim-status');
    const keys = [DIM_KEY, DIM_STRENGTH_KEY];
    const read = async () => readDimmingPreference(await api.storage.local.get(keys));
    const controls = value => { enabled.disabled = strength.disabled = save.disabled = value; };
    const show = value => { enabled.checked = value.enabled; strength.value = String(value.strength); };
    const same = (a,b) => a.enabled === b.enabled && a.strength === b.strength;
    let expected;
    controls(true);
    const ready = read().then(pref => { expected = pref; show(pref); controls(false); },
        () => { status.textContent = 'Could not read saved dimming settings.'; });
    const submit = async event => {
        if (!event.isTrusted || save.disabled || !expected) return;
        const next = {enabled: enabled.checked, strength: Number(strength.value)};
        if (!validDimStrength(next.strength)) { status.textContent = 'Enter a whole number from 15 to 100.'; return; }
        controls(true);
        try {
            const current = await read();
            if (!same(current, expected)) {
                expected = current; show(current);
                status.textContent = 'Dimming settings changed elsewhere. Review the current values before saving.';
                return;
            }
            if (!same(current, next)) await api.storage.local.set({[DIM_KEY]:next.enabled,[DIM_STRENGTH_KEY]:next.strength});
            expected = await read();
            if (!same(expected,next)) throw Error();
            status.textContent = 'Dimming saved.';
        } catch { status.textContent = 'Could not confirm dimming settings. Reload this page to check.'; }
        finally { controls(false); }
    };
    save.addEventListener('click', submit);
    return { ready, submit };
}

export function installPeekOptions({ api = chrome, document = globalThis.document } = {}) {
    const checkbox = document.getElementById('peek-enabled'), iframe = document.getElementById('peek-iframe-enabled'), status = document.getElementById('peek-options-status');
    if (!checkbox) return;
    installStandaloneDimming(api, document);
    const controls = disabled => { checkbox.disabled = disabled; if (iframe) iframe.disabled = disabled || !checkbox.checked; };
    controls(true);
    const ready = api.storage.local.get(['peekEnabled', 'peekIframeEnabled']).then(value => {
        checkbox.checked = value.peekEnabled === true; if (iframe) iframe.checked = value.peekIframeEnabled === true; controls(false);
    }, () => { status.textContent = 'Could not read Shift-click settings.'; });
    const change = (control, key) => async event => {
        if (!event.isTrusted || control.disabled) return;
        const enabled = control.checked; controls(true);
        try {
            await api.storage.local.set({ [key]: enabled }); const saved = await api.storage.local.get(key); if (saved[key] !== enabled) throw Error();
            status.textContent = !checkbox.checked ? 'Shift-click link opening disabled.' : iframe?.checked
                ? 'Experimental iframe Peek enabled. Shift-click a web link after pairing both extensions.'
                : 'Little Arc enabled. Shift-click a web link after pairing both extensions. Use its header to place the same page in a Space.';
        } catch { status.textContent = 'Could not confirm the setting. Reload this page to check it.'; }
        finally { controls(false); }
    };
    checkbox.addEventListener('change', change(checkbox, 'peekEnabled'));
    iframe?.addEventListener('change', change(iframe, 'peekIframeEnabled'));
    return { ready };
}
