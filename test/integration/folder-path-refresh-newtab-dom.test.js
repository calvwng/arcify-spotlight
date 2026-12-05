// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { chromeMock } from '../mocks/chrome.js';
import './setup.js';

let page;
afterEach(() => { page?.dispose(); vi.restoreAllMocks(); delete HTMLElement.prototype.scrollIntoView; });

it('keeps the typed query and exact folder across a live move/rename, then disarms Enter on removal', async () => {
    document.body.innerHTML = '<div id="spotlight-container"></div>';
    Object.defineProperty(document, 'URL', { configurable: true, value: chromeMock.runtime.getURL('newtab.html') });
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    HTMLElement.prototype.scrollIntoView = () => {};
    chromeMock.tabs.getCurrent = vi.fn().mockResolvedValue({ id: 9 });
    const other = { id: '22', parentId: '12', title: 'Areas', path: 'Personal / Areas' };
    let folder = { id: '21', parentId: '11', title: 'Areas', path: 'Work / Areas' };
    let folders = [folder, other], release;
    chromeMock.runtime.sendMessage.mockImplementation(async msg => {
        if (msg.command === 'list') return { success: true, folders: structuredClone(folders) };
        if (msg.command === 'children') {
            expect(msg.id).toBe('21');
            await new Promise(done => { release = done; });
            return { success: true, folder, children: [] };
        }
        return { success: true, results: [], scope: null };
    });
    const spy = vi.spyOn(EventTarget.prototype, 'addEventListener');
    const fireKey = key => {
        for (const [i, [name, fn]] of spy.mock.calls.entries()) {
            if (name === 'keydown' && spy.mock.contexts[i] === page.input)
                fn({ type: name, key, isTrusted: true, preventDefault() {}, stopPropagation() {} });
        }
    };
    const change = () => chromeMock.runtime.onMessage.callListeners(
        { action: 'spotlightBookmarkFoldersChanged' }, { id: chromeMock.runtime.id });
    const rows = () => [...page.resultsContainer.querySelectorAll('[data-result-type="bookmark-folder-action"]')];
    const { initializeSpotlight } = await import('../../newtab.js');
    page = await initializeSpotlight();
    page.input.value = 'open Areas'; page.input.dispatchEvent(new Event('input', { bubbles: true }));
    await vi.waitFor(() => expect(rows()).toHaveLength(2));
    // Real selection manager and input listener; deliberately select the Work folder.
    for (let i = 0; i <= page.selectionManager.results.length; i++) {
        if (page.selectionManager.getSelectedResult()?.metadata?.folder?.id === '21') break;
        fireKey('ArrowDown');
    }
    expect(page.selectionManager.getSelectedResult().metadata.folder.id).toBe('21');
    expect(page.input.value).toBe('open Areas');
    fireKey('Enter'); await vi.waitFor(() => expect(release).toBeTypeOf('function'));
    const lists = () => chromeMock.runtime.sendMessage.mock.calls.filter(([m]) => m.command === 'list').length;
    const before = lists();
    for (const [sender, extra] of [[{ id: 'foreign' }, {}], [{ id: chromeMock.runtime.id, tab: { id: 2 } }, {}],
        [{ id: chromeMock.runtime.id, url: chromeMock.runtime.getURL('options.html') }, {}], [{ id: chromeMock.runtime.id }, { folders: [] }]])
        chromeMock.runtime.onMessage.callListeners({ action: 'spotlightBookmarkFoldersChanged', ...extra }, sender);
    expect(lists()).toBe(before);
    folder = { ...folder, parentId: '13', path: 'Studio / Projects / Areas' };
    folders = [other, folder]; change();
    await vi.waitFor(() => expect(rows().map(el => el.textContent).join('|')).toContain(folder.path));
    release();
    const panel = () => document.querySelector('[role="dialog"].spotlight-folder-panel');
    await vi.waitFor(() => expect(panel()?.querySelector('h3').textContent).toBe(folder.path));
    const focused = document.activeElement;
    folder = { ...folder, title: 'Areas 2', path: 'Studio / Renamed / Areas 2' };
    folders = [other, folder]; change();
    await vi.waitFor(() => expect(panel().querySelector('h3').textContent).toBe(folder.path));
    expect(panel().getAttribute('aria-label')).toBe('Browse Areas 2');
    expect(document.activeElement).toBe(focused);
    expect(page.selectionManager.getSelectedResult().metadata.folder.id).toBe('21');
    folders = [other]; change();
    await vi.waitFor(() => expect(panel()).toBeNull());
    expect(rows()).toHaveLength(1); expect(rows()[0].textContent).toContain(other.path);
    expect(page.selectionManager.getSelectedResult()).toBeNull(); expect(document.activeElement).toBe(page.input);
    expect(page.input.value).toBe('open Areas');
    fireKey('Enter');
    expect(chromeMock.runtime.sendMessage.mock.calls.filter(([msg]) => msg.command === 'children')).toHaveLength(1);
    expect(chromeMock.tabs.create).not.toHaveBeenCalled();
});
