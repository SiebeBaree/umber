import { expect, test } from 'vitest'

import { copyOf } from '../packages/ui/src/features/pictures/copy-of'

test('a clip that plays without sound has a copy without sound', () => {
    const picture = document.createElement('div')
    const clip = document.createElement('video')
    // The way React does it, which a clone does not take along.
    clip.muted = true
    picture.append(clip)

    const { copy } = copyOf(picture, 'z-30')
    expect(copy.querySelector('video')?.muted).toBe(true)
    copy.remove()
})
