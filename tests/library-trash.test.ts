// @vitest-environment node
import { chmod, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import { expect, test } from 'vitest'

import { creation, open, pictures, PNG, root, trashed, visible } from './library-on-disk'

/** Files leave the folder with their creation, unless they are out of reach. */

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

        expect(await visible()).toEqual([`2026-12-22 ${prompt} 2.png`])
    },
)

test('the list of an earlier build, which had the ids first, is understood', async () => {
    const id = crypto.randomUUID()
    const path = join(root, 'fox.png')
    await writeFile(path, PNG)
    await writeFile(join(root, 'library.json'), JSON.stringify({ files: { [id]: path } }))
    const library = await open()

    expect(library.missing([id])).toEqual([])
    await library.trash([id])
    expect(trashed).toEqual([path])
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

test('a folder that someone deleted or moved does not hold anything up', async () => {
    const library = await open()
    const [fox, owl] = [creation('a fox'), creation('an owl')]
    await library.save(fox)
    await library.save(owl)
    await rm(join(root, 'Pictures'), { recursive: true })
    await library.trash([fox.id])
    await library.trashAll()

    expect(trashed).toEqual([])
    expect((await open()).missing([fox.id, owl.id])).toEqual([fox.id, owl.id])
})

test.each([
    ['on a drive that is not plugged in', '/Volumes/Umber test drive/Pictures'],
    ['on a drive itself, when that is not plugged in', '/Volumes/Umber test drive'],
])('files %s are not taken for gone', async (_, folder) => {
    const files = { [join(folder, 'fox.png')]: 'fox' }
    await writeFile(join(root, 'library.json'), JSON.stringify({ files }))
    const library = await open()
    await expect(library.trash(['fox'])).rejects.toThrow('1 files')
    await expect(library.trashAll()).rejects.toThrow('1 files')
})

test('files in a folder Umber may not look into are not taken for gone', async () => {
    const library = await open()
    const fox = creation('a fox')
    await library.save(fox)
    await chmod(pictures(), 0o000)
    await expect(library.trash([fox.id])).rejects.toThrow('1 files')

    await chmod(pictures(), 0o755)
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
