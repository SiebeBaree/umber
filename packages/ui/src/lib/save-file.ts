/** Long enough for the shell to have taken the file off its URL. */
const REVOKE_AFTER_MS = 60_000

/**
 * Saves a file to the computer, the way pressing a download link does. Give it
 * the file, or the URL of one that is already on screen.
 */
export function saveFile(source: Blob | string, name: string): void {
    const url = typeof source === 'string' ? source : URL.createObjectURL(source)
    const anchor = document.createElement('a')

    anchor.href = url
    anchor.download = name
    document.body.append(anchor)
    anchor.click()
    anchor.remove()

    // A URL that was handed in belongs to whoever made it.
    if (url !== source) {
        setTimeout(() => {
            URL.revokeObjectURL(url)
        }, REVOKE_AFTER_MS)
    }
}
