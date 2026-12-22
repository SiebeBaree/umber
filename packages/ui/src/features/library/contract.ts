/**
 * The folder on disk that mirrors the gallery, as the desktop shell offers it.
 *
 * Umber's own database stays the source. The folder is a second copy with
 * readable names, for Finder, Lightroom and backups. The shell keeps the paths
 * to itself: the app only ever names a creation by its id.
 */

/** What gets written next to a file, so it can be made again without Umber. */
interface LibraryDetails {
    readonly prompt: string
    readonly modelId: string
    readonly modelName: string
    /** Whose key paid for the run. */
    readonly via: string
    readonly ratio: string
    readonly resolution?: string | undefined
    readonly quality?: string | undefined
    readonly durationSeconds?: number | undefined
    readonly cost?: number | undefined
    readonly createdAt: number
}

export interface LibraryFile {
    /** The creation's id. The shell remembers which file belongs to it. */
    readonly id: string
    readonly bytes: Uint8Array
    readonly details: LibraryDetails
}

export interface LibraryBridge {
    /** Where the files go right now, ready to show. */
    folder(): Promise<string>
    /** Opens the system's folder picker. Resolves with the folder in use afterwards. */
    chooseFolder(): Promise<string>
    /** Shows the folder itself in Finder or Explorer. */
    openFolder(): Promise<void>
    /** Does nothing for a creation that still has its file. Rejects when the folder cannot be written. */
    save(file: LibraryFile): Promise<void>
    /**
     * Moves the files to the system trash. Ids without a file are skipped, and
     * so is a file that was moved or deleted. Rejects when some would not go,
     * after trying them all.
     */
    trash(ids: readonly string[]): Promise<void>
    /**
     * The same for every file Umber wrote, for Erase all data, and later files go
     * to the usual folder again. The shell goes by its own list, so files that
     * would not go can be tried again when the gallery no longer knows them.
     */
    trashAll(): Promise<void>
    /** Shows the file in Finder or Explorer. Resolves with false when the creation has no file. */
    reveal(id: string): Promise<boolean>
}
