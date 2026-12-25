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
    /** Which of these never got a file. One that was moved or deleted since did get it. */
    missing(ids: readonly string[]): Promise<readonly string[]>
    /**
     * Sees to it that the creation has a file in the folder in use, and does
     * nothing when it has one there. Resolves with false for anything but a
     * picture or a video, which gets none. Rejects when the folder cannot be written.
     */
    save(file: LibraryFile): Promise<boolean>
    /**
     * Moves the files to the system trash, also those in earlier folders. Ids
     * without a file are skipped, and so is a file that was moved or deleted.
     * Rejects when some would not go, after trying them all. A file in a folder
     * that is away counts as one of those.
     */
    trash(ids: readonly string[]): Promise<void>
    /**
     * The same for every file Umber wrote, for the settings page's erase, and later files go
     * to the usual folder again. The shell goes by its own list, so files that
     * would not go can be tried again when the gallery no longer knows them.
     */
    trashAll(): Promise<void>
    /**
     * Asks for a name and a folder and writes a copy there, which Umber does not
     * keep track of. Resolves with a name for that place, or with null when
     * someone changed their mind.
     */
    saveAs(file: LibraryFile): Promise<string | null>
    /** Asks for a folder to put several copies in. Null when someone changed their mind. */
    choosePlace(): Promise<string | null>
    /** Writes a copy there, under a name that is still free. */
    saveCopy(place: string, file: LibraryFile): Promise<void>
    /** Shows the last copy that went there in Finder or Explorer. */
    showCopy(place: string): Promise<void>
}
