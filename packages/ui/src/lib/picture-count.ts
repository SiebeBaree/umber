/** "1 picture" or "3 pictures", for a sentence. */
export function pictureCount(count: number, word = 'picture'): string {
    return count === 1 ? `1 ${word}` : `${count} ${word}s`
}

type Made = readonly { readonly kind: 'image' | 'video' }[]

/** What to call these. With a picture among them, videos are called pictures too. */
export function wordFor(made: Made): 'picture' | 'video' {
    return made.length > 0 && made.every(({ kind }) => kind === 'video') ? 'video' : 'picture'
}

/** "1 video" or "3 pictures", by what they are. */
export function countOf(made: Made): string {
    return pictureCount(made.length, wordFor(made))
}
