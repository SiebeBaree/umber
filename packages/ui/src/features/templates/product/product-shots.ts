import type { ShotCard } from '../template-set'

/** The six pictures a product page needs. The ids name the exported files. */
export const PRODUCT_SHOTS: readonly ShotCard[] = [
    {
        id: 'on-white',
        title: 'On white',
        ratio: '1:1',
        prompt: 'The product straight from the front, upright and alone on a pure white background, filling about four fifths of the frame. Soft even light from both sides and a short soft shadow right under it. Sharp from the nearest edge to the furthest.',
    },
    {
        id: 'three-quarter',
        title: 'Three quarter',
        ratio: '1:1',
        prompt: 'The product turned about a third to one side and seen from slightly above, alone on a light grey surface that curves up into the background. One large soft light from the left, so the front is bright and the side a shade darker. A soft shadow falls to the right. It fills about two thirds of the frame.',
    },
    {
        id: 'in-use',
        title: 'In use',
        ratio: '1:1',
        prompt: 'An adult hand using the product the way it is meant to be used, from close by. Normal skin with lines and short plain nails, the cuff of a sweater at the edge of the frame, no face. Daylight from a window and an ordinary room out of focus behind. The fingers leave the label free.',
    },
    {
        id: 'at-home',
        title: 'At home',
        ratio: '1:1',
        prompt: 'The product on a wooden table in a home where people live, in the room where it would be used. Two or three ordinary things near it that belong there, a little out of order. Morning light from a window on one side. Taken at table height, the product sharp and the biggest thing in the frame, the room soft behind it.',
    },
    {
        id: 'close-up',
        title: 'Close up',
        ratio: '1:1',
        prompt: 'So close to the product that only part of it fits in the frame. Low light across the surface shows what it is made of: the grain, the weave, an edge, the print. One area is sharp and the rest falls out of focus. Taken a little from the side.',
    },
    {
        id: 'flat-lay',
        title: 'Flat lay',
        ratio: '1:1',
        prompt: 'Straight down from above, the product in the middle of plain linen with three small things around it that belong to using it. Wide gaps between everything. Soft daylight from the top left, with short shadows that all fall the same way.',
    },
]

const LOOK =
    'A real photograph. The product has its true size next to everything around it, and rests on something with its full weight. One product, unless the photos show a set. No added text, logo, sticker or watermark.'

/**
 * The full prompt for one shot: the shot, which product it is and what has to
 * stay true. The shot leads, since the gallery names a picture by the start of
 * its prompt.
 */
export function productPrompt(words: string, scene: string, photos: number): string {
    const which =
        photos === 1
            ? 'The product is the one in image 1.'
            : `The product is the one in images 1 to ${photos}, seen from different sides.`

    return [
        scene.trim(),
        `${which}${words === '' ? '' : ` In the seller's words: ${words}`}`,
        'The new photo shows that exact object. Same shape and proportions, same parts in the same places, same colours and materials, and the same label with the same words, letters and logo in the same spot. Do not tidy it up, restyle it or improve it. What the photos do not show stays turned away or out of the frame, never guessed. Their background, surface and light stay behind.',
        LOOK,
    ].join('\n\n')
}
