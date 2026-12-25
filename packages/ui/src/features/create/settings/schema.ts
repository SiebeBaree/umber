import { z } from 'zod'

import { MOST_OUTPUTS, type AspectRatio, type GenerationMode } from '../catalog'

/**
 * What the composer remembers between launches.
 *
 * Every field is stored as a plain string or number rather than a union of the
 * catalog's literals: a saved value has to survive the catalog changing under
 * it, and `reconcile` is what turns it back into something the current model
 * actually supports.
 */
const modeSettingsSchema = z.object({
    modelId: z.string(),
    aspectRatio: z.string(),
    resolution: z.string(),
    /** Render-effort tier. Only meaningful for models that price by quality. */
    quality: z.string().default('medium'),
    /** Images per run. Only meaningful for image models. */
    outputCount: z.number().int().min(1).max(MOST_OUTPUTS),
    /** Clip length in seconds. Only meaningful for video models. */
    durationSeconds: z.number().int().positive(),
})

/** The choices for one mode as they were remembered, which the model of today may not know. */
export type StoredSettings = z.output<typeof modeSettingsSchema>

/** What to make a picture with, and what to make a video with. */
export type Choices = Readonly<Record<GenerationMode, StoredSettings>>

/** The same choices once they fit their model. */
export interface ModeSettings extends StoredSettings {
    /** One of the model's own shapes, or that of the first picture that goes along. */
    aspectRatio: AspectRatio | 'first-image'
}

/** What a run is started with, when the shape of that picture is known. */
export interface RunSettings extends ModeSettings {
    aspectRatio: AspectRatio
}

export const composerSettingsSchema = z.object({
    image: modeSettingsSchema,
    video: modeSettingsSchema,
    /** The last models something was sent to, most recent first. */
    recentModelIds: z.array(z.string()).default([]),
    /** What was last sent, for an empty prompt to bring back. */
    lastPrompt: z.string().default(''),
})

export type ComposerSettings = z.output<typeof composerSettingsSchema>

/** Bumped alongside a breaking change to the shape above, to drop stale entries. */
export const COMPOSER_SETTINGS_KEY = 'umber.composer.v1'
