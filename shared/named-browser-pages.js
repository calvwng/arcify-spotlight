import { ResultType } from './search-types.js';

// Native navigation only. Do not derive a destination from user text. These
// exact root pages already exist on both sides of the browser-page allowlist.
const pages = new Map([
    ['bookmarks', 'chrome://bookmarks/'],
    ['downloads', 'chrome://downloads/'],
    ['history', 'chrome://history/'],
    ['settings', 'chrome://settings/'],
    ['extensions', 'chrome://extensions/']
]);
const titleFor = name => `Open browser ${name}`;

// The reference uses the same names and fixed destinations as live matching.
export function namedBrowserPageReferenceEntries() {
    return Array.from(pages, ([name, destination]) => ({
        query: titleFor(name), title: titleFor(name), note: `Navigate to ${destination} using the current Spotlight mode.`
    }));
}
export function namedBrowserPageResult(query) {
    if (typeof query !== 'string') return null;
    const match = /^(?:open |show )?browser ([a-z]+)$/.exec(query.trim().toLowerCase());
    const destination = match && pages.get(match[1]);
    if (!destination) return null;
    return {
        type: ResultType.URL_SUGGESTION, title: titleFor(match[1]),
        url: destination, domain: '', favicon: null,
        metadata: { originalInput: query.trim() }
    };
}
