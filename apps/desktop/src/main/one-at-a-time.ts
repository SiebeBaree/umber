/**
 * Runs whatever it is given one after another, for work that would undo or miss
 * what another one is doing at that moment, like writing the same file. One that
 * fails does not hold up the next.
 */
export function oneAtATime() {
    let last: Promise<unknown> = Promise.resolve()

    return <T>(work: () => Promise<T>): Promise<T> => {
        const result = last.then(work)
        last = result.catch(() => null)
        return result
    }
}
