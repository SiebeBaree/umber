/**
 * A copy of a picture that lies over the page, right where the picture is seen.
 * `layer` says what else it lies over. Whoever asks for it also removes it.
 */
export function copyOf(picture: HTMLElement, layer: 'z-15' | 'z-30') {
    const place = picture.getBoundingClientRect()
    const copy = document.createElement('div')

    copy.className = `pointer-events-none fixed ${layer}`
    copy.append(picture.cloneNode(true))
    Object.assign(copy.style, {
        left: `${place.x}px`,
        top: `${place.y}px`,
        width: `${place.width}px`,
        height: `${place.height}px`,
    })
    document.body.append(copy)

    // It has all of it been seen already, so it does not come up again. The file
    // still has to load in here, and until then the small copy under it is seen.
    for (const image of copy.querySelectorAll('img')) {
        image.decoding = 'sync'
        image.classList.remove('invisible')
    }

    for (const animation of copy.getAnimations({ subtree: true })) {
        animation.finish()
    }

    return { copy, place }
}
