import { expect, test } from 'vitest'

import { UPSCALE } from '../packages/ui/src/features/create/catalog'
import type { Creation } from '../packages/ui/src/features/gallery/records'
import { runSlots, type Slot } from '../packages/ui/src/features/gallery/slots'
import { nextVersion, runOf, versionsOf } from '../packages/ui/src/features/gallery/versions'
import { newJob, type RunningJob } from '../packages/ui/src/features/generate/job'
import { toolRun } from '../packages/ui/src/features/piece/tools'
import { gridOf } from '../packages/ui/src/features/run/grid'

/** What belongs together: the pictures of one run, and the versions of one picture. */

/** Goes back, because the next picture of a run counts as a bit older than the one before it. */
let clock = 0

function picture(id: string, rest: Partial<Creation> = {}): Creation {
    clock -= 1

    return {
        id,
        kind: 'image',
        prompt: id,
        providerId: 'google',
        via: 'google',
        modelId: 'nano-banana-3',
        modelName: 'Nano Banana 3',
        ratio: '16:9',
        createdAt: clock,
        image: new Blob([id], { type: 'image/png' }),
        ...rest,
    }
}

const version = (id: string, rootId: string, number: number, runId = id) =>
    picture(id, { rootId, parentId: rootId, version: number, runId })

const gallery = (kept: readonly Creation[], deleted: readonly Creation[] = []) => ({
    kept,
    deleted,
})

const ids = (slots: readonly Slot[]) => slots.map(({ creation }) => creation?.id)

const RUNNING: RunningJob = {
    id: 'job',
    runId: 'run',
    status: 'running',
    kind: 'image',
    prompt: 'a lighthouse',
    providerId: 'google',
    via: 'google',
    modelId: 'nano-banana-3',
    modelName: 'Nano Banana 3',
    ratio: '1:1',
    resolution: '1K',
    quality: '',
    durationSeconds: 0,
    count: 2,
    askedAt: 0,
    startedAt: 0,
}

test('a run has a place for every picture it is going to make, and they land where they were waited for', () => {
    const waiting = runSlots('run', [RUNNING], gallery([]))
    expect(waiting.map(({ key }) => key)).toEqual(['job:0', 'job:1'])

    const made = [picture('a', { runId: 'run' }), picture('b', { runId: 'run' })]
    const done = { ...RUNNING, status: 'done', outputs: made, isStored: true } as const
    const landed = runSlots('run', [done], gallery(made.toReversed()))
    expect(landed.map(({ key }) => key)).toEqual(['job:0', 'job:1'])
    expect(ids(landed)).toEqual(['a', 'b'])

    // After a restart only the gallery knows them.
    expect(ids(runSlots('run', [], gallery(made.toReversed())))).toEqual(['a', 'b'])
    expect(ids(runSlots('run', [done], gallery(made.slice(1))))).toEqual(['b'])
})

test('a run shows the newest version of each picture, and not the changes as pictures of its own', () => {
    const first = picture('first', { runId: 'run' })
    const other = picture('other', { runId: 'run' })
    const night = version('night', 'first', 2)
    const kept = [night, other, first]

    expect(ids(runSlots('run', [], gallery(kept)))).toEqual(['night', 'other'])
    expect(runOf(night, gallery(kept))).toBe('run')
    expect(versionsOf(night, kept).map(({ id }) => id)).toEqual(['first', 'night'])
    expect(nextVersion(first, kept)).toBe(3)
})

test('a picture from before runs were kept together is a run of its own', () => {
    const old = picture('old')

    expect(runOf(old, gallery([old]))).toBe('old')
    expect(ids(runSlots('old', [], gallery([old])))).toEqual(['old'])
})

test('versions still belong together when the first of them was deleted', () => {
    const [second, third] = [version('second', 'gone', 2), version('third', 'gone', 3)]

    expect(versionsOf(third, [third, second]).map(({ id }) => id)).toEqual(['second', 'third'])
    expect(nextVersion(second, [third, second])).toBe(4)
})

test('a run stays together when the first version of one of its pictures was deleted', () => {
    const first = picture('first', { runId: 'run' })
    const other = picture('other', { runId: 'run' })
    const night = version('night', 'first', 2)

    expect(runOf(night, gallery([night, other], [first]))).toBe('run')
    expect(ids(runSlots('run', [], gallery([night, other], [first])))).toEqual(['night', 'other'])
    // With no version of it left, its place goes too.
    expect(ids(runSlots('run', [], gallery([other], [first])))).toEqual(['other'])
})

test('a tool run is the next version of the picture it was made from', () => {
    const v2 = version('v2', 'first', 2)
    const input = toolRun(UPSCALE, v2, 3, new Set(['recraft']))

    expect(newJob(input)).toMatchObject({
        parentId: 'v2',
        rootId: 'first',
        version: 3,
        prompt: 'v2',
        ratio: '16:9',
        via: 'recraft',
        count: 1,
        estimatedCost: 0.004,
    })
})

test('pictures are laid out as large as they go, the last row in the middle', () => {
    const wide = gridOf([1, 1, 1, 1], { width: 1000, height: 260 }, 10)
    expect(wide.map(({ y }) => y)).toEqual(Array.from({ length: 4 }, () => wide[0]?.y))

    const square = gridOf([1, 1, 1], { width: 510, height: 510 }, 10)
    expect(square.map(({ height, width, x, y }) => [x, y, width, height])).toEqual([
        [0, 0, 250, 250],
        [260, 0, 250, 250],
        [130, 260, 250, 250],
    ])
})
