import { execFile } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, sep } from 'node:path'

import { app, dialog, ipcMain, shell } from 'electron'
import { z } from 'zod'

import { LIBRARY_CHANNELS } from '../../shared/bridge'
import { rendererOnly } from '../ipc-guard'
import { choosePlace, saveAs, saveCopy, showCopy } from './copies'
import { Library } from './library'

const id = z.uuid()

/** What the app may send. Unknown details are dropped rather than written down. */
const creation = z.object({
    id,
    bytes: z.instanceof(Uint8Array),
    details: z.object({
        prompt: z.string(),
        modelId: z.string(),
        modelName: z.string(),
        via: z.string(),
        ratio: z.string(),
        resolution: z.string().optional(),
        quality: z.string().optional(),
        durationSeconds: z.number().optional(),
        cost: z.number().optional(),
        createdAt: z.number(),
    }),
})

/** The dot hides a folder everywhere but on Windows, which has a flag for it. */
function hide(path: string): void {
    if (process.platform !== 'win32') return
    // By its full path, or a file of the same name next to Umber would run instead.
    const attrib = join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'attrib.exe')
    execFile(attrib, ['+h', path], (error) => {
        if (error !== null) console.warn('Could not hide', path, error)
    })
}

/** `~/Pictures/Umber`, the way people on macOS and Linux write it. */
function shown(folder: string): string {
    const home = homedir() + sep
    return process.platform !== 'win32' && folder.startsWith(home)
        ? join('~', folder.slice(home.length))
        : folder
}

/**
 * Windows cannot name a Pictures folder that was moved to a drive or a cloud
 * that is gone, and Electron throws then. That must not keep Umber from opening.
 */
function picturesFolder(): string {
    try {
        return app.getPath('pictures')
    } catch (error) {
        console.warn('Could not find the Pictures folder', error)
        return join(homedir(), 'Pictures')
    }
}

async function chooseFolder(library: Library): Promise<string> {
    const { filePaths } = await dialog.showOpenDialog({
        defaultPath: library.folder,
        buttonLabel: 'Choose',
        properties: ['openDirectory', 'createDirectory'],
    })
    const [folder] = filePaths
    if (folder !== undefined) await library.useFolder(folder)
    return shown(library.folder)
}

async function openFolder(library: Library): Promise<void> {
    await mkdir(library.folder, { recursive: true })
    const problem = await shell.openPath(library.folder)
    if (problem !== '') throw new Error(problem)
}

function registerCopiesIpc(): void {
    ipcMain.handle(
        LIBRARY_CHANNELS.saveAs,
        rendererOnly((file: unknown) => saveAs(creation.parse(file))),
    )
    ipcMain.handle(LIBRARY_CHANNELS.choosePlace, rendererOnly(choosePlace))
    ipcMain.handle(
        LIBRARY_CHANNELS.saveCopy,
        rendererOnly((place: unknown, file: unknown) =>
            saveCopy(id.parse(place), creation.parse(file)),
        ),
    )
    ipcMain.handle(
        LIBRARY_CHANNELS.showCopy,
        rendererOnly((place: unknown) => showCopy(id.parse(place))),
    )
}

/** The folder on disk. Paths stay on this side: the app only ever names a creation. */
export async function registerLibraryIpc(): Promise<void> {
    const library = await Library.open({
        indexPath: join(app.getPath('userData'), 'library.json'),
        defaultFolder: join(picturesFolder(), 'Umber'),
        moveToTrash: (path) => shell.trashItem(path),
        hide,
    })

    ipcMain.handle(
        LIBRARY_CHANNELS.folder,
        rendererOnly(() => shown(library.folder)),
    )
    ipcMain.handle(
        LIBRARY_CHANNELS.chooseFolder,
        rendererOnly(() => chooseFolder(library)),
    )
    ipcMain.handle(
        LIBRARY_CHANNELS.openFolder,
        rendererOnly(() => openFolder(library)),
    )
    ipcMain.handle(
        LIBRARY_CHANNELS.missing,
        rendererOnly((ids: unknown) => library.missing(z.array(id).parse(ids))),
    )
    ipcMain.handle(
        LIBRARY_CHANNELS.save,
        rendererOnly((file: unknown) => library.save(creation.parse(file))),
    )
    ipcMain.handle(
        LIBRARY_CHANNELS.trash,
        rendererOnly((ids: unknown) => library.trash(z.array(id).parse(ids))),
    )
    ipcMain.handle(
        LIBRARY_CHANNELS.trashAll,
        rendererOnly(() => library.trashAll()),
    )
    registerCopiesIpc()
}
