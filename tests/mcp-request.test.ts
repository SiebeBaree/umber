import { expect, test, vi } from 'vitest'

import { PROVIDER_IDS, VIDEO_MODELS } from '../packages/ui/src/features/create/catalog'
import type {
    GenerationRequest,
    ImageRequest,
    ReferenceImage,
    VideoRequest,
} from '../packages/ui/src/features/mcp/contract'
import { parseRequest } from '../packages/ui/src/features/mcp/request'

/** How the pictures an agent sends along are checked and turned into the composer's own input. */

const image: ImageRequest = {
    kind: 'image',
    model: 'gpt-image-2.5-flare',
    prompt: 'A blue vase',
    count: 1,
    references: [],
}
const video: VideoRequest = {
    kind: 'video',
    model: 'happywan',
    prompt: 'A vase turning slowly',
    references: [],
}
const frame: ReferenceImage = {
    name: 'frame.png',
    mediaType: 'image/png',
    bytes: new TextEncoder().encode('image'),
}

function parse(request: GenerationRequest) {
    return parseRequest(request, new Set(PROVIDER_IDS))
}

test('references use the same files and first-image ratio rules as the composer', async () => {
    const close = vi.fn()
    vi.stubGlobal(
        'createImageBitmap',
        vi.fn(() => Promise.resolve({ width: 1200, height: 800, close })),
    )
    const input = await parse({ ...image, aspectRatio: 'first-image', references: [frame] })
    expect(input.settings.aspectRatio).toBe('3:2')
    expect(input.references[0]).toBeInstanceOf(File)
    expect(input.references[0]).toMatchObject({ name: 'frame.png', type: 'image/png', size: 5 })
    expect(close).toHaveBeenCalledOnce()
    vi.unstubAllGlobals()
})

test('video references reach the most generous model cap', async () => {
    const references = Array.from({ length: 50 }, () => frame)
    expect((await parse({ ...video, references })).references).toHaveLength(50)
})

test('a frame is refused by name on a model that has no slot for it', async () => {
    await expect(parse({ ...video, model: 'muse-video-2', firstFrame: frame })).rejects.toThrow(
        'Muse Video 2 takes no first frame',
    )

    const startsOnly = VIDEO_MODELS.find(
        ({ assets }) => assets.firstFrame !== false && !assets.lastFrame,
    )
    if (startsOnly === undefined) throw new Error('No video model without an end frame')
    await expect(
        parse({ ...video, model: startsOnly.id, firstFrame: frame, lastFrame: frame }),
    ).rejects.toThrow(`${startsOnly.name} takes no last frame`)
})
