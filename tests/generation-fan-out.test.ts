import { expect, test } from 'vitest'

import { GenerationError, LostTouchError } from '../packages/ui/src/features/generate/errors'
import type { EngineRequest } from '../packages/ui/src/features/generate/request'
import { fanOut } from '../packages/ui/src/features/generate/shared'

/**
 * A run of several images is several independent provider calls, and one of
 * them failing is not the run failing: whatever landed is still what the user
 * asked for, and the gap is reported rather than thrown.
 */

function requestFor(
    count: number,
    onAttemptFailed?: EngineRequest['onAttemptFailed'],
): EngineRequest {
    return {
        mode: 'image',
        providerId: 'recraft',
        credentials: { apiKey: 'test-key' },
        modelId: 'recraft-v4-1',
        prompt: 'a lighthouse',
        count,
        ratio: '1:1',
        resolution: '1K',
        quality: '',
        durationSeconds: 0,
        references: [],
        ...(onAttemptFailed === undefined ? {} : { onAttemptFailed }),
    }
}

const png = () => new Blob(['pretend png'], { type: 'image/png' })

test('every attempt landing is reported as nothing gone wrong', async () => {
    const reported: string[] = []

    const blobs = await fanOut(
        requestFor(3, (message) => reported.push(message)),
        () => Promise.resolve(png()),
    )

    expect(blobs).toHaveLength(3)
    expect(reported).toEqual([])
})

test('one attempt failing keeps the others and reports the one', async () => {
    const reported: string[] = []
    let attempt = 0

    const blobs = await fanOut(
        requestFor(3, (message) => reported.push(message)),
        () => {
            attempt += 1

            return attempt === 2
                ? Promise.reject(new GenerationError('Recraft is out of credits.'))
                : Promise.resolve(png())
        },
    )

    expect(blobs).toHaveLength(2)
    expect(reported).toEqual(['Recraft is out of credits.'])
})

test('every attempt failing is an ordinary failure, told in the first reason', async () => {
    const reported: string[] = []

    await expect(
        fanOut(
            requestFor(2, (message) => reported.push(message)),
            () => Promise.reject(new GenerationError('Recraft is out of credits.')),
        ),
    ).rejects.toThrow('Recraft is out of credits.')

    // Nothing partial happened, so nothing was reported as partial.
    expect(reported).toEqual([])
})

test('an attempt that got lost halfway speaks for the run, because it may cost money', async () => {
    const lost = new LostTouchError('Umber could not reach Recraft.')
    const errors = [new GenerationError('Recraft is out of credits.'), lost]

    await expect(fanOut(requestFor(2), () => Promise.reject(errors.shift()))).rejects.toBe(lost)
})

test.each<[string, 'maybe' | 'no', (request: EngineRequest) => Promise<Blob>]>([
    ['was refused', 'no', () => Promise.reject(new GenerationError('Not this one.'))],
    ['got lost halfway', 'maybe', () => Promise.reject(new LostTouchError('Gone.'))],
    [
        'failed after the maker took it',
        'maybe',
        (request) => {
            request.onAccepted?.()

            return Promise.reject(new GenerationError('It broke.'))
        },
    ],
    [
        // Its price is in the bill of the run already.
        'failed after the maker named its price',
        'no',
        (request) => {
            request.onAccepted?.()
            request.onCharged?.(0.04)

            return Promise.reject(new GenerationError('It broke.'))
        },
    ],
])(
    'an attempt that %s next to one that landed may still be billed: %s',
    async (_, charged, bad) => {
        const attempts = [bad, () => Promise.resolve(png())]
        const reported: unknown[] = []
        const request = requestFor(2, (_message, mayBill) => reported.push(mayBill))
        await fanOut(request, (own) => (attempts.shift() ?? bad)(own))

        expect(reported).toEqual([charged])
    },
)
