// @vitest-environment node
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { choosePlace, saveAs, saveCopy, showCopy } from '../apps/desktop/src/main/library/copies'

/** Copies that go wherever someone likes, through the dialogs of the system. */

const { dialog, shell } = vi.hoisted(() => ({
    dialog: {
        showSaveDialog: vi.fn<(window: object, options: object) => Promise<object>>(),
        showOpenDialog: vi.fn<(window: object, options: object) => Promise<object>>(),
    },
    shell: { showItemInFolder: vi.fn<(path: string) => void>() },
}))
vi.mock('../apps/desktop/node_modules/electron', () => ({
    BrowserWindow: { getAllWindows: () => [{}] },
    dialog,
    shell,
}))

const PNG = Buffer.from('\u0089PNG\r\n\u001A\n not a whole picture', 'latin1')

let folder = ''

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
            createdAt: new Date(2026, 11, 22, 21, 40).getTime(),
        },
    }
}

beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'umber-copies-'))
    vi.clearAllMocks()
})

afterEach(() => rm(folder, { recursive: true }))

test('one picture is written where someone said, under the name they gave it', async () => {
    const filePath = join(folder, 'fox for the website.png')
    dialog.showSaveDialog.mockResolvedValue({ canceled: false, filePath })
    const place = await saveAs(creation('a white fox'))

    expect(dialog.showSaveDialog.mock.calls[0]?.[1]).toMatchObject({
        defaultPath: '2026-12-22 a white fox.png',
        filters: [{ name: 'PNG', extensions: ['png'] }],
    })
    expect(await readFile(filePath)).toEqual(PNG)

    showCopy(place ?? '')
    expect(shell.showItemInFolder).toHaveBeenCalledWith(filePath)
})

test('a name without its extension gets one, and takes the place of nothing', async () => {
    await writeFile(join(folder, 'fox.png'), 'mine')
    dialog.showSaveDialog.mockResolvedValue({ canceled: false, filePath: join(folder, 'fox') })
    const place = await saveAs(creation('a white fox'))

    expect(await readFile(join(folder, 'fox.png'), 'utf8')).toBe('mine')
    expect(await readFile(join(folder, 'fox 2.png'))).toEqual(PNG)
    showCopy(place ?? '')
    expect(shell.showItemInFolder).toHaveBeenCalledWith(join(folder, 'fox 2.png'))

    // The name says what is in it, whatever someone typed.
    dialog.showSaveDialog.mockResolvedValue({ canceled: false, filePath: join(folder, 'owl.jpg') })
    await saveAs(creation('an owl'))
    expect(await readFile(join(folder, 'owl.jpg.png'))).toEqual(PNG)
})

test('several go to one folder, and whatever is there stays as it is', async () => {
    await writeFile(join(folder, '2026-12-22 a white fox.png'), 'mine')
    dialog.showOpenDialog.mockResolvedValue({ filePaths: [folder] })
    const place = (await choosePlace()) ?? ''
    await saveCopy(place, creation('a white fox'))
    await saveCopy(place, creation('an owl'))

    expect((await readdir(folder)).toSorted()).toEqual([
        '2026-12-22 a white fox 2.png',
        '2026-12-22 a white fox.png',
        '2026-12-22 an owl.png',
    ])
    expect(await readFile(join(folder, '2026-12-22 a white fox.png'), 'utf8')).toBe('mine')

    showCopy(place)
    expect(shell.showItemInFolder).toHaveBeenCalledWith(join(folder, '2026-12-22 an owl.png'))
})

test('nothing is written without a place someone picked, and nothing but pictures and clips', async () => {
    dialog.showSaveDialog.mockResolvedValue({ canceled: true, filePath: '' })
    dialog.showOpenDialog.mockResolvedValue({ filePaths: [] })
    expect(await saveAs(creation('a white fox'))).toBeNull()
    expect(await choosePlace()).toBeNull()

    await expect(saveCopy(folder, creation('a white fox'))).rejects.toThrow('Nobody picked')
    await expect(saveAs(creation('a script', Buffer.from('#!/bin/sh\n')))).rejects.toThrow(
        'not a picture',
    )
    expect(await readdir(folder)).toEqual([])
})
