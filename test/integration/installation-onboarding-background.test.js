import { beforeEach, expect, it, vi } from 'vitest';
import { chromeMock } from '../mocks/chrome.js';
import './setup.js';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const event = () => ({ addListener: vi.fn(), removeListener: vi.fn() });
const guide = 'installation-onboarding.html';
let onInstalled;
beforeEach(async () => {
    for (const name of ['onUpdated', 'onRemoved', 'onDetached', 'onReplaced', 'onActivated']) {
        chromeMock.tabs[name] = event();
    }
    chromeMock.windows.onRemoved = event();
    chromeMock.storage.onChanged = event();
    chromeMock.storage.session = { get: vi.fn(async () => ({})), set: vi.fn(async () => {}) };
    chromeMock.runtime.getManifest = vi.fn(() => ({ version: '2.3.0' }));
    await import('../../background.js');
    expect(chromeMock.runtime.onInstalled.addListener).toHaveBeenCalledTimes(1);
    onInstalled = chromeMock.runtime.onInstalled.addListener.mock.calls[0][0];
    chromeMock.tabs.create.mockClear();
});

it('retains the foreground first-install Setup Guide', () => {
    onInstalled({ reason: 'install' });
    expect(chromeMock.tabs.create).toHaveBeenCalledExactlyOnceWith({ url: guide });
});

it('retains true version update discovery only in an inactive tab', () => {
    onInstalled({ reason: 'update', previousVersion: '2.2.9' });
    expect(chromeMock.tabs.create).toHaveBeenCalledExactlyOnceWith({ url: guide, active: false });
});

it.each([
    ['same-version reload', { reason: 'update', previousVersion: '2.3.0' }],
    ['same numeric version with trailing zero omitted', { reason: 'update', previousVersion: '2.3' }],
    ['same numeric version with added zero', { reason: 'update', previousVersion: '2.3.0.0' }],
    ['missing previous version', { reason: 'update' }],
    ['empty previous version', { reason: 'update', previousVersion: '' }],
    ['non-string previous version', { reason: 'update', previousVersion: 23 }],
    ['malformed previous version', { reason: 'update', previousVersion: 'garbage' }],
    ['leading zero component', { reason: 'update', previousVersion: '02.3.0' }],
    ['out-of-range component', { reason: 'update', previousVersion: '65536.2.3' }],
    ['all-zero components', { reason: 'update', previousVersion: '0.0.0.0' }],
    ['newline-contaminated component', { reason: 'update', previousVersion: '2.2.9\n' }],
    ['embedded newline before separator', { reason: 'update', previousVersion: '2.2\n.9' }],
    ['five components', { reason: 'update', previousVersion: '2.2.9.0.0' }],
    ['Chrome update', { reason: 'chrome_update' }],
    ['shared-module update', { reason: 'shared_module_update', id: 'a'.repeat(32) }],
    ['unexpected reason', { reason: 'reload' }]
])('does not open a tab for %s', (_label, details) => {
    onInstalled(details);
    expect(chromeMock.tabs.create).not.toHaveBeenCalled();
    expect(chromeMock.tabs.update).not.toHaveBeenCalled();
});

it.each([{}, { version: '0' }, { version: '1.65536' }, { version: '1.02' }, null])('does not open a guide for ambiguous current manifest %j', manifest => {
    chromeMock.runtime.getManifest.mockReturnValue(manifest);
    onInstalled({ reason: 'update', previousVersion: '2.2.9' });
    expect(chromeMock.tabs.create).not.toHaveBeenCalled();
});

it('exposes the same local Setup Guide through an explicit Settings link', () => {
    const dom = new JSDOM(readFileSync('options.html', 'utf8'));
    try {
        const links = [...dom.window.document.querySelectorAll('a')].filter(a => a.getAttribute('href') === guide);
        expect(links).toHaveLength(1);
        expect(links[0].textContent).toMatch(/setup guide/i);
        expect(links[0].target).toBe('_blank');
        expect(links[0].relList.contains('noopener')).toBe(true);
    } finally {
        dom.window.close();
    }
});
