import { urlOf } from './url-of'

/** Saves a file to the computer, the way pressing a download link does. */
export function saveFile(file: Blob, name: string): void {
    const anchor = document.createElement('a')

    anchor.href = urlOf(file)
    anchor.download = name
    document.body.append(anchor)
    anchor.click()
    anchor.remove()
}
