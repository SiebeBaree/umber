import { randomUUID } from 'node:crypto'

import type { GenerationRequest } from '@umber/ui/mcp'
import { z } from 'zod'

import { readImages } from './files'

/** What the tools accept, and how that becomes the requests Umber runs. */

const imagePath = z
    .string()
    .describe('Absolute path of a PNG, JPEG or WebP file on this computer, at most 10 MiB')

const model = z.string().min(1).describe('Exact model id from list_models')
const prompt = z.string().max(32_000).regex(/\S/u, 'Write a prompt')
const references = z
    .array(imagePath)
    .default([])
    .describe('Images to edit or follow, within the references limit of the model')
const resolution = z.string().optional().describe('One of the resolutions of the model, such as 1K')

/** Only on the tools that make something. An estimate has nothing to save. */
const saveTo = {
    saveTo: z
        .string()
        .optional()
        .describe(
            "Absolute path of a folder that exists, or of a file in one, such as /Users/me/site/public/hero.png. Umber saves the results there instead of in its own folder. It has to be inside the user's home folder and not in a hidden folder. Umber never overwrites a file. It adds a number to a name that is taken and uses the ending that fits the file, so read the path in the result.",
        ),
}

export const imageInput = z.strictObject({
    model,
    prompt,
    resolution,
    references,
    aspectRatio: z
        .string()
        .optional()
        .describe('One of the aspectRatios of the model, or first-image to match references[0]'),
    quality: z.string().optional().describe('One of the qualities of the model, if it has any'),
    count: z.number().int().min(1).max(4).default(1),
})

export const videoInput = z.strictObject({
    model,
    prompt,
    resolution,
    references,
    aspectRatio: z.string().optional().describe('One of the aspectRatios of the model'),
    durationSeconds: z.number().positive().optional().describe('One of the durations of the model'),
    firstFrame: imagePath.optional().describe('Absolute path of the image the clip starts from'),
    lastFrame: imagePath
        .optional()
        .describe('Absolute path of the image the clip ends on. Needs firstFrame.'),
})

export const newImageInput = imageInput.extend(saveTo)
export const newVideoInput = videoInput.extend(saveTo)

export const compareInput = z.strictObject({
    models: z
        .array(model)
        .min(2)
        .max(4)
        .refine((ids) => new Set(ids).size === ids.length, 'Name each model once')
        .describe('Two to four different image model ids from list_models'),
    prompt,
    references,
    aspectRatio: z
        .string()
        .optional()
        .describe('One of the aspectRatios that every one of these models lists'),
})

export async function imageRequest(input: z.output<typeof imageInput>): Promise<GenerationRequest> {
    return { ...input, kind: 'image', references: await readImages(input.references) }
}

export async function videoRequest({
    firstFrame,
    lastFrame,
    references: paths,
    ...input
}: z.output<typeof videoInput>): Promise<GenerationRequest> {
    // The frames are read with the references, so one size limit covers them all.
    const frames = [firstFrame, lastFrame].filter((path) => path !== undefined)
    const images = await readImages([...frames, ...paths])
    return {
        ...input,
        kind: 'video',
        firstFrame: firstFrame === undefined ? undefined : images[0],
        lastFrame: lastFrame === undefined ? undefined : images[frames.length - 1],
        references: images.slice(frames.length),
    }
}

/** One image per model, tied together so Umber shows them side by side. */
export async function compareRequests({
    models,
    references: paths,
    ...input
}: z.output<typeof compareInput>): Promise<readonly GenerationRequest[]> {
    const images = await readImages(paths)
    const runId = randomUUID()
    const now = Date.now()
    return models.map((id, at) => ({
        ...input,
        kind: 'image',
        model: id,
        count: 1,
        references: images,
        runId,
        // The gallery has the newest first.
        askedAt: now - at,
    }))
}
