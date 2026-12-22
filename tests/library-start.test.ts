// @vitest-environment node
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import type { IpcMainInvokeEvent } from 'electron'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { trustRendererUrl } from '../apps/desktop/src/main/ipc-guard'
import { registerLibraryIpc } from '../apps/desktop/src/main/library'
import { LIBRARY_CHANNELS } from '../apps/desktop/src/shared/bridge'

const { getPath, ipcMain } = vi.hoisted(() => ({
    getPath: vi.fn<(name: string) => string>(),
    ipcMain: {
        handle: vi.fn<(channel: string, handler: (event: IpcMainInvokeEvent) => unknown) => void>(),
    },
}))
vi.mock('../apps/desktop/node_modules/electron', () => ({
    app: { getPath },
    dialog: {},
    ipcMain,
    shell: {},
}))

const url = 'file:///umber/renderer/index.html'
let userData = ''

beforeEach(async () => {
    userData = await mkdtemp(join(tmpdir(), 'umber-start-'))
    trustRendererUrl(url)
})

afterEach(async () => {
    vi.restoreAllMocks()
    await rm(userData, { recursive: true })
})

test('a Pictures folder the system cannot find does not stop Umber from starting', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    getPath.mockImplementation((name) => {
        if (name === 'pictures') throw new Error("Failed to get 'pictures' path")
        return userData
    })
    await registerLibraryIpc()

    const folder = ipcMain.handle.mock.calls.find(([name]) => name === LIBRARY_CHANNELS.folder)?.[1]
    const caller = { senderFrame: { url } } as IpcMainInvokeEvent
    expect(folder?.(caller)).toBe(join('~', 'Pictures', 'Umber'))
})
