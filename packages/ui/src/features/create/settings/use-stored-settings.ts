import { usePersistedState } from '../../../lib/persisted-state'
import { defaultModeSettings } from './reconcile'
import { composerSettingsSchema, COMPOSER_SETTINGS_KEY, type ComposerSettings } from './schema'

const FRESH: ComposerSettings = {
    image: defaultModeSettings('image'),
    video: defaultModeSettings('video'),
    recentModelIds: [],
    lastPrompt: '',
}

/** What the composer remembers between launches, shared by every bar. */
export function useStoredSettings() {
    return usePersistedState(COMPOSER_SETTINGS_KEY, composerSettingsSchema, FRESH)
}
