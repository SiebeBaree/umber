import {
    defaultModel,
    durationOptions,
    findModel,
    isImageModel,
    MODELS_BY_MODE,
    offerFor,
    PICKS,
    type GenerationMode,
    type Model,
} from '../catalog'
import type { ModeSettings, RunSettings, StoredSettings } from './schema'

/** Keeps a remembered choice when the model still offers it, otherwise the model's first option. */
function keepOrReset<Option extends string>(
    remembered: string,
    supported: readonly [Option, ...Option[]],
): Option {
    return supported.find((option) => option === remembered) ?? supported[0]
}

/** The clip length nearest the remembered one, so switching models loses as little as possible. */
function nearestDuration(remembered: number, options: readonly number[]): number {
    return options.reduce(
        (best, option) =>
            Math.abs(option - remembered) < Math.abs(best - remembered) ? option : best,
        options[0] ?? remembered,
    )
}

/**
 * Forces a set of remembered settings to be valid for `model`.
 *
 * This is the single rule behind "remember what I picked, unless the model I
 * just switched to cannot do it" — anything the new model supports is kept, and
 * anything it does not falls back to that model's own default rather than
 * silently sending an unsupported request.
 */
export function reconcileToModel(settings: StoredSettings, model: Model): ModeSettings {
    const aspectRatio =
        settings.aspectRatio === 'first-image' && isImageModel(model) && model.references.max > 0
            ? 'first-image'
            : keepOrReset(settings.aspectRatio, model.aspectRatios)
    const resolution = keepOrReset(settings.resolution, model.resolutions)

    if (isImageModel(model)) {
        return {
            modelId: model.id,
            aspectRatio,
            resolution,
            // A model without tiers keeps the remembered tier dormant, so it
            // survives a round trip through such a model unchanged.
            quality:
                model.quality === undefined
                    ? settings.quality
                    : keepOrReset(settings.quality, model.quality.options),
            outputCount: Math.min(settings.outputCount, model.maxOutputs),
            durationSeconds: settings.durationSeconds,
        }
    }

    return {
        modelId: model.id,
        aspectRatio,
        resolution,
        quality: settings.quality,
        outputCount: settings.outputCount,
        durationSeconds: nearestDuration(
            settings.durationSeconds,
            durationOptions(model.durations),
        ),
    }
}

/** Resolves a remembered model id, falling back to the mode's default model. */
function resolveModel(mode: GenerationMode, modelId: string): Model {
    return findModel(mode, modelId) ?? defaultModel(mode)
}

/**
 * The model to work with: the chosen one, unless the connected keys run other
 * models and not that one. Then it is the first pick they do run, or their
 * newest model, because a model that works beats a remembered one that cannot.
 * The choice itself stays stored, so it is back the moment its key is.
 */
export function modelFor(
    mode: GenerationMode,
    modelId: string,
    connected: ReadonlySet<string>,
    fits: (model: Model) => boolean = () => true,
): Model {
    const chosen = resolveModel(mode, modelId)
    const runs = (model: Model) =>
        fits(model) && (connected.size === 0 || offerFor(model, connected) !== undefined)

    if (runs(chosen)) {
        return chosen
    }

    const picks = PICKS[mode].ids.flatMap((id) => findModel(mode, id) ?? [])
    const newest = MODELS_BY_MODE[mode].toSorted((a, b) => b.releasedOn.localeCompare(a.releasedOn))

    return [...picks, ...newest].find((model) => runs(model)) ?? chosen
}

/** What a model starts on while nobody has chosen anything. */
export function defaultSettingsFor(model: Model): RunSettings {
    const { aspectRatios, resolutions } = model

    return {
        ...reconcileToModel(
            {
                modelId: model.id,
                aspectRatio: aspectRatios[0],
                resolution: resolutions[0],
                // The balanced tier, not the cheapest: a first render should look
                // like the model's work, and the price is shown before it runs.
                quality: 'medium',
                outputCount: 1,
                durationSeconds: isImageModel(model)
                    ? 5
                    : (durationOptions(model.durations)[0] ?? 5),
            },
            model,
        ),
        aspectRatio: aspectRatios[0],
    }
}

/** A mode's settings from scratch, used on first launch and as the parse fallback. */
export function defaultModeSettings(mode: GenerationMode): ModeSettings {
    return defaultSettingsFor(defaultModel(mode))
}
