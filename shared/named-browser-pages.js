import { ResultType } from './search-types.js';

// Native navigation only. Do not derive a destination from user text. These
// exact root pages already exist on both sides of the browser-page allowlist.
const pages = new Map([
    ['bookmarks', 'chrome://bookmarks/'],
    ['downloads', 'chrome://downloads/'],
    ['history', 'chrome://history/'],
    ['settings', 'chrome://settings/']
]);

export function namedBrowserPageResult(query) {
    if (typeof query !== 'string') return null;
    const match = /^(?:open |show )?browser (bookmarks|downloads|history|settings)$/.exec(query.trim().toLowerCase());
    if (!match) return null;
    return {
        type: ResultType.URL_SUGGESTION, title: `Open browser ${match[1]}`,
        url: pages.get(match[1]), domain: '', favicon: null,
        metadata: { originalInput: query.trim() }
    };
}
