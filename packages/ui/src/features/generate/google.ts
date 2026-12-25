import { decodeBase64Blob, encodeBase64 } from './base64'
import { GenerationError, moderationError } from './errors'
import { postGoogle } from './google-api'
import type { EngineRequest } from './request'
import { fanOut } from './shared'

/**
 * Google's image models. The older Nano Banana ones answer on
 * `generateContent`, the newer ones on Interactions.
 */

const WIRE_MODEL_IDS: Readonly<Record<string, string>> = {
    'nano-banana-pro': 'gemini-3-pro-image',
    'nano-banana-2': 'gemini-3.1-flash-image',
    'nano-banana-2-lite': 'gemini-3.1-flash-lite-image',
    'nano-banana': 'gemini-2.5-flash-image',
}

/** Models that render one fixed 1K size, so an `imageSize` has nothing to
 * pick and is best left unsent. */
const FIXED_SIZE_MODELS = new Set(['nano-banana', 'nano-banana-2-lite'])

interface InlinePart {
    readonly inlineData?: { readonly mimeType?: string; readonly data?: string }
}

interface GenerateContentResponse {
    readonly candidates?: readonly {
        readonly content?: { readonly parts?: readonly InlinePart[] }
    }[]
    readonly promptFeedback?: { readonly blockReason?: string }
}

/** All the image parts of a response; Gemini interleaves thinking text. */
function imagesOf(body: GenerateContentResponse): Blob[] {
    const parts = body.candidates?.[0]?.content?.parts ?? []

    return parts
        .map((part) => part.inlineData)
        .filter(
            (data): data is { mimeType?: string; data: string } =>
                typeof data?.data === 'string' && data.data !== '',
        )
        .map((data) => decodeBase64Blob(data.data, data.mimeType ?? 'image/png'))
}

function referenceParts(references: readonly File[]): Promise<InlinePart[]> {
    return Promise.all(
        references.map(async (file) => ({
            inlineData: {
                mimeType: file.type === '' ? 'image/png' : file.type,
                data: await encodeBase64(file),
            },
        })),
    )
}

/** One `generateContent` call — the API renders exactly one image per call. */
async function generateOneImage(request: EngineRequest): Promise<Blob> {
    const model = WIRE_MODEL_IDS[request.modelId] ?? request.modelId
    const sized = !FIXED_SIZE_MODELS.has(request.modelId)

    const body = (await postGoogle(request, `models/${model}:generateContent`, {
        contents: [
            { parts: [{ text: request.prompt }, ...(await referenceParts(request.references))] },
        ],
        generationConfig: {
            responseModalities: ['TEXT', 'IMAGE'],
            imageConfig: {
                aspectRatio: request.ratio,
                ...(sized ? { imageSize: request.resolution } : {}),
            },
        },
    })) as GenerateContentResponse | null
    const [image] = imagesOf(body ?? {})

    if (image === undefined) {
        throw body?.promptFeedback?.blockReason === undefined
            ? new GenerationError('Google returned no picture for this prompt.')
            : moderationError('Google')
    }

    return image
}

interface ImageInteraction {
    readonly steps?: readonly {
        readonly content?: readonly {
            readonly type?: string
            readonly data?: string
            readonly mime_type?: string
        }[]
    }[]
}

/** Nano Banana 2.1 and 3 use Interactions rather than generateContent. */
const INTERACTION_MODEL_IDS: Readonly<Record<string, string>> = {
    'nano-banana-3': 'gemini-nano-banana-3',
    'nano-banana-2-1': 'gemini-nano-banana-2.1',
}

async function generateInteractionImage(request: EngineRequest, model: string): Promise<Blob> {
    const images = await Promise.all(
        request.references.map(async (file) => ({
            type: 'image',
            mime_type: file.type || 'image/png',
            data: await encodeBase64(file),
        })),
    )
    const body = (await postGoogle(request, 'interactions', {
        model,
        input: [...images, { type: 'text', text: request.prompt }],
        response_format: {
            type: 'image',
            mime_type: 'image/png',
            aspect_ratio: request.ratio,
            image_size: request.resolution,
        },
    })) as ImageInteraction | null
    const image = body?.steps
        ?.flatMap((step) => step.content ?? [])
        .find((part) => part.type === 'image' && part.data)
    if (!image?.data) throw new GenerationError('Google returned no picture for this prompt.')
    return decodeBase64Blob(image.data, image.mime_type ?? 'image/png')
}

export function generateGoogleImages(request: EngineRequest): Promise<Blob[]> {
    // One image per API call, so a multi-image run is parallel calls.
    const interactionModel = INTERACTION_MODEL_IDS[request.modelId]
    return fanOut(request, (one) =>
        interactionModel === undefined
            ? generateOneImage(one)
            : generateInteractionImage(one, interactionModel),
    )
}
