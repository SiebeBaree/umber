import type { BriefSet } from '../brief-set'
import { PICTURE_MODEL } from '../template-model'
import { freshShot } from '../template-set'
import { useBriefSet, type BriefTemplate } from '../use-brief-set'
import { PRODUCT_SHOTS, productPrompt } from './product-shots'

const PRODUCT: BriefTemplate<BriefSet> = {
    maxPhotos: 4,
    model: PICTURE_MODEL,
    plan: (brief) => ({ brief, shots: PRODUCT_SHOTS.map((card) => freshShot(card)) }),
    request: (shot, { brief: { photos, text } }) => ({
        prompt: productPrompt(text, shot.scene, photos.length),
        references: photos.map((photo) => photo.file),
    }),
}

/** The product set: six shots of the thing in the photos. */
export function useProductSet() {
    return useBriefSet(PRODUCT)
}

export type ProductApi = ReturnType<typeof useProductSet>
