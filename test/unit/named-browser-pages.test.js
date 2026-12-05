import { describe, it, expect, vi } from 'vitest';
import { namedBrowserPageResult } from '../../shared/named-browser-pages.js';
import { normalizeBrowserPageUrl } from '../../shared/browser-page-url.js';
import { AutocompleteProvider } from '../../shared/data-providers/autocomplete-provider.js';

describe('explicit named browser pages', () => {
    for (const name of ['downloads', 'bookmarks', 'history', 'settings', 'extensions']) {
        it('routes only to the already supported native ' + name + ' root', async () => {
            const provider = new AutocompleteProvider();
            const suggestions = vi.spyOn(provider, 'fetchAutocompleteSuggestions');
            for (const query of ['browser ' + name, 'open browser ' + name, ' Show Browser ' + name + ' ']) {
                const result = namedBrowserPageResult(query);
                expect(result).toMatchObject({ type: 'url-suggestion', title: 'Open browser ' + name, url: 'chrome://' + name + '/' });
                expect(normalizeBrowserPageUrl(result.url)).toBe(result.url);
                expect(await provider.getAutocompleteSuggestions(query)).toEqual([]);
            }
            expect(suggestions).not.toHaveBeenCalled();
        });
    }
    it.each(['', 'settings', 'open history', 'Spotlight settings', 'Arcify settings', 'open browser',
        'extensions', 'manage extensions', 'browser extensions/shortcuts', 'browser extension', 'browser settings documentation', 'browser settings/privacy', 'browser quit', 'open browser bookmarks?x=1',
        'https://browser.test/settings', 'chrome://settings/', 'browser history\nextra'])('does not capture %s', query => {
        expect(namedBrowserPageResult(query)).toBeNull();
    });
});
