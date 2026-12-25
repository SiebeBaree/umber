import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, vi } from 'vitest'

import { Library } from '../apps/desktop/src/main/library/library'

/** The folder with everyone's pictures, on a real disk. */

export const PNG = Buffer.from('\u0089PNG\r\n\u001A\n not a whole picture', 'latin1')
export const CREATED_AT = new Date(2026, 11, 22, 21, 40).getTime()

/** What went to the trash, in order. */
export const trashed: string[] = []

/** Every test has a folder of its own, for all that is on the disk. */
export let root = ''

beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'umber-library-'))
    trashed.length = 0
    vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(async () => {
    vi.restoreAllMocks()
    await rm(root, { recursive: true })
})

export const pictures = () => join(root, 'Pictures', 'Umber')

export function open(moveToTrash = (path: string) => rm(path)) {
    return Library.open({
        indexPath: join(root, 'library.json'),
        defaultFolder: pictures(),
        moveToTrash: async (path) => {
            await moveToTrash(path)
            trashed.push(path)
        },
        hide: () => {},
    })
}

export function creation(prompt: string, bytes: Uint8Array = PNG) {
    return {
        id: crypto.randomUUID(),
        bytes,
        details: {
            prompt,
            modelId: 'nano-banana-3',
            modelName: 'Nano Banana 3',
            via: 'google',
            ratio: '1:1',
            cost: 0.04,
            createdAt: CREATED_AT,
        },
    }
}

/** What someone sees in Finder. */
export async function visible(folder = pictures()) {
    return (await readdir(folder)).filter((name) => !name.startsWith('.')).toSorted()
}
