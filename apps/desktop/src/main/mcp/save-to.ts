import { constants } from 'node:fs'
import { access, open, realpath, rm, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, isAbsolute, join, parse, relative, sep } from 'node:path'

import { AgentError, type MediaFile, type MediaKind } from '@umber/ui/mcp'

/**
 * Where an agent may have its results written.
 *
 * Any program on this computer can call Umber, and an agent may run in a
 * sandbox that Umber does not. So a path is only good for one thing: adding a
 * new picture or clip to an existing, visible folder in the user's home.
 */

/** The names a file may be asked for. What lands gets the ending that fits it. */
const EXTENSIONS: Readonly<Record<MediaKind, readonly string[]>> = {
    image: ['.png', '.jpg', '.jpeg', '.webp', '.gif'],
    video: ['.mp4', '.webm', '.mov'],
}

/** Folders in the home folder that belong to the system and to other apps. */
const SYSTEM_FOLDERS: ReadonlySet<string> = new Set(['library', 'appdata'])

/** Characters Windows reads as something other than a name, and control characters. */
// oxlint-disable-next-line eslint/no-control-regex -- A control character in a name is what this refuses.
const UNSAFE_NAME = /[<>:"|?*\u0000-\u001F]/u

const INSTEAD = 'Leave saveTo out and copy the file from the path in the result.'

export interface SaveTarget {
    /** The real folder, with every link in the path followed. */
    readonly folder: string
    /** What to call the files, without an ending. Null keeps the name Umber gives them. */
    readonly name: string | null
}

/** The real folder behind `path`, or an error that tells the agent what to use instead. */
async function allowedFolder(path: string): Promise<string> {
    const folder = await realpath(path).catch(() => {
        throw new AgentError(`The folder ${path} does not exist. Create it, then try again.`)
    })
    const inHome = relative(await realpath(homedir()), folder)
    const [top = '', ...deeper] = inHome.split(sep)
    // Another drive on Windows has no relative path, so it comes back absolute.
    if (top === '..' || isAbsolute(inHome))
        throw new AgentError(
            `Umber only saves inside the user's home folder, and ${folder} is outside it. ${INSTEAD}`,
        )
    if ([top, ...deeper].some((part) => part.startsWith('.')))
        throw new AgentError(
            `Umber does not save into hidden folders, and ${folder} is in one. ${INSTEAD}`,
        )
    if (SYSTEM_FOLDERS.has(top.toLowerCase()))
        throw new AgentError(
            `Umber does not save into system folders, and ${folder} is in one. ${INSTEAD}`,
        )
    await access(folder, constants.W_OK).catch(() => {
        throw new AgentError(`Umber may not write in ${folder}. ${INSTEAD}`)
    })
    return folder
}

/**
 * Checks a `saveTo` path. Run it before anything is paid for, and again right
 * before writing, because a folder can become a link in the meantime.
 */
export async function resolveSaveTo(path: string, kind: MediaKind): Promise<SaveTarget> {
    if (!isAbsolute(path))
        throw new AgentError(`saveTo has to be an absolute path, and ${path} is not one.`)
    const existing = await stat(path).catch(() => null)
    if (existing?.isDirectory()) return { folder: await allowedFolder(path), name: null }
    const { dir, ext, name } = parse(path)
    if (!EXTENSIONS[kind].includes(ext.toLowerCase()))
        throw new AgentError(
            `saveTo has to be a folder that exists or a file name that ends in ${EXTENSIONS[kind].join(', ')}. ${path} is neither.`,
        )
    if (name.startsWith('.') || UNSAFE_NAME.test(name))
        throw new AgentError(`${name}${ext} is not a file name Umber can use. Pick a plain one.`)
    return { folder: await allowedFolder(dir), name }
}

function isTaken(error: unknown): boolean {
    return error instanceof Error && 'code' in error && error.code === 'EEXIST'
}

/** Creates the file or fails. `wx` never opens what is there, not even through a link. */
async function create(path: string, bytes: Uint8Array): Promise<void> {
    const file = await open(path, 'wx')
    try {
        await file.writeFile(bytes)
        await file.close()
    } catch (error: unknown) {
        await file.close().catch(() => null)
        await rm(path, { force: true })
        throw error
    }
}

/** Writes a new file next to what is there: hero.png, then hero-2.png. Resolves with its path. */
export async function writeNew(
    { folder, name }: SaveTarget,
    { bytes, fileName }: Pick<MediaFile, 'bytes' | 'fileName'>,
): Promise<string> {
    const made = parse(basename(fileName))
    for (let number = 1; ; number += 1) {
        const suffix = number === 1 ? '' : `-${number}`
        const path = join(folder, `${name ?? made.name}${suffix}${made.ext}`)
        try {
            // oxlint-disable-next-line eslint/no-await-in-loop -- The next name is only tried once this one is taken.
            await create(path, bytes)
            return path
        } catch (error: unknown) {
            if (!isTaken(error) || number === 1000) throw error
        }
    }
}
