import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { TooltipProvider } from '../packages/ui/src/components/ui/tooltip'
import { GenerationView } from '../packages/ui/src/features/create/generation-view'
import type { GenerationJob } from '../packages/ui/src/features/generate/job'
import { ViewerProvider } from '../packages/ui/src/features/viewer/viewer-context'

/** Which clips on Create's stage play by themselves, and that no two are heard at once. */

declare global {
    var IS_REACT_ACT_ENVIRONMENT: boolean
}

const playing = new Set<HTMLMediaElement>()
let root: Root

function clip(id: string, status: GenerationJob['status']): GenerationJob {
    const run = {
        id,
        origin: 'create',
        kind: 'video',
        prompt: id,
        providerId: 'google',
        via: 'google',
        modelId: 'veo-4',
        modelName: 'Veo 4',
        ratio: '16:9',
        resolution: '1080p',
        quality: '',
        count: 1,
        durationSeconds: 8,
    } as const

    return status === 'running'
        ? { ...run, status }
        : {
              ...run,
              status,
              outputs: [{ ...run, createdAt: 1, url: `blob:${id}`, mediaType: 'video/mp4' }],
          }
}

function show(...jobs: readonly GenerationJob[]) {
    act(() =>
        root.render(
            <TooltipProvider>
                <ViewerProvider>
                    {jobs.map((job) => (
                        <GenerationView job={job} key={job.id} />
                    ))}
                </ViewerProvider>
            </TooltipProvider>,
        ),
    )
}

const heard = () =>
    [...document.querySelectorAll('video')]
        .filter((video) => playing.has(video))
        .map(({ ariaLabel }) => ariaLabel)

beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    playing.clear()
    // jsdom measures nothing and plays nothing.
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe = () => null
            unobserve = () => null
        },
    )
    vi.spyOn(HTMLMediaElement.prototype, 'paused', 'get').mockImplementation(function paused(
        this: HTMLMediaElement,
    ) {
        return !playing.has(this)
    })
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function play(
        this: HTMLMediaElement,
    ) {
        playing.add(this)
        this.dispatchEvent(new Event('play'))

        return Promise.resolve()
    })
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(function pause(
        this: HTMLMediaElement,
    ) {
        playing.delete(this)
    })

    const container = document.createElement('div')
    document.body.replaceChildren(container)
    root = createRoot(container)
})

afterEach(() => {
    act(() => root.unmount())
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
})

test('a clip plays when it lands, and not again when the page is opened again', () => {
    show(clip('a lighthouse', 'running'))
    show(clip('a lighthouse', 'done'))
    expect(heard()).toEqual(['a lighthouse'])

    // To the gallery and back.
    show()
    show(clip('a lighthouse', 'done'))
    expect(document.querySelectorAll('video')).toHaveLength(1)
    expect(heard()).toEqual([])
})

test('a clip that starts stops the one before it', () => {
    show(clip('a lighthouse', 'running'), clip('a harbour', 'running'))
    show(clip('a lighthouse', 'done'), clip('a harbour', 'running'))
    show(clip('a lighthouse', 'done'), clip('a harbour', 'done'))
    expect(heard()).toEqual(['a harbour'])
})
