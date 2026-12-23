import { access, mkdir, open, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'

import type { LibraryFile } from '@umber/ui/library'
import { z } from 'zod'

import { writeJson } from '../mcp/preferences'
import { withAiLabel } from './ai-label'
import { extensionOf, fileStem } from './file-name'

/** Holds what each picture was made with, out of the way of the pictures. */
const DETAILS_FOLDER = '.umber'

function detailsPath(path: string): string {
    return join(dirname(path), DETAILS_FOLDER, `${basename(path)}.json`)
}

function exists(path: string): Promise<boolean> {
    return access(path).then(
        () => true,
        () => false,
    )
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
async function claimName(
    folder: string,
    stem: string,
    extension: string,
    owned: ReadonlySet<string>,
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
            const taken = error instanceof Error && 'code' in error && error.code === 'EEXIST'
            if (!taken) throw error
        }
    }
}

/**
 * Writes a creation and its details, or neither. The bytes go to a hidden file
 * first and get their name once they are all on the disk, so a crash never
 * leaves half a picture. Resolves with the path.
 */
async function writeCreation(
    folder: string,
    { id, bytes, details }: LibraryFile,
    owned: ReadonlySet<string>,
): Promise<string> {
    const file = withAiLabel(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength))
    const extension = extensionOf(file)
    if (extension === null) throw new Error('Only pictures and clips go in the folder')

    const unfinished = join(folder, DETAILS_FOLDER, `${id}.tmp`)
    const written = [unfinished]
    try {
        await writeFile(unfinished, file, { flush: true })
        const stem = fileStem(details.prompt, details.createdAt)
        const path = await claimName(folder, stem, extension, owned)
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
    /** Creation id to the file it was written to. */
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
 * renamed, moved or deleted at any time, and one that is gone counts as never
 * saved. Its name still belongs to that creation. One operation at a time, so
 * two saves cannot want the same name and the index on disk is always the last
 * one written.
 */
export class Library {
    private queue: Promise<unknown> = Promise.resolve()

    private constructor(
        private readonly options: LibraryOptions,
        private chosenFolder?: string | undefined,
        private readonly files = new Map<string, string>(),
    ) {}

    static async open(options: LibraryOptions): Promise<Library> {
        try {
            const stored: unknown = JSON.parse(await readFile(options.indexPath, 'utf8'))
            const { files, folder } = indexSchema.parse(stored)
            return new Library(options, folder, new Map(Object.entries(files)))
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

    /** Does nothing for a creation that still has its file. */
    save(file: LibraryFile): Promise<void> {
        return this.serialize(async () => {
            if ((await this.existing(file.id)) !== undefined) return
            const { folder } = this
            const made = await mkdir(join(folder, DETAILS_FOLDER), { recursive: true })
            if (made !== undefined) this.options.hide(join(folder, DETAILS_FOLDER))
            this.files.set(file.id, await writeCreation(folder, file, this.namesBesides(file.id)))
            await this.persist()
        })
    }

    trash(ids: readonly string[]): Promise<void> {
        return this.serialize(() => this.trashEach(ids))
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

    /** The path of the creation's file, unless there is none any more. */
    pathOf(id: string): Promise<string | undefined> {
        return this.serialize(() => this.existing(id))
    }

    /** Every name that belongs to another creation, folded. */
    private namesBesides(id: string): ReadonlySet<string> {
        const others = [...this.files].filter(([other]) => other !== id)
        return new Set(others.map(([, path]) => folded(path)))
    }

    private async existing(id: string): Promise<string | undefined> {
        const path = this.files.get(id)
        return path !== undefined && (await exists(path)) ? path : undefined
    }

    /** Tries every file, and rejects at the end when some would not go. */
    private async trashEach(ids: readonly string[]): Promise<void> {
        const kept: string[] = []
        for (const id of ids) {
            // oxlint-disable-next-line eslint/no-await-in-loop -- The system trash takes one at a time.
            if (await this.trashOne(id)) this.files.delete(id)
            else kept.push(id)
        }
        await this.persist()
        if (kept.length > 0) throw new Error(`${kept.length} files would not go to the trash`)
    }

    private async trashOne(id: string): Promise<boolean> {
        const path = this.files.get(id)
        if (path === undefined) return true
        try {
            if (await exists(path)) await this.options.moveToTrash(path)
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

    private serialize<T>(operation: () => Promise<T>): Promise<T> {
        const result = this.queue.then(operation)
        this.queue = result.catch(() => null)
        return result
    }
}
