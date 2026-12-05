/** Open only a fixed local reference page, preserving the browser-attested source. */
export async function openCommandReference(api, sender) {
    const source = sender?.tab;
    const validId = id => Number.isSafeInteger(id) && id > 0;
    if (sender?.id !== api.runtime.id || !validId(source?.id) || !validId(source?.windowId)) throw new Error('No active Spotlight source tab.');
    const current = await api.tabs.get(source.id);
    if (current?.id !== source.id || current.windowId !== source.windowId || current.active !== true ||
        current.url !== source.url || current.pendingUrl && current.pendingUrl !== current.url) {
        throw new Error('The source tab changed. Reopen Spotlight and try again.');
    }
    const opened = await api.tabs.create({ windowId: source.windowId, url: api.runtime.getURL('command-reference.html'), active: true });
    if (!validId(opened?.id) || opened.windowId !== source.windowId || opened.id === source.id) {
        throw new Error('Opening the reference was not confirmed.');
    }
}
