import type { ShotCard } from '../template-set'

/**
 * The pictures of a website set, and the rules around their text.
 *
 * The three directions differ in what they are, a photograph, a still life and
 * an illustration, because three colours of the same picture are no choice.
 * None of them knows the subject: that comes from the sentence in the bar.
 */
export const DIRECTIONS: readonly ShotCard[] = [
    {
        id: 'photograph',
        title: 'Photograph',
        ratio: '16:9',
        prompt: 'A photograph of one real moment where this happens. One adult, or only their hands, busy with it in the place where it belongs, seen from the side and not posing. Daylight from a window, soft shadows, natural muted colours with one warm accent. What matters sits in the right third. The left half is calm, a plain wall or an empty stretch of the room, with space for a headline.',
    },
    {
        id: 'still-life',
        title: 'Still life',
        ratio: '16:9',
        prompt: 'A still life of two or three real objects that stand for this, on a plain coloured surface against a wall of the same colour. One hard light from the upper left and one long clean shadow. Two colours, plus those of the objects themselves. Seen from slightly above, every object sharp and with air around it. They stand to the right. The left half is empty.',
    },
    {
        id: 'illustration',
        title: 'Illustration',
        ratio: '16:9',
        prompt: 'An illustration of one scene from this, in flat shapes like a screen print. Four colours on warm off-white paper, a little grain in the ink, no outlines and no gradients. One clear subject, large and to the right, partly cut off by the edge. The left half is open paper.',
    },
]

/** Everything that follows the chosen direction. The ids name the exported files. */
export const FOLLOW_UPS: readonly ShotCard[] = [
    {
        id: 'section-1',
        title: 'Section 1',
        ratio: '4:3',
        prompt: 'A close look at one detail from the world of the main picture: a material, a tool or a pair of hands at work, filling about two thirds of the frame. Seen from nearer and from another side than the main picture. A plain background.',
    },
    {
        id: 'section-2',
        title: 'Section 2',
        ratio: '4:3',
        prompt: 'The same world from further away: the whole place, with one small point of interest off centre and a lot of quiet space around it. Another moment than the main picture, with something else going on.',
    },
    {
        id: 'share',
        title: 'Share image',
        ratio: '16:9',
        exportSize: { width: 1200, height: 630 },
        prompt: 'The subject of the main picture once more, alone, large and in the middle, so it still reads when the picture is the size of a stamp. A plain background in the main colour. Nothing that matters close to the top or bottom edge.',
    },
    {
        id: 'icon',
        title: 'App icon',
        ratio: '1:1',
        exportSize: { width: 512, height: 512 },
        prompt: 'One simple symbol taken from the main picture, centred, about two thirds as wide as the frame. Bold shapes in at most three colours, clear at the size of a browser tab. One flat background colour runs to all four edges. Square corners, no frame, no shadow around the edge.',
    },
]

const RULES =
    'Someone who reads that sentence and sees this picture should think the two belong together. Show the thing itself, its place or its people. Show no laptop, phone or screen unless the sentence is about one. A single picture, not a collage. No words, letters, numbers, logos, buttons or watermark. Any people are adults and fully dressed.'

/** The full prompt for a direction, with however many pictures were added for style. */
export function directionPrompt(brief: string, scene: string, styles: number): string {
    const which = styles === 1 ? 'Image 1 has' : `Images 1 to ${styles} have`

    return [
        `This is the main picture at the top of a website. In the owner's words, the website is about: ${brief}`,
        ...(styles === 0
            ? []
            : [
                  `${which} the look the owner likes. Take over the colours, the light and the mood, and leave the subjects behind.`,
              ]),
        scene.trim(),
        RULES,
    ].join('\n\n')
}

/** The full prompt for a picture that follows the chosen direction, which goes along as image 1. */
export function followUpPrompt(brief: string, scene: string): string {
    return [
        `Image 1 is the main picture of a website. In the owner's words, the website is about: ${brief}`,
        'Make the next picture for the same website, as if the same person made both on the same day. Same medium, same colours, same light, same grain and the same amount of detail as image 1. Not a copy or a crop of it.',
        scene.trim(),
        RULES,
    ].join('\n\n')
}
