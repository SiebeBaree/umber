// @vitest-environment node
import { beforeEach, expect, test, vi } from 'vitest'

import {
    assetCapabilitiesOf,
    IMAGE_MODELS,
    offersOf,
    VIDEO_MODELS,
    type Model,
} from '../packages/ui/src/features/create/catalog'
import { runGeneration } from '../packages/ui/src/features/generate/engine'
import type { EngineRequest } from '../packages/ui/src/features/generate/request'
import {
    listedImageBody,
    listedVideoBody,
} from '../packages/ui/src/features/generate/runway-listings'
import { httpFetch } from '../packages/ui/src/lib/http'
import { modelRequest, referenceImage } from './model-request'

vi.mock('../packages/ui/src/lib/http', () => ({ httpFetch: vi.fn() }))

beforeEach(() => {
    vi.mocked(httpFetch).mockReset()
})

const uri = expect.stringContaining('data:image/png;base64,')
const words = { promptText: 'A lighthouse', duration: 8 }

function video(overrides: Partial<EngineRequest> = {}): EngineRequest {
    return modelRequest('kling-3-0', { providerId: 'runway', quality: '', ...overrides })
}

test.each<[string, Partial<EngineRequest>, Record<string, unknown>]>([
    // Kling 3.0 is one Runway model per resolution, whichever of them is listed.
    [
        'kling3.0_standard',
        { ratio: '9:16', resolution: '1080p' },
        { model: 'kling3.0_pro', ratio: '1080:1920', audio: false },
    ],
    [
        'kling3.0_pro',
        { resolution: '4K', firstFrame: referenceImage() },
        { model: 'kling3.0_4k', promptImage: [{ uri, position: 'first' }], audio: false },
    ],
    [
        'klingO3_standard',
        { resolution: '720p', firstFrame: referenceImage(), references: [referenceImage()] },
        {
            model: 'klingO3_standard',
            promptImage: [{ uri, position: 'first' }],
            references: [{ uri }],
        },
    ],
    [
        'kling_4',
        { ratio: '21:9', resolution: '1080p', references: [referenceImage()] },
        { model: 'kling_4', ratio: '2200:940', references: [{ uri }] },
    ],
    [
        'kling_4_5',
        { resolution: '1080p', firstFrame: referenceImage(), lastFrame: referenceImage() },
        {
            model: 'kling_4_5',
            ratio: 'auto_1080p',
            promptImage: [
                { uri, position: 'first' },
                { uri, position: 'last' },
            ],
        },
    ],
    [
        'hailuo3',
        { ratio: '4:3', resolution: '2K' },
        { model: 'hailuo3', ratio: '4:3', resolution: '2k' },
    ],
    [
        'hailuo3_lite',
        { resolution: '768p', firstFrame: referenceImage() },
        {
            model: 'hailuo3_lite',
            ratio: 'adaptive',
            resolution: '768p',
            promptImage: [{ uri, position: 'first' }],
        },
    ],
    ['h3_max', { resolution: '480p' }, { model: 'h3_max', resolution: '480p' }],
    [
        'pixverse_v7',
        { resolution: '1080p', firstFrame: referenceImage() },
        {
            model: 'pixverse_v7',
            resolution: '1080p',
            promptImage: [{ uri, position: 'first' }],
        },
    ],
])('%s with %o', async (listingId, overrides, fields) => {
    await expect(listedVideoBody(video(overrides), listingId)).resolves.toEqual({
        ...words,
        ...fields,
    })
})

test.each<[string, Partial<EngineRequest>, string]>([
    ['kling3.0_pro', { references: [referenceImage()] }, 'no reference pictures'],
    ['klingO3_pro', { references: [referenceImage()] }, 'next to a first frame'],
    [
        'kling_4_flash',
        { firstFrame: referenceImage(), lastFrame: referenceImage() },
        'no last frame',
    ],
    ['kling_4_5', { lastFrame: referenceImage() }, 'only with a first frame'],
    [
        'pixverse_v7',
        { firstFrame: referenceImage(), references: [referenceImage()] },
        'frames or reference pictures, not both',
    ],
    ['veo9', {}, 'does not run on a Runway key'],
])('%s refuses %o with a reason', async (listingId, overrides, reason) => {
    await expect(listedVideoBody(video(overrides), listingId)).rejects.toThrow(reason)
})

test('a listed image goes out at an exact size and reports its price', async () => {
    vi.mocked(httpFetch)
        .mockResolvedValueOnce(Response.json({ id: 'task' }))
        .mockResolvedValueOnce(
            Response.json({
                status: 'SUCCEEDED',
                output: ['https://results.example/image.png'],
                cost: { credits: 6 },
            }),
        )
        .mockResolvedValueOnce(new Response('image', { headers: { 'Content-Type': 'image/png' } }))
    const onCharged = vi.fn<(usd: number) => void>()
    await runGeneration(
        modelRequest('ideogram-v4-6', {
            providerId: 'runway',
            listingId: 'ideogram_4_6',
            ratio: '3:2',
            resolution: '4K',
            references: [referenceImage()],
            onCharged,
        }),
    )
    const [create, ask] = vi.mocked(httpFetch).mock.calls
    expect(create?.[0]).toBe('https://api.dev.runwayml.com/v1/text_to_image')
    expect(create?.[1]?.json).toEqual({
        model: 'ideogram_4_6',
        promptText: 'A lighthouse',
        ratio: '3840:2560',
        quality: 'medium',
        referenceImages: [{ uri }],
    })
    expect(ask?.[0]).toBe('https://api.dev.runwayml.com/v1/tasks/task')
    expect(onCharged.mock.calls).toEqual([[0.06]])
})

test.each([
    [{ reason: 'SAFETY.INPUT.TEXT' }, 'content rules'],
    [{ error: 'You do not have enough credits to run this task.' }, 'out of credits'],
])('a 400 with %o is told apart', async (body, sentence) => {
    vi.mocked(httpFetch).mockResolvedValueOnce(Response.json(body, { status: 400 }))
    await expect(runGeneration(video({ listingId: 'kling3.0_pro' }))).rejects.toThrow(sentence)
})

const MODELS: readonly Model[] = [...IMAGE_MODELS, ...VIDEO_MODELS]

/** A WebP that is drawn again as something else can outgrow what Runway takes. */
test('a WebP goes to Runway as it is, also for a maker who does not read one', () => {
    for (const { model, via } of MODELS.flatMap((each) => offersOf(each))) {
        const { frames, maxReferences, types } = assetCapabilitiesOf(model)

        if (via === 'runway' && (frames || maxReferences > 0)) {
            expect(types, model.name).toContain('image/webp')
        }
    }
})

/** Whatever the catalog lists under Runway has to be something this integration can send. */
test('every Runway listing can be sent at every size it is offered in', async () => {
    const offers = MODELS.flatMap((model) => offersOf(model)).filter(({ via }) => via === 'runway')

    const runs = offers.flatMap(({ listingId, model }) =>
        listingId === undefined
            ? []
            : model.resolutions.flatMap((resolution) =>
                  model.aspectRatios.map((ratio) => ({ listingId, model, resolution, ratio })),
              ),
    )

    await Promise.all(
        runs.map(async ({ listingId, model, resolution, ratio }) => {
            const build = model.kind === 'video' ? listedVideoBody : listedImageBody
            const request = modelRequest(model.id, { providerId: 'runway', resolution, ratio })
            await expect(
                build(request, listingId),
                `${model.name} ${resolution} ${ratio}`,
            ).resolves.toHaveProperty('model')
        }),
    )
})

test('a listed image comes back in exactly the shape that was asked for', async () => {
    const offers = IMAGE_MODELS.flatMap((model) => offersOf(model))
    const runs = offers.flatMap(({ listingId, model, via }) =>
        via !== 'runway' || listingId === undefined
            ? []
            : model.resolutions.flatMap((resolution) =>
                  model.aspectRatios.flatMap((ratio) =>
                      [[], [referenceImage()]].map((references) => ({
                          listingId,
                          request: modelRequest(model.id, { resolution, ratio, references }),
                      })),
                  ),
              ),
    )

    await Promise.all(
        runs.map(async ({ listingId, request }) => {
            const { ratio } = await listedImageBody(request, listingId)
            const [width = 0, height = 0] = String(ratio).split(':').map(Number)
            const [wide = 0, high = 0] = request.ratio.split(':').map(Number)
            expect(width / height, `${listingId} ${request.ratio}`).toBeCloseTo(wide / high, 8)
        }),
    )
})

test('Ideogram 4.5 draws wide shapes at another size next to a reference', async () => {
    const edit = { ratio: '16:9', resolution: '1K', references: [referenceImage()] } as const
    const body = await listedImageBody(modelRequest('ideogram-v4-5', edit), 'ideogram_4_5')
    expect(body).toMatchObject({ ratio: '1024:576' })
})
