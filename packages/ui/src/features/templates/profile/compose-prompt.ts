import type { Shot } from '../template-set'
import type { Platform } from './platforms'
import type { ShotBy } from './scene-card'
import { sceneById } from './scenes'

/**
 * What every prompt carries around its scene: who the person is, what kind of
 * camera this was, and what makes a photo look like nobody worked on it. All of
 * it stays out of the editable text, so an edit to a scene can never drop the
 * part that keeps the face.
 */

/**
 * Who it is, for however many of the user's photos go along.
 *
 * The references are for the person and nothing else. People upload selfies,
 * filtered and portrait-mode shots, and a model that copies those brings the
 * smoothing and the stretched nose along, or pastes the face in sharper than
 * everything around it.
 */
function identityRules(photos: number): string {
    const [which, them] =
        photos === 1
            ? ['Image 1 is a reference photo of one real adult.', 'it']
            : [`Images 1 to ${photos} are reference photos of one real adult.`, 'them']

    return [
        `${which} The photo you make shows this exact person, and their own family must recognise them at a glance.`,
        'Keep the shape of the face, the age, the skin tone, the build, the hairline and the length and colour of the hair. Keep glasses, facial hair, moles, freckles, scars, piercings and tattoos exactly where they are, and add none that are not there. Whatever is uneven about the face and teeth stays uneven.',
        'Do not make them younger, slimmer, smoother or more attractive, and give them no makeup they do not already wear.',
        `Take only the person from ${them}. Leave the pose, expression, clothes, place, light, filters and lens behind, since some references may be selfies or edited. They are an adult and fully dressed.`,
    ].join(' ')
}

/** LinkedIn: somebody at work with a better camera than a phone, and no lamps. */
const COLLEAGUE_CAMERA =
    'A colleague took this with a decent camera, close enough to keep talking, using only the light described above. The eyes are in focus. The room behind is slightly soft and still easy to recognise. There is some space around the head, so it also works as a small round picture.'

/** Everywhere else it is a phone, and how it is held decides what goes wrong. */
const PHONE_CAMERA: Readonly<Record<ShotBy, string>> = {
    friend: 'A friend took this on an ordinary phone without thinking about it, using only the light described above. The phone set the exposure by itself, so bright sky and windows may go white and dark corners are noisy. Colours are natural and a little flat. The background stays easy to make out. The frame is a degree or two off level, with something half cut off at the edge.',
    'self-timer':
        'An ordinary phone took this by itself on a timer, propped against something, using only the light described above. The angle is a bit low and the framing is a guess, with too much room on one side. Bright windows may go white and dark corners are noisy. Colours are natural and a little flat. The background stays easy to make out.',
    selfie: 'They took this with the front camera of an ordinary phone, using only the light described above. Colours are natural and a little flat, bright sky may go white, and fine detail is slightly mushy the way small front cameras make it. The background stays easy to make out.',
    mirror: 'They took this in a mirror with an ordinary phone, using only the light described above. Smudges on the glass, a slightly crooked frame and some noise in the darker parts. Colours are natural and a little flat.',
}

const REALISM_RULES = [
    'It has to pass for a photo from an ordinary day.',
    'Skin has pores, fine lines, small marks, uneven colour and a bit of shine. A few hairs are out of place. Clothes are worn, creased and sit a little wrong. The light falls unevenly on the face.',
    'The person is exactly as sharp, as noisy and as lit as the things next to them, and casts the shadow that belongs there. Hands really hold and touch what they are using.',
    'Other people are strangers who look elsewhere, stand further back or are cut off by the frame. Writing on signs, screens and labels is too small or too far away to read.',
    'No retouching, no colour grading and no text, logo or border on top.',
].join(' ')

/** The full prompt one photo is rendered from. */
export function composePrompt(
    { card, scene }: Pick<Shot, 'card' | 'scene'>,
    platform: Platform,
    photos: number,
): string {
    const shotBy = sceneById(card.id)?.shotBy ?? 'friend'
    const camera = platform === 'linkedin' ? COLLEAGUE_CAMERA : PHONE_CAMERA[shotBy]

    return [identityRules(photos), scene.trim(), camera, REALISM_RULES].join('\n\n')
}
