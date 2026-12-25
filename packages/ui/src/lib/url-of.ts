const urls = new WeakMap<Blob, string>()

const unused = new FinalizationRegistry<string>((url) => {
    URL.revokeObjectURL(url)
})

/**
 * The URL to show a file at. It is made the first time somebody asks, stays the
 * same for as long as anything holds that file, and goes away with it.
 */
export function urlOf(file: Blob): string {
    const known = urls.get(file)

    if (known !== undefined) {
        return known
    }

    const url = URL.createObjectURL(file)
    urls.set(file, url)
    unused.register(file, url)

    return url
}
