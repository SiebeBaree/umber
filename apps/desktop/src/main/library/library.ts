import { access, mkdir, open, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { basename, dirname, isAbsolute, join } from 'node:path'

import type { LibraryFile } from '@umber/ui/library'
import { z } from 'zod'

import { writeJson } from '../mcp/preferences'
import { oneAtATime } from '../one-at-a-time'
import { fileStem } from './file-name'
import { mediaFile } from './media-file'

/** Holds what each picture was made with, out of the way of the pictures. */
const DETAILS_FOLDER = '.umber'

function detailsPath(path: string): string {
    return join(dirname(path), DETAILS_FOLDER, `${basename(path)}.json`)
}

function codeOf(error: unknown): unknown {
    return error instanceof Error && 'code' in error ? error.code : undefined
}

/** Rejects when it cannot tell, like in a folder Umber may not look into. */
async function exists(path: string): Promise<boolean> {
    try {
        await access(path)
        return true
    } catch (error: unknown) {
        const code = codeOf(error)
        if (code === 'ENOENT' || code === 'ENOTDIR') return false
        throw error
    }
}

/** Where macOS and Linux put the drives that are plugged in. */
const DRIVES = /^\/(?:Volumes|mnt|run|(?:run\/)?media(?:\/[^/]+)?)?$/u

/**
 * Whether a folder that is not there comes back with its drive. Any other was
 * moved or deleted by its owner.
 */
async function isUnplugged(folder: string): Promise<boolean> {
    const around = dirname(folder)
    // On Windows a drive that is away takes its letter along.
    if (around === folder) return true
    return (await exists(around)) ? DRIVES.test(around) : isUnplugged(around)
}

/** Two paths that macOS and Windows take for the same file become equal. */
function folded(path: string): string {
    return path.normalize().toLowerCase()
}

/**
 * Takes the first free name by creating the file, which the disk does for one
 * asker only. Whatever has the name already stays as it is. A name in `owned`
 * (folded) is passed over even when its file is gone, or two creations would
 * point at one file and trashing the older would take the newer.
 */
export async function claimName(
    folder: string,
    stem: string,
    extension: string,
    owned: ReadonlySet<string> = new Set(),
): Promise<string> {
    for (let copy = 1; ; copy++) {
        const name = copy === 1 ? stem : `${stem} ${copy}`
        const path = join(folder, `${name}.${extension}`)
        if (owned.has(folded(path))) continue
        try {
            // oxlint-disable-next-line eslint/no-await-in-loop -- The next name depends on this one.
            const file = await open(path, 'wx')
            // oxlint-disable-next-line eslint/no-await-in-loop
            await file.close()
            return path
        } catch (error: unknown) {
            if (codeOf(error) !== 'EEXIST') throw error
        }
    }
}

/**
 * Writes a creation and its details, or neither. The bytes go to a hidden file
 * first and get their name once they are all on the disk, so a crash never
 * leaves half a picture. Resolves with the path, or with null for anything but a
 * picture or a clip.
 */
async function writeCreation(
    folder: string,
    { id, bytes, details }: LibraryFile,
    owned: ReadonlySet<string>,
): Promise<string | null> {
    const media = mediaFile(bytes)
    if (media === null) return null

    const unfinished = join(folder, DETAILS_FOLDER, `${id}.tmp`)
    const written = [unfinished]
    try {
        await writeFile(unfinished, media.file, { flush: true })
        const stem = fileStem(details.prompt, details.createdAt)
        const path = await claimName(folder, stem, media.extension, owned)
        written.push(path, detailsPath(path))
        const createdAt = new Date(details.createdAt).toISOString()
        await writeFile(detailsPath(path), JSON.stringify({ id, ...details, createdAt }, null, 4))
        await rename(unfinished, path)
        return path
    } catch (error: unknown) {
        await Promise.allSettled(written.map((path) => rm(path, { force: true })))
        throw error
    }
}

const indexSchema = z.object({
    /** Absent until someone picks another folder than the usual one. */
    folder: z.string().optional(),
    /** Every file that was written, with the id of its creation. */
    files: z.record(z.string(), z.string()),
})

interface LibraryOptions {
    /** Where the choice of folder and the list of files are remembered. */
    readonly indexPath: string
    readonly defaultFolder: string
    readonly moveToTrash: (path: string) => Promise<void>
    /** Called for the details folder when it is made, for systems that do not go by the dot. */
    readonly hide: (path: string) => void
}

/**
 * The gallery's copies in a normal folder. Files are the owner's: they may be
 * renamed, moved or deleted at any time, and one that is gone only comes back
 * when its creation is saved again. Its name still belongs to that creation. One
 * operation at a time, so two saves cannot want the same name and the index on
 * disk is always the last one written.
 */
export class Library {
    private readonly serialize = oneAtATime()

    private constructor(
        private readonly options: LibraryOptions,
        private chosenFolder?: string | undefined,
        /** Path to creation id. A creation has one in every folder it was saved to. */
        private readonly files = new Map<string, string>(),
    ) {}

    static async open(options: LibraryOptions): Promise<Library> {
        try {
            const stored: unknown = JSON.parse(await readFile(options.indexPath, 'utf8'))
            const { files, folder } = indexSchema.parse(stored)
            // The first builds with a folder wrote them the other way around.
            const byPath = Object.entries(files).map(([path, id]) =>
                isAbsolute(path) ? ([path, id] as const) : ([id, path] as const),
            )
            return new Library(options, folder, new Map(byPath))
        } catch {
            // Nothing saved yet, or nothing readable. The pictures themselves are not affected.
            return new Library(options)
        }
    }

    get folder(): string {
        return this.chosenFolder ?? this.options.defaultFolder
    }

    /** Later files go here. The ones already written stay where they are. */
    useFolder(folder: string): Promise<void> {
        return this.serialize(async () => {
            await this.persist(folder)
            this.chosenFolder = folder
        })
    }

    /** Which of these never got a file. One that was moved or deleted since did get it. */
    missing(ids: readonly string[]): readonly string[] {
        const saved = new Set(this.files.values())
        return ids.filter((id) => !saved.has(id))
    }

    /**
     * Sees to it that the creation has a file in the folder in use. The ones in
     * earlier folders stay. Resolves with false when it is no picture or clip.
     */
    save(file: LibraryFile): Promise<boolean> {
        return this.serialize(async () => {
            const { folder } = this
            if (await this.isHere(file.id)) return true
            const made = await mkdir(join(folder, DETAILS_FOLDER), { recursive: true })
            if (made !== undefined) this.options.hide(join(folder, DETAILS_FOLDER))
            const path = await writeCreation(folder, file, this.namesBesides(file.id))
            if (path === null) return false
            this.files.set(path, file.id)
            await this.persist()
            return true
        })
    }

    trash(ids: readonly string[]): Promise<void> {
        return this.serialize(() => this.trashEach(ids.flatMap((id) => this.pathsOf(id))))
    }

    /**
     * Everything it ever wrote, and then the choice of folder. With files that
     * would not go it rejects first, and both are still there for the next try.
     */
    trashAll(): Promise<void> {
        return this.serialize(async () => {
            await this.trashEach([...this.files.keys()])
            this.chosenFolder = undefined
            await this.persist()
        })
    }

    /** Every name that belongs to another creation, folded. */
    private namesBesides(id: string): ReadonlySet<string> {
        const others = [...this.files].filter(([, other]) => other !== id)
        return new Set(others.map(([path]) => folded(path)))
    }

    private pathsOf(id: string): readonly string[] {
        return [...this.files].flatMap(([path, owner]) => (owner === id ? path : []))
    }

    private isInFolder(path: string): boolean {
        return folded(path) === folded(join(this.folder, basename(path)))
    }

    /** Whether the creation has a file in the folder in use. */
    private async isHere(id: string): Promise<boolean> {
        const here = this.pathsOf(id).filter((path) => this.isInFolder(path))
        return (await Promise.all(here.map((path) => exists(path)))).includes(true)
    }

    /** Tries every file, and rejects at the end when some would not go. */
    private async trashEach(paths: readonly string[]): Promise<void> {
        for (const path of paths) {
            // oxlint-disable-next-line eslint/no-await-in-loop -- The system trash takes one at a time.
            if (await this.trashOne(path)) this.files.delete(path)
        }
        await this.persist()
        const kept = paths.filter((path) => this.files.has(path))
        if (kept.length > 0) throw new Error(`${kept.length} files would not go to the trash`)
    }

    private async trashOne(path: string): Promise<boolean> {
        const folder = dirname(path)
        try {
            if (await exists(path)) await this.options.moveToTrash(path)
            else if (!(await exists(folder)) && (await isUnplugged(folder))) return false
            const details = detailsPath(path)
            // Out of sight, so where there is no trash nobody else would ever delete them.
            if (await exists(details)) {
                await this.options.moveToTrash(details).catch(() => rm(details))
            }
            return true
        } catch (error: unknown) {
            console.warn('Could not move a file to the trash', error)
            return false
        }
    }

    private persist(folder = this.chosenFolder): Promise<void> {
        return writeJson(this.options.indexPath, {
            folder,
            files: Object.fromEntries(this.files),
        })
    }
}
