import type { Creation } from './records'

/** What the analytics hear of pictures: how many, and which model made it when it is one. */
export function aboutPictures(creations: readonly Creation[]) {
    const [only, ...others] = creations

    return { count: creations.length, model: others.length === 0 ? only?.modelId : undefined }
}
