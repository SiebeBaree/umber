import { bestOffer, findModel, isImageModel, type ImageModel } from '../create/catalog'
import type { ModeSettings } from '../create/settings/schema'
import { getCreation } from '../gallery/creations-db'
import type { Creation } from '../gallery/records'
import type { StartInput } from '../generate/job'
import { rootOf } from './place'

/** The file behind a creation, which one that could not be stored only has at its URL. */
export async function fileOf({ id, url }: Creation): Promise<File> {
    const blob = (await getCreation(id))?.image ?? (await (await fetch(url)).blob())

    return new File([blob], id, { type: blob.type })
}

/** The frame a clip stands at, as a picture. The clip stops there. */
export async function frameOf(clip: HTMLVideoElement): Promise<File> {
    clip.pause()

    if (clip.readyState < clip.HAVE_CURRENT_DATA) {
        await new Promise((resolve) => {
            clip.addEventListener('loadeddata', resolve, { once: true })
        })
    }

    const canvas = document.createElement('canvas')
    canvas.width = clip.videoWidth
    canvas.height = clip.videoHeight
    canvas.getContext('2d')?.drawImage(clip, 0, 0)

    return await new Promise((resolve, reject) => {
        canvas.toBlob((frame) => {
            if (frame === null) {
                reject(new Error('The frame could not be drawn.'))
            } else {
                resolve(new File([frame], 'frame.png', { type: frame.type }))
            }
        }, 'image/png')
    })
}

/**
 * What a creation was made with, as far as it is known. A model that is gone
 * and the tools are left out, which leaves the composer on a model of its own.
 */
export function settingsOf({
    durationSeconds,
    kind,
    modelId,
    quality,
    ratio,
    resolution,
}: Creation): Partial<ModeSettings> {
    return {
        ...(findModel(kind, modelId) === undefined ? {} : { modelId }),
        aspectRatio: ratio,
        ...(resolution ? { resolution } : {}),
        ...(quality ? { quality } : {}),
        ...(durationSeconds === undefined ? {} : { durationSeconds }),
    }
}

/**
 * Where an edit starts: one picture, on the settings the last one was made with.
 * A shape that is not on the model's list was taken from a picture, so it is
 * taken from this one again.
 */
export function editSettingsOf(creation: Creation): Partial<ModeSettings> {
    const model = findModel(creation.kind, creation.modelId)
    const free =
        model !== undefined &&
        isImageModel(model) &&
        model.references.max > 0 &&
        !model.aspectRatios.includes(creation.ratio)

    return {
        ...settingsOf(creation),
        ...(free ? { aspectRatio: 'first-image' } : {}),
        outputCount: 1,
    }
}

/** A tool has nothing to choose. The picture brings its own shape. */
export function toolSettings(tool: ImageModel, { ratio }: Creation): ModeSettings {
    return {
        modelId: tool.id,
        aspectRatio: ratio,
        resolution: '',
        quality: '',
        outputCount: 1,
        durationSeconds: 0,
    }
}

/** Upscaling a picture or taking its background away: a run like any other, whose result is its next version. */
export function toolRun(
    tool: ImageModel,
    creation: Creation,
    file: File,
    version: number,
    connected: ReadonlySet<string>,
): StartInput {
    return {
        ...bestOffer(tool, connected),
        // The words the picture is still about, so a search finds the result too.
        prompt: creation.prompt,
        settings: toolSettings(tool, creation),
        references: [file],
        parentId: creation.id,
        rootId: rootOf(creation),
        version,
    }
}
