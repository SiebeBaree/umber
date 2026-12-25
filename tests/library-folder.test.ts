// @vitest-environment node
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { Library } from '../apps/desktop/src/main/library/library'

const PNG = Buffer.from('\u0089PNG\r\n\u001A\n not a whole picture', 'latin1')
const CREATED_AT = new Date(2026, 11, 22, 21, 40).getTime()

let root = ''
const trashed: string[] = []

const pictures = () => join(root, 'Pictures', 'Umber')

function open(moveToTrash = (path: string) => rm(path)) {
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

function creation(prompt: string, bytes: Uint8Array = PNG) {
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
async function visible(folder = pictures()) {
    return (await readdir(folder)).filter((name) => !name.startsWith('.')).toSorted()
}

beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'umber-library-'))
    trashed.length = 0
    vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(async () => {
    vi.restoreAllMocks()
    await rm(root, { recursive: true })
})

test('a creation lands as a readable file with its details in the hidden folder', async () => {
    const library = await open()
    const fox = creation('a white fox')
    await library.save(fox)

    expect(await visible()).toEqual(['2026-12-22 a white fox.png'])
    expect(await readFile(join(pictures(), '2026-12-22 a white fox.png'))).toEqual(PNG)
    const details = await readFile(
        join(pictures(), '.umber', '2026-12-22 a white fox.png.json'),
        'utf8',
    )
    expect(JSON.parse(details)).toEqual({
        ...fox.details,
        id: fox.id,
        createdAt: new Date(CREATED_AT).toISOString(),
    })
    expect(await readdir(join(pictures(), '.umber'))).toHaveLength(1)
})

test('two saves at once never share a name, and a file already there is left alone', async () => {
    await mkdir(pictures(), { recursive: true })
    await writeFile(join(pictures(), '2026-12-22 a white fox.png'), 'mine')
    const library = await open()
    await Promise.all([
        library.save(creation('a white fox')),
        library.save(creation('a white fox')),
    ])

    expect(await visible()).toEqual([
        '2026-12-22 a white fox 2.png',
        '2026-12-22 a white fox 3.png',
        '2026-12-22 a white fox.png',
    ])
    expect(await readFile(join(pictures(), '2026-12-22 a white fox.png'), 'utf8')).toBe('mine')
})

test('saving again does nothing until the file is gone', async () => {
    const library = await open()
    const fox = creation('a white fox')
    await library.save(fox)
    await library.save(fox)
    expect(await visible()).toHaveLength(1)

    await rename(join(pictures(), '2026-12-22 a white fox.png'), join(root, 'moved.png'))
    expect(await library.pathOf(fox.id)).toBeUndefined()
    await library.save(fox)
    expect(await library.pathOf(fox.id)).toBe(join(pictures(), '2026-12-22 a white fox.png'))
})

// macOS and Windows see one name in the second pair, however it is written.
test.each(['a white fox', 'A white fox'])(
    'trashing a creation whose file is gone never takes the newer %j',
    async (prompt) => {
        const library = await open()
        const [older, newer] = [creation('a white fox'), creation(prompt)]
        await library.save(older)
        await rm(join(pictures(), '2026-12-22 a white fox.png'))
        await library.save(newer)
        await library.trash([older.id])

        expect(await library.pathOf(newer.id)).toBeDefined()
        expect(await visible()).toEqual([`2026-12-22 ${prompt} 2.png`])
    },
)

test('anything but a picture or a clip is refused and leaves nothing behind', async () => {
    const library = await open()
    expect(await library.save(creation('a script', Buffer.from('#!/bin/sh\n')))).toBe(false)
    expect(await visible()).toEqual([])
})

test('a write that fails halfway leaves no half picture behind', async () => {
    // Something in the way of the details, which are written once the picture has its name.
    const obstacle = join(pictures(), '.umber', '2026-12-22 a white fox.png.json')
    await mkdir(obstacle, { recursive: true })
    const library = await open()
    await expect(library.save(creation('a white fox'))).rejects.toThrow('EISDIR')
    expect(await visible()).toEqual([])
    expect(await readdir(join(pictures(), '.umber'))).toHaveLength(1)

    // The next one is not held up by it.
    await library.save(creation('a red fox'))
    expect(await visible()).toEqual(['2026-12-22 a red fox.png'])
})

test('the folder and the files are remembered, and older files stay where they were', async () => {
    const library = await open()
    const [fox, owl] = [creation('a fox'), creation('an owl')]
    await library.save(fox)
    await library.useFolder(join(root, 'Elsewhere'))
    await library.save(owl)

    const reopened = await open()
    expect(reopened.folder).toBe(join(root, 'Elsewhere'))
    expect(await reopened.pathOf(fox.id)).toBe(join(pictures(), '2026-12-22 a fox.png'))
    expect(await reopened.pathOf(owl.id)).toBe(join(root, 'Elsewhere', '2026-12-22 an owl.png'))
})

test('saving after a change of folder adds one file there, and deleting takes both', async () => {
    const library = await open()
    const elsewhere = join(root, 'Elsewhere')
    const fox = creation('a fox')
    // Twice around, so a second file in either folder would show.
    for (const folder of [pictures(), elsewhere, pictures(), elsewhere]) {
        // oxlint-disable-next-line no-await-in-loop
        await library.useFolder(folder)
        // oxlint-disable-next-line no-await-in-loop
        expect(await library.save(fox)).toBe(true)
        // oxlint-disable-next-line no-await-in-loop
        expect(await library.pathOf(fox.id)).toBe(join(folder, '2026-12-22 a fox.png'))
    }
    expect([await visible(), await visible(elsewhere)]).toEqual([
        ['2026-12-22 a fox.png'],
        ['2026-12-22 a fox.png'],
    ])

    await library.trash([fox.id])
    expect([await visible(), await visible(elsewhere)]).toEqual([[], []])
})

test('only what never got a file is missing, also after a restart', async () => {
    const [moved, older] = [creation('a fox'), creation('an owl')]
    await (await open()).save(moved)
    await rename(join(pictures(), '2026-12-22 a fox.png'), join(root, 'moved.png'))

    expect((await open()).missing([moved.id, older.id])).toEqual([older.id])
})

test('the list of an earlier build, which had the ids first, is understood', async () => {
    const id = crypto.randomUUID()
    const path = join(root, 'fox.png')
    await writeFile(path, PNG)
    await writeFile(join(root, 'library.json'), JSON.stringify({ files: { [id]: path } }))
    const library = await open()

    expect(library.missing([id])).toEqual([])
    expect(await library.pathOf(id)).toBe(path)
})

test('a choice that cannot be written down is not made', async () => {
    const library = await open()
    await mkdir(join(root, 'library.json'))
    await expect(library.useFolder(join(root, 'Elsewhere'))).rejects.toThrow()
    expect(library.folder).toBe(pictures())
})

test('trash takes the file and its details, and skips what is not there', async () => {
    const library = await open()
    const [fox, owl] = [creation('a fox'), creation('an owl')]
    await library.save(fox)
    await library.save(owl)
    await rm(join(pictures(), '2026-12-22 an owl.png'))
    await library.trash([fox.id, owl.id, crypto.randomUUID()])

    expect(trashed).toEqual([
        join(pictures(), '2026-12-22 a fox.png'),
        join(pictures(), '.umber', '2026-12-22 a fox.png.json'),
        join(pictures(), '.umber', '2026-12-22 an owl.png.json'),
    ])
    expect(await library.pathOf(fox.id)).toBeUndefined()
    // Undo writes it back under the name it had.
    await library.save(fox)
    expect(await visible()).toEqual(['2026-12-22 a fox.png'])
})

test('a file that will not go is kept, does not stop the others and goes with the next try', async () => {
    const library = await open((path) =>
        path.includes('stubborn') ? Promise.reject(new Error('in use')) : rm(path),
    )
    const [stubborn, owl] = [creation('a stubborn fox'), creation('an owl')]
    await library.save(stubborn)
    await library.save(owl)
    await expect(library.trash([stubborn.id, owl.id])).rejects.toThrow('1 files')
    expect(await visible()).toEqual(['2026-12-22 a stubborn fox.png'])
    await expect(library.trashAll()).rejects.toThrow('1 files')

    // Also after a restart, and without anyone naming it.
    const reopened = await open()
    await reopened.trashAll()
    expect(await visible()).toEqual([])
})

test('files in a folder that is away are not taken for gone', async () => {
    const library = await open()
    const [fox, owl] = [creation('a fox'), creation('an owl')]
    await library.save(fox)
    await library.save(owl)
    await rename(pictures(), join(root, 'away'))
    await expect(library.trash([fox.id])).rejects.toThrow('1 files')
    await expect(library.trashAll()).rejects.toThrow('2 files')

    await rename(join(root, 'away'), pictures())
    await library.trashAll()
    expect(await visible()).toEqual([])
})

test('erasing goes back to the usual folder, but not before the last file has gone', async () => {
    let stuck = true
    const library = await open((path) => (stuck ? Promise.reject(new Error('in use')) : rm(path)))
    const chosen = join(root, 'Elsewhere')
    await library.useFolder(chosen)
    await library.save(creation('a fox'))
    await expect(library.trashAll()).rejects.toThrow('1 files')
    expect(library.folder).toBe(chosen)

    stuck = false
    await library.trashAll()
    expect(await visible(chosen)).toEqual([])
    expect(library.folder).toBe(pictures())
    expect((await open()).folder).toBe(pictures())
})

test('erasing on a drive without a trash is done once the pictures were deleted by hand', async () => {
    const library = await open(() => Promise.reject(new Error('no trash here')))
    await library.useFolder(join(root, 'Drive'))
    await library.save(creation('a fox'))
    await expect(library.trashAll()).rejects.toThrow('1 files')

    // The details are in a hidden folder, so nobody can be asked to delete those.
    await rm(join(root, 'Drive', '2026-12-22 a fox.png'))
    await library.trashAll()
    expect(await readdir(join(root, 'Drive', '.umber'))).toEqual([])
    expect(library.folder).toBe(pictures())
})

test('an index nobody can read starts empty instead of stopping Umber', async () => {
    await writeFile(join(root, 'library.json'), '{"files": [1]')
    const library = await open()
    expect(library.folder).toBe(pictures())
    await library.save(creation('a fox'))
    expect(existsSync(join(pictures(), '2026-12-22 a fox.png'))).toBe(true)
})
