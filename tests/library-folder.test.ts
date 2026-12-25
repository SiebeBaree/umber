// @vitest-environment node
import { existsSync } from 'node:fs'
import { mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import { expect, test } from 'vitest'

import { CREATED_AT, creation, open, pictures, PNG, root, visible } from './library-on-disk'

/** What is saved lands in the folder, where people can do with it what they like. */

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
    await library.save(fox)
    expect(await visible()).toEqual(['2026-12-22 a white fox.png'])
})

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
    expect([await visible(), await visible(reopened.folder)]).toEqual([
        ['2026-12-22 a fox.png'],
        ['2026-12-22 an owl.png'],
    ])
    await reopened.trash([fox.id, owl.id])
    expect([await visible(), await visible(reopened.folder)]).toEqual([[], []])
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

test('a choice that cannot be written down is not made', async () => {
    const library = await open()
    await mkdir(join(root, 'library.json'))
    await expect(library.useFolder(join(root, 'Elsewhere'))).rejects.toThrow()
    expect(library.folder).toBe(pictures())
})

test('an index nobody can read starts empty instead of stopping Umber', async () => {
    await writeFile(join(root, 'library.json'), '{"files": [1]')
    const library = await open()
    expect(library.folder).toBe(pictures())
    await library.save(creation('a fox'))
    expect(existsSync(join(pictures(), '2026-12-22 a fox.png'))).toBe(true)
})
