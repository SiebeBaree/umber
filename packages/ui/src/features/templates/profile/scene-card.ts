import type { Slot } from './platforms'

/**
 * One photo Templates can plan, written out by hand.
 *
 * The prompt is a short description of a photo that could exist: what the
 * person is doing, what they wear, where, in which light and from how far. It
 * is what the user reads and edits, so it is plain prose with no hidden parts.
 * Who the person is and what kind of camera it was come from `compose-prompt`.
 *
 * It never describes the person, since nothing here knows who they are, and
 * says "they" where it has to say something.
 *
 * The tags repeat what the prompt says, for the picker. They are what keeps a
 * set from showing the same sweater twice or two photos from one afternoon.
 */
export interface SceneCard {
    /** Stable across releases: recent sets are remembered by it. */
    readonly id: string
    /** Shown under the photo. */
    readonly title: string
    readonly slot: Slot
    readonly place: Place
    readonly outfit: Outfit
    readonly pose: Pose
    readonly light: Light
    readonly framing: Framing
    readonly shotBy: ShotBy
    readonly gaze: Gaze
    readonly prompt: string
}

export type Place =
    | 'balcony'
    | 'bar'
    | 'beach'
    | 'boat'
    | 'cafe'
    | 'campsite'
    | 'canteen'
    | 'car'
    | 'desk'
    | 'doorstep'
    | 'festival'
    | 'forest'
    | 'garden'
    | 'gym'
    | 'hallway'
    | 'kitchen'
    | 'laundromat'
    | 'library'
    | 'lift'
    | 'living-room'
    | 'market'
    | 'meeting-room'
    | 'mountain'
    | 'museum'
    | 'old-town'
    | 'park'
    | 'restaurant'
    | 'rooftop'
    | 'shop'
    | 'square'
    | 'stairs'
    | 'station'
    | 'street'
    | 'train'
    | 'venue'
    | 'viewpoint'
    | 'waterside'
    | 'workshop'

export type Outfit =
    | 'apron'
    | 'blazer'
    | 'cardigan'
    | 'checked-shirt'
    | 'coat'
    | 'denim-jacket'
    | 'dungarees'
    | 'fleece'
    | 'formal'
    | 'gilet'
    | 'hoodie'
    | 'leather-jacket'
    | 'light-jacket'
    | 'linen-shirt'
    | 'overshirt'
    | 'polo'
    | 'puffer'
    | 'raincoat'
    | 'roll-neck'
    | 'shirt'
    | 'sportswear'
    | 'striped-top'
    | 'sweater'
    | 'sweatshirt'
    | 'tshirt'

/** What the body and the hands are doing, whichever of the two you notice first. */
export type Pose =
    | 'arm-out'
    | 'arms-folded'
    | 'at-a-table'
    | 'carrying'
    | 'crouching'
    | 'eating'
    | 'hands-busy'
    | 'hands-in-pockets'
    | 'holding-cup'
    | 'in-motion'
    | 'leaning'
    | 'looking-back'
    | 'lying'
    | 'mid-gesture'
    | 'on-the-ground'
    | 'railing'
    | 'reaching'
    | 'reading'
    | 'seated'
    | 'standing'
    | 'walking'

export type Light =
    | 'dusk'
    | 'flash'
    | 'indoor'
    | 'low-sun'
    | 'night'
    | 'overcast'
    | 'rain'
    | 'shade'
    | 'snow'
    | 'sun'
    | 'window'

/** Head and shoulders, waist or knees up, head to toe, or small in the place. */
export type Framing = 'close' | 'half' | 'full' | 'wide'

/** Who holds the camera, which decides the angle and how posed it looks. */
export type ShotBy = 'friend' | 'self-timer' | 'selfie' | 'mirror'

/** Where they look. Hidden is seen from behind, which a dating profile can't use. */
export type Gaze = 'camera' | 'away' | 'hidden'
