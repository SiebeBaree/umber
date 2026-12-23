import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { bestOffer, defaultModel } from '../packages/ui/src/features/create/catalog'
import { newJob } from '../packages/ui/src/features/generate/job'
import { launchRun } from '../packages/ui/src/features/generate/run'
import { setHttpTransport } from '../packages/ui/src/lib/http'

/** What a run counts as when the network breaks, by what the network says about it. */

function launch(kind: 'image' | 'video' = 'video') {
    const model = defaultModel(kind)
    const input = {
        ...bestOffer(model, new Set()),
        prompt: 'A lighthouse',
        settings: {
            modelId: model.id,
            aspectRatio: model.aspectRatios[0],
            resolution: model.resolutions[0],
            quality: 'medium',
            outputCount: 2,
            durationSeconds: 5,
        },
        references: [],
    } as const

    return launchRun(
        { job: newJob(input), files: input },
        () => Promise.resolve({ apiKey: 'test-key' }),
        {
            wanted: () => true,
            accepted: vi.fn(),
            settle: vi.fn(),
            fail: vi.fn(),
            onPersisted: vi.fn(),
        },
    )
}

const fetchStub = vi.fn<typeof fetch>()

beforeEach(() => {
    vi.stubGlobal('fetch', fetchStub.mockReset())
})

afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    setHttpTransport(undefined)
})

const OFFLINE = expect.stringContaining('Check your internet connection')

test.each([
    ['ERR_NAME_NOT_RESOLVED', 'no'],
    ['ERR_INTERNET_DISCONNECTED', 'no'],
    ['ERR_CONNECTION_REFUSED', 'no'],
    ['ERR_CONNECTION_TIMED_OUT', 'no'],
    ['ERR_PROXY_CONNECTION_FAILED', 'no'],
    ['ERR_CERT_AUTHORITY_INVALID', 'no'],
    // These can come after the maker has read the request.
    ['ERR_CONNECTION_RESET', 'maybe'],
    ['ERR_EMPTY_RESPONSE', 'maybe'],
    ['ERR_TIMED_OUT', 'maybe'],
    ['ERR_NETWORK_CHANGED', 'maybe'],
])('in the desktop app, a run that broke on %s was charged: %s', async (name, charged) => {
    // The way the shell's network error reaches the page.
    const broken = new Error(`Error invoking remote method 'umber:net:fetch': Error: net::${name}`)
    setHttpTransport(() => Promise.reject(broken))

    expect(await launch()).toEqual({ error: OFFLINE, charged })
    expect(await launch('image')).toEqual({ error: OFFLINE, charged })
})

test('a browser only knows when it is offline', async () => {
    fetchStub.mockRejectedValue(new TypeError('Failed to fetch'))
    expect(await launch()).toEqual({ error: OFFLINE, charged: 'maybe' })

    // The connection that was there when it was sent went away while the maker worked on it.
    const online = vi.spyOn(navigator, 'onLine', 'get')
    fetchStub.mockImplementationOnce(() => {
        online.mockReturnValue(false)

        return Promise.reject(new TypeError('Failed to fetch'))
    })
    expect(await launch()).toEqual({ error: OFFLINE, charged: 'maybe' })

    fetchStub.mockReset()
    expect(await launch()).toEqual({ error: OFFLINE, charged: 'no' })
    expect(fetchStub).not.toHaveBeenCalled()
})
