import { afterEach, expect, it, vi } from 'vitest';
import { FOLDERS_CHANGED, installFolderResultUpdates } from '../../shared/live-tab-results.js';

afterEach(() => vi.useRealTimers());
it('coalesces folder edits and imports; sends no bookmark data to closed overlays', async () => {
    vi.useFakeTimers();
    const events = Object.fromEntries(['onCreated','onRemoved','onMoved','onChanged','onImportBegan','onImportEnded'].map(key => {
        const listeners = new Set();
        return [key, { addListener: fn => listeners.add(fn), removeListener: fn => listeners.delete(fn), fire: (...args) => listeners.forEach(fn => fn(...args)) }];
    }));
    const api = { bookmarks: events, tabs: { query: vi.fn(async () => [{ id: 1 }, { id: 2 }]), sendMessage: vi.fn() }, runtime: { sendMessage: vi.fn() } };
    const dispose = installFolderResultUpdates(api, () => [2], 10);
    events.onCreated.fire('7', { url: 'https://example.test' });
    events.onChanged.fire('7', { url: 'https://other.test' });
    await vi.advanceTimersByTimeAsync(11); expect(api.tabs.query).not.toHaveBeenCalled();
    events.onMoved.fire('7', {}); events.onImportBegan.fire();
    for (let i=0; i<80; i++) events.onCreated.fire(String(i), { title:'Nested' });
    await vi.advanceTimersByTimeAsync(30); expect(api.tabs.query).not.toHaveBeenCalled();
    events.onImportEnded.fire(); events.onChanged.fire('7', { title:'Confidential' }); events.onRemoved.fire('7', { node: { title:'Missing' } });
    await vi.advanceTimersByTimeAsync(11);
    expect(api.runtime.sendMessage.mock.calls).toEqual([[{ action: FOLDERS_CHANGED }]]);
    expect(api.tabs.sendMessage.mock.calls).toEqual([[2, { action: FOLDERS_CHANGED }]]);
    dispose(); events.onMoved.fire('9', {}); await vi.advanceTimersByTimeAsync(11); expect(api.tabs.query).toHaveBeenCalledOnce();
});
