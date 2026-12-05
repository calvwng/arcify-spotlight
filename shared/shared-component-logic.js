import { namedBrowserPageResult } from './named-browser-pages.js';
import { isTransientActionResult } from './arcify-transient-actions-protocol.js';
/**
 * Shared Component Logic - Common functionality between overlay.js and popup.js
 * 
 * Purpose: Eliminate code duplication by extracting shared spotlight UI logic
 * Key Functions: Result combination, display updates, result rendering, event handling patterns
 * Architecture: Stateless utility functions that can be used by both overlay and popup contexts
 * 
 * Critical Notes:
 * - Functions are designed to work with both content script (overlay) and popup contexts
 * - Uses dependency injection pattern to avoid tight coupling to specific implementations
 * - Memory optimized using the SearchResult object pool for temporary objects
 * - Compatible with both ES6 modules (popup) and bundled IIFE (overlay)
 */

import { SpotlightUtils } from './ui-utilities.js';
import { ResultType } from './search-types.js';
import { isSplitActionResult } from './arcify-split-actions-protocol.js';
import { isArchiveResult } from './arcify-archive-actions-protocol.js';
import { isTabActionResult } from './arcify-tab-actions-protocol.js';
import { isSpaceActionResult } from './arcify-space-actions-protocol.js';
import { resultIdentity } from './selection-manager.js';

export const isActionResult = result => result?.type === 'bookmark-folder-action' || result?.type === 'spotlight-settings-action' || isTransientActionResult(result) || isSplitActionResult(result) || isArchiveResult(result) || isTabActionResult(result) || isSpaceActionResult(result) || result?.type === 'arcify-sidebar-command' ||
    (result?.type === 'arcify-space' && result.metadata?.arcifyBridge?.kind === 'space');

const actionMatchScore = result => Number.isFinite(result.metadata?.matchScore)
    ? result.metadata.matchScore : 0;

export class SharedSpotlightLogic {

    /**
     * Combine instant and async suggestions with deduplication
     * @param {Object} instantSuggestion - The instant suggestion object (may be null)
     * @param {Array} asyncSuggestions - Array of async suggestion results
     * @returns {Array} Combined and deduplicated results
     */
    static combineResults(instantSuggestion, asyncSuggestions, { actions = [], query = '', preferredAction = null } = {}) {
        const combined = [];

        // Add instant suggestion first (if exists)
        const bookmarkRepresentsInstant = instantSuggestion?.type === ResultType.URL_SUGGESTION &&
            asyncSuggestions.some(result => result.metadata?.bookmarkFallback && result.url === instantSuggestion.url);
        if (instantSuggestion && !bookmarkRepresentsInstant) {
            combined.push(instantSuggestion);
        }

        // Add async suggestions, filtering out duplicates of the instant suggestion
        for (const asyncResult of asyncSuggestions) {
            const isDuplicate = !asyncResult.metadata?.arcifyBridge && !asyncResult.metadata?.bookmarkFallback && instantSuggestion && SpotlightUtils.areResultsDuplicate(instantSuggestion, asyncResult);
            if (!isDuplicate) {
                combined.push(asyncResult);
            }
        }

        combined.push(...actions);
        // A complete URL keeps its normal primary action. Little Arc is an
        // explicit secondary choice, ahead of unrelated async suggestions.
        if (instantSuggestion?.type === ResultType.URL_SUGGESTION && combined[0] === instantSuggestion && combined.some(isTransientActionResult)) {
            return [instantSuggestion, ...combined.filter(isTransientActionResult),
                ...combined.slice(1).filter(result => !isTransientActionResult(result))];
        }

        // Commands are matched before reaching this renderer. Promote only these
        // explicit action types, keeping web search and all navigation results.
        // URL input and empty-query defaults retain their established ordering.
        if (query.trim() && instantSuggestion?.type === ResultType.SEARCH_QUERY) {
            const matchedActions = combined.filter(isActionResult)
                // Folder-name discovery must not displace an already matched command:
                // 'open Arcify' still opens the sidebar, not its bookmark root.
                // 'open Areas' remains folder-first when no command matches.
                .sort((a, b) => {
                    const folderCandidate = result => result.type === 'bookmark-folder-action' ? 1 : 0;
                    return folderCandidate(a) - folderCandidate(b) || actionMatchScore(b) - actionMatchScore(a);
                });
            // Reserve the explicit "browser <page>" namespace only. Keep the
            // ordinary search, saved folders and existing tabs as separate choices.
            const page = namedBrowserPageResult(query);
            return [...(page ? [page] : []), ...matchedActions, ...combined.filter(result => !isActionResult(result))];
        }
        if (preferredAction && combined.includes(preferredAction) && isActionResult(preferredAction)) {
            return [preferredAction, ...combined.filter(result => result !== preferredAction)];
        }
        return combined;
    }

    /**
     * Generate HTML for results list
     * @param {Array} results - Array of search results to render
     * @param {string} mode - Spotlight mode ('current-tab' or 'new-tab')
     * @param {string|null} activeGroupName - Active tab group name for Arcify context
     * @returns {string} HTML string for the results
     */
    static generateResultsHTML(results, mode, activeGroupName = null) {
        if (!results || results.length === 0) {
            return '<div class="arcify-spotlight-empty">Start typing to search tabs, bookmarks, and history</div>';
        }

        return results.map((result, index) => {
            const formatted = SpotlightUtils.formatResult(result, mode, activeGroupName);
            const isSelected = index === 0; // First result is always selected by default
            const chipHtml = SpotlightUtils.generateSpaceChipHTML(result);
            const favoriteIdentity = result.type === ResultType.SAVED_FAVORITE && result.metadata?.arcifyBridge?.kind === 'favorite'
                ? ` data-favorite-id="${SpotlightUtils.escapeHtml(result.metadata.arcifyBridge.favoriteId)}"` : '';

            const archiveIdentity = isArchiveResult(result)
                ? ` data-archive-command="${SpotlightUtils.escapeHtml(result.metadata.archiveAction.command)}"${result.metadata.archiveAction.entryId === null ? '' : ` data-archive-entry-id="${SpotlightUtils.escapeHtml(result.metadata.archiveAction.entryId)}"`}` : '';

            // If chip exists, wrap URL text in span for flex layout; otherwise keep as text node
            const urlContent = formatted.subtitle
                ? (chipHtml
                    ? `<span class="arcify-spotlight-result-url-text">${SpotlightUtils.escapeHtml(formatted.subtitle)}</span>${SpotlightUtils.formatDebugInfo(result)}${chipHtml}`
                    : `${SpotlightUtils.escapeHtml(formatted.subtitle)}${SpotlightUtils.formatDebugInfo(result)}`)
                : '';

            return `
                <button class="arcify-spotlight-result-item ${isSelected ? 'selected' : ''}"
                        data-index="${index}"
                        data-result-type="${SpotlightUtils.escapeHtml(result.type)}"${favoriteIdentity}${archiveIdentity}
                        data-testid="spotlight-result">
                    <img class="arcify-spotlight-result-favicon"
                         src="${SpotlightUtils.getFaviconUrl(result)}"
                         alt="${isActionResult(result) ? '' : 'favicon'}"
                         data-fallback-icon="true">
                    <div class="arcify-spotlight-result-content">
                        <div class="arcify-spotlight-result-title">${SpotlightUtils.escapeHtml(formatted.title)}</div>
                        <div class="arcify-spotlight-result-url">${urlContent}</div>
                    </div>
                    <div class="arcify-spotlight-result-action">${SpotlightUtils.escapeHtml(formatted.action)}</div>
                </button>
            `;
        }).join('');
    }

    /**
     * Replace results without losing keyboard focus to a removed button.
     * @param {HTMLElement} resultsContainer - The results container element
     * @param {Array} currentResults - Current results array
     * @param {Array} newResults - New results to display
     * @param {string} mode - Spotlight mode
     * @param {string|null} activeGroupName - Active tab group name for Arcify context
     * @param {HTMLElement|null} focusFallback - Safe input when the focused choice disappears
     * @returns {boolean} Whether an owned, focused result disappeared or became ambiguous
     */
    static updateResultsDisplay(resultsContainer, currentResults, newResults, mode, activeGroupName = null, focusFallback = null) {
        const document = resultsContainer.ownerDocument;
        const focused = document.activeElement;
        // activeElement can retain a result after focus leaves an iframe/browser.
        // Only restore focus that this live document and result list actually own.
        const ownsFocus = document.hasFocus() && resultsContainer.contains(focused) &&
            focused.matches('.arcify-spotlight-result-item');
        const identity = ownsFocus ? resultIdentity(currentResults[Number(focused.dataset.index)]) : null;
        const matches = identity === null ? [] : newResults.flatMap((result, index) => resultIdentity(result) === identity ? [index] : []);
        const replacementIndex = matches.length === 1 ? matches[0] : -1;
        const html = SharedSpotlightLogic.generateResultsHTML(newResults, mode, activeGroupName);
        resultsContainer.innerHTML = html;

        // Setup favicon error handling for new images
        SpotlightUtils.setupFaviconErrorHandling(resultsContainer);
        if (!ownsFocus) return false;
        const target = replacementIndex < 0 ? focusFallback : resultsContainer.querySelector(`[data-index="${replacementIndex}"]`);
        if (target?.isConnected && target.ownerDocument === document && !target.disabled && !target.closest('[inert], [hidden]')) {
            target.focus({ preventScroll: true });
        }
        return replacementIndex < 0;
    }

    /**
     * Setup keyboard handling with SelectionManager integration
     * @param {Object} selectionManager - SelectionManager instance for navigation
     * @param {Function} onEnter - Handler for enter key, receives selected result
     * @param {Function} onEscape - Handler for escape key
     * @param {boolean} skipContainerCheck - Skip container focus check (for popup mode)
     * @returns {Function} Event handler function for keydown events
     */
    static createKeyDownHandler(selectionManager, onEnter, onEscape, skipContainerCheck = true) {
        return (e) => {
            if (e.isComposing || e.keyCode === 229) return;
            // Let SelectionManager handle navigation keys first
            if (selectionManager.handleKeyDown(e, skipContainerCheck)) {
                return; // Event was handled by selection manager
            }

            // Handle additional keys not covered by selection manager
            switch (e.key) {
                case 'Enter':
                    if (onEnter) {
                        e.preventDefault();
                        e.stopPropagation();
                        const selected = selectionManager.getSelectedResult();
                        if (selected) {
                            onEnter(selected, e);
                        }
                    }
                    break;

                case 'Escape':
                    if (onEscape) {
                        e.preventDefault();
                        e.stopPropagation();
                        onEscape(e);
                    }
                    break;
            }
        };
    }

    /**
     * Setup common result click handling with event delegation
     * @param {HTMLElement} resultsContainer - Container element for results
     * @param {Function} onResultClick - Handler for result clicks, receives (result, index)
     * @param {Function} getCurrentResults - Function that returns current results array
     */
    static setupResultClickHandling(resultsContainer, onResultClick, getCurrentResults) {
        // Use event delegation for better performance
        resultsContainer.addEventListener('click', (e) => {
            const item = e.target.closest('.arcify-spotlight-result-item');
            if (item) {
                const currentResults = getCurrentResults();
                if (currentResults) {
                    const index = parseInt(item.dataset.index);
                    const result = currentResults[index];
                    if (result && onResultClick) {
                        onResultClick(result, index, e);
                    }
                }
            }
        });
    }


    /**
     * Handle input events with debouncing
     * @param {Function} onInstantUpdate - Handler for instant suggestions (no debounce)
     * @param {Function} onAsyncUpdate - Handler for async suggestions (debounced)
     * @param {number} debounceDelay - Debounce delay in ms (default: 150)
     * @returns {Function} Input event handler
     */
    static createInputHandler(onInstantUpdate, onAsyncUpdate, debounceDelay = 150) {
        let debounceTimeout = null;

        const handler = (e) => {
            // Clear previous debounced call
            if (debounceTimeout) {
                clearTimeout(debounceTimeout);
            }

            // Call instant update immediately
            if (onInstantUpdate) {
                onInstantUpdate(e);
            }

            // Debounce async update
            if (onAsyncUpdate) {
                debounceTimeout = setTimeout(() => {
                    debounceTimeout = null;
                    onAsyncUpdate(e);
                }, debounceDelay);
            }
        };
        handler.cancel = () => {
            clearTimeout(debounceTimeout);
            debounceTimeout = null;
        };
        return handler;
    }
}
