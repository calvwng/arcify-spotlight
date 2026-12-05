import { matchActionQuery, trustedActionGesture } from './arcify-space-actions-ui.js';

export const SETTINGS_RESULT_TYPE = 'spotlight-settings-action';
export const SETTINGS_DEFINITION = { title: 'Spotlight settings', subtitle: 'Appearance, Shift-click and connection preferences', action: 'Open settings', icon: 'settings' };
export const COMMAND_REFERENCE_DEFINITION = { title: 'Spotlight commands', subtitle: 'Command reference and assigned keyboard shortcuts', action: 'Open reference', icon: 'settings' };
export const settingsActionDefinition = result => result?.metadata?.localReference === true ? COMMAND_REFERENCE_DEFINITION : SETTINGS_DEFINITION;
export const isSettingsResult = result => result?.type === SETTINGS_RESULT_TYPE;
const TERMS = ['spotlight', 'settings', 'preferences', 'options', 'connection', 'pairing', 'connect', 'open', 'show', 'the'];
const FAILURE = 'Could not open Spotlight settings. Open Spotlight details in chrome://extensions.';
const TIMEOUT = 'Opening Spotlight settings was not confirmed. Check for an existing settings tab before trying again.';

/** Local options navigation; independent of Arcify pairing and tab/Space authority. */
export class SpotlightSettingsActionController {
    constructor({ api = chrome, showError = () => {}, showSuccess = () => {}, timeoutMs = 5000 } = {}) {
        Object.assign(this, { api, showError, showSuccess, timeoutMs });
        this.pending = false; this.disposed = false;
    }
    results(query = '') {
        if (this.disposed || !query.trim()) return [];
        if (/^(?:open |show )?spotlight (?:commands|command reference|shortcuts|help)$/i.test(query.trim())) {
            return [{ type: SETTINGS_RESULT_TYPE, title: COMMAND_REFERENCE_DEFINITION.title, url: '', domain: '', metadata: { matchScore: 1, localReference: true } }];
        }
        const matchScore = matchActionQuery(query, TERMS);
        return matchScore === null ? [] : [{ type: SETTINGS_RESULT_TYPE, title: SETTINGS_DEFINITION.title, url: '', domain: '', metadata: { matchScore } }];
    }
    invoke(result, event) {
        if (!isSettingsResult(result)) return false;
        if (this.disposed || this.pending || !trustedActionGesture(event)) return true;
        this.pending = true;
        this.operation = this.perform(result.metadata?.localReference === true);
        return true;
    }
    async perform(reference = false) {
        const failure = reference ? 'Could not open the Spotlight command reference. Open it from Spotlight settings.' : FAILURE;
        const timeout = reference ? 'Opening the command reference was not confirmed. Check for an existing reference tab before trying again.' : TIMEOUT;
        try {
            const response = await Promise.race([
                this.api.runtime.sendMessage({ action: reference ? 'spotlightOpenCommandReference' : 'arcifyBridgeOpenSettings' }),
                new Promise((_, reject) => { this.timer = setTimeout(() => reject(new Error(timeout)), this.timeoutMs); })
            ]);
            if (this.disposed) return;
            if (response?.success !== true) throw new Error(failure);
            this.showSuccess(reference ? 'Spotlight commands opened. This tab stays open.' : 'Spotlight settings opened. This tab stays open.');
        } catch (error) {
            if (!this.disposed) this.showError(error?.message === timeout ? timeout : failure);
        } finally { clearTimeout(this.timer); this.pending = false; }
    }
    dispose() { this.disposed = true; clearTimeout(this.timer); }
}
