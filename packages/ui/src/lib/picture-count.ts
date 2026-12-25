/** "1 picture" or "3 pictures", for a sentence. */
export function pictureCount(count: number): string {
    return count === 1 ? '1 picture' : `${count} pictures`
}
