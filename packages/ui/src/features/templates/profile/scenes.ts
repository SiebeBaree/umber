import { LIFE_SCENES } from './life-scenes'
import { LINKEDIN_SCENES } from './linkedin-scenes'
import type { Platform } from './platforms'
import type { SceneCard } from './scene-card'

/** Every scene a profile's sets are dealt from. */
export const DECKS: Readonly<Record<Platform, readonly SceneCard[]>> = {
    linkedin: LINKEDIN_SCENES,
    instagram: LIFE_SCENES,
    // A dating profile has to show who you'd meet, so never from behind.
    tinder: LIFE_SCENES.filter((card) => card.gaze !== 'hidden'),
}

const BY_ID = new Map([...LINKEDIN_SCENES, ...LIFE_SCENES].map((card) => [card.id, card]))

/** The scene a planned card came from, for its tags. */
export function sceneById(id: string): SceneCard | undefined {
    return BY_ID.get(id)
}
