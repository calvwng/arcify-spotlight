import { namedFocusReferenceEntry } from './space-focus-query.js';
import { namedBrowserPageReferenceEntries } from './named-browser-pages.js';
import { ACTION_DEFINITIONS } from './arcify-space-actions-ui.js';
import { TAB_ACTION_DEFINITIONS, tabActionDefinition } from './arcify-tab-actions-ui.js';
import { SPLIT_ACTION_DEFINITIONS } from './arcify-split-actions-ui.js';
import { TRANSIENT_ACTION_DEFINITION } from './arcify-transient-actions-ui.js';
import { archiveActionDefinition } from './arcify-archive-actions-ui.js';
import { COMMAND_REFERENCE_DEFINITION, SETTINGS_DEFINITION } from './spotlight-settings-action.js';
import { SpotlightUtils } from './ui-utilities.js';

const row = (definition, query = definition.title, note = definition.subtitle) => ({ query, title: definition.title, note });
/**
 * Static capability guide, not a live availability check. Reuse the names and
 * summaries from the same renderer definitions that present commands at runtime.
 * Only dynamic named entries and natural-search examples need placeholder text.
 */
export function commandReferenceGroups() {
    return [
        { heading: 'Works without Arcify pairing', caveat: 'Search stays available even when a command matches. Browser restrictions can affect overlay availability.',
            commands: [
                { query: 'Tab, saved link, or URL words', title: 'Search', note: 'Find ordinary tabs, bookmarks, history, and web results.' },
                { query: 'browse [folder name]', title: 'Browse a bookmark folder', note: 'Choose a matching folder; enter a nested folder or manage it without bulk-opening.' },
                row(SETTINGS_DEFINITION), row(COMMAND_REFERENCE_DEFINITION),
                ...namedBrowserPageReferenceEntries()
            ] },
        { heading: 'Paired Arcify workspace', caveat: 'Only when both extensions are connected and the peer supports the action. A helper does not represent the prior content tab.',
            commands: [
                row(SpotlightUtils.formatResult({ type: 'arcify-sidebar-command' })),
                row(ACTION_DEFINITIONS.openSettings), row(ACTION_DEFINITIONS.switchSpace),
                row(ACTION_DEFINITIONS.createSpaceFolder),
                namedFocusReferenceEntry(),
                { query: '[Space name]', title: 'Find a Space or its saved content', note: 'Select the matching Space result to switch to it; a duplicate name can have multiple results.' },
            ] },
        { heading: 'Exact current-tab actions', caveat: 'Use Spotlight on the relevant live tab. Availability depends on Today vs. saved pin, peer support, ownership, and browser state.',
            commands: [
                row(ACTION_DEFINITIONS.moveCurrentTodayTab), row(ACTION_DEFINITIONS.pinCurrentTab), row(ACTION_DEFINITIONS.removeCurrentPin),
                row(TAB_ACTION_DEFINITIONS.renameCurrentTab), row(tabActionDefinition('renameCurrentTab', { tab: { section: 'saved' } })),
                row(TAB_ACTION_DEFINITIONS.editCurrentPinUrl), row(TAB_ACTION_DEFINITIONS.duplicateCurrentTab), row(TAB_ACTION_DEFINITIONS.copyCurrentLink),
                row(TAB_ACTION_DEFINITIONS.setCurrentTabMuted), row(tabActionDefinition('setCurrentTabMuted', { tab: { muted: true } }))
            ] },
        { heading: 'Archive and Split View', caveat: 'Requires matching paired features. Split actions also need a compatible browser and eligible tabs.',
            commands: [
                row(archiveActionDefinition({ metadata: { archiveAction: { command: 'openArchive' } } })),
                { query: 'reopen [words from tab title]', title: 'Reopen an archived tab', note: 'Choose an exact archived entry in its original Space.' },
                ...Object.values(SPLIT_ACTION_DEFINITIONS).map(definition => row(definition))
            ] },
        { heading: 'Little Arc', caveat: 'Requires the supported paired temporary-window flow; no guesses about source or destination.',
            commands: [row(TRANSIENT_ACTION_DEFINITION, 'Little Arc example.com')]
        },
    ];
}
export const SHORTCUT_NAMES = {
    toggleSpotlight: 'Edit the current tab’s URL',
    toggleSpotlightNewTab: 'Open Spotlight for a new tab',
};
