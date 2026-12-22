import { expect, test } from 'vitest'

import { UPSCALE } from '../packages/ui/src/features/create/catalog'
import type { Creation } from '../packages/ui/src/features/gallery/records'
import { newJob } from '../packages/ui/src/features/generate/job'
import {
    afterDeleting,
    beside,
    nextVersion,
    poolOf,
    rowOf,
    type Pool,
} from '../packages/ui/src/features/viewer/place'
import { editSettingsOf, toolRun } from '../packages/ui/src/features/viewer/source-of'
import { referenceImage } from './model-request'

/** Where the keys of the viewer lead, and what a run made in it is. */

let clock = 0

function picture(id: string, rest: Partial<Creation> = {}): Creation {
    clock += 1

    return {
        id,
        kind: 'image',
        prompt: id,
        providerId: 'google',
        via: 'google',
        modelId: 'nano-banana-3',
        modelName: 'Nano Banana 3',
        ratio: '16:9',
        resolution: '2K',
        quality: '',
        createdAt: clock,
        url: `blob:${id}`,
        mediaType: 'image/png',
        ...rest,
    }
}

const version = (id: string, rootId: string, number: number, compareId?: string) =>
    picture(id, { rootId, version: number, compareId })

const poolWith = (...kept: readonly Creation[]): Pool => poolOf([], [], { kept, gone: new Set() })
const ids = (creations: readonly Creation[]) => creations.map(({ id }) => id)

const [first, second, third] = [picture('first'), picture('second'), picture('third')]
const WALL = [first, second, third]

test('the thumbnails of an edited picture are its versions, oldest first', () => {
    const v2 = version('v2', 'first', 2)
    const v3 = version('v3', 'first', 3)
    const row = rowOf(v2, poolWith(v3, second, v2, first))

    expect(ids(row.pictures)).toEqual(['first', 'v2', 'v3'])
    expect(ids(row.versions)).toEqual(['first', 'v2', 'v3'])
    expect(row.compared).toEqual([])
    expect(ids(rowOf(second, poolWith(...WALL)).pictures)).toEqual(['second'])
})

test('compared results keep the order of the page and their edits follow', () => {
    const slow = picture('slow', { compareId: 'c' })
    const quick = picture('quick', { compareId: 'c' })
    const edit = version('edit', 'quick', 2)
    const kept = [edit, quick, slow, first]
    const poolOn = (...page: readonly Creation[]) => poolOf(page, [], { kept, gone: new Set() })
    const onCreate = poolOn(slow, quick)

    // Create shows them in the order they were chosen, the gallery the newest first.
    expect(ids(rowOf(quick, onCreate).pictures)).toEqual(['slow', 'quick', 'edit'])
    expect(ids(rowOf(quick, poolOn(...kept)).pictures)).toEqual(['quick', 'slow', 'edit'])

    // From an edit, 1 to 4 still pick the compared ones and Up leads back to its own first version.
    const fromEdit = rowOf(edit, onCreate)
    expect(ids(fromEdit.compared)).toEqual(['slow', 'quick'])
    expect(ids(fromEdit.versions)).toEqual(['quick', 'edit'])
})

test('compared edits of one picture are its versions, and 1 to 4 count them in that order', () => {
    const v2 = version('v2', 'first', 2, 'c')
    const v3 = version('v3', 'first', 3, 'c')
    const row = rowOf(first, poolWith(v3, v2, first))

    expect(ids(row.pictures)).toEqual(['first', 'v2', 'v3'])
    expect(ids(row.compared)).toEqual(['v2', 'v3'])
})

test('walking stops at both ends and steps over what was deleted', () => {
    const pool = poolWith(first, third)

    expect(beside(WALL, 'first', 1, pool)).toBe(third)
    expect(beside(WALL, 'first', -1, pool)).toBeUndefined()
    expect(beside(WALL, 'third', 1, pool)).toBeUndefined()
})

test('deleting goes on to the next picture, and back after the last', () => {
    const from = ({ id }: Creation, ...left: readonly Creation[]) => {
        const pool = poolWith(...left)

        return afterDeleting(id, WALL, rowOf(second, pool), pool)
    }

    expect(from(second, first, third)).toBe(third)
    expect(from(third, first, second)).toBe(second)
    expect(from(third)).toBeUndefined()
})

test('deleting a new version goes back to the picture it was made from', () => {
    const edit = version('edit', 'second', 2)
    const pool = poolWith(...WALL)

    expect(afterDeleting('second', WALL, rowOf(edit, pool), pool)).toBe(second)
})

test('a tool run is the next version of the picture it was made from', () => {
    const v2 = version('v2', 'first', 2)
    const row = rowOf(v2, poolWith(first, v2))
    const input = toolRun(UPSCALE, v2, referenceImage(), nextVersion(row), new Set(['recraft']))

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

test('an edit starts from the settings of its picture', () => {
    expect(editSettingsOf(first)).toEqual({
        modelId: 'nano-banana-3',
        aspectRatio: '16:9',
        resolution: '2K',
        outputCount: 1,
    })
    // A shape of its own was measured from a picture, so it is measured again.
    expect(editSettingsOf({ ...first, ratio: '1004:1000' }).aspectRatio).toBe('first-image')
    // Upscaling is not a model to edit with, and neither is one that is gone.
    expect(editSettingsOf({ ...first, modelId: UPSCALE.id })).not.toHaveProperty('modelId')
})
