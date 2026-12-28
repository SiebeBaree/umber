import {
    bestOffer,
    findModel,
    modelsByMaker,
    offerFor,
    PICKS,
    PROVIDERS,
    type GenerationMode,
    type Model,
    type Offer,
} from './catalog'

export interface ListedModel {
    readonly model: Model
    /** How it would be bought. */
    readonly offer: Offer
    /** There are keys, but none that runs this one. */
    readonly isLocked: boolean
    /** A later version of it can take its place. */
    readonly isOlder: boolean
}

interface View {
    readonly mode: GenerationMode
    readonly query: string
    readonly connected: ReadonlySet<string>
    /** The models something was sent to last, the latest first. */
    readonly recent: readonly string[]
}

function matches(model: Model, words: readonly string[]): boolean {
    const text = [model.name, PROVIDERS[model.provider].name, model.bestFor ?? '']
        .join(' ')
        .toLowerCase()

    return words.every((word) => text.includes(word))
}

/** Every version that came after this one, the next one first. */
function laterVersions({ kind, succeededBy }: Model): readonly Model[] {
    const next = succeededBy === undefined ? undefined : findModel(kind, succeededBy)

    return next === undefined ? [] : [next, ...laterVersions(next)]
}

/**
 * Every model once: the few worth trying first, then the ones this person used
 * last, then the rest by maker. What the connected keys can run comes before
 * what they cannot. Without any key nothing is locked, because the first send
 * asks for one anyway.
 */
export function listModels({ connected, mode, query, recent }: View): readonly ListedModel[] {
    const words = query.toLowerCase().split(/\s+/u).filter(Boolean)
    const first = [...PICKS[mode].ids, ...recent].flatMap((id) => findModel(mode, id) ?? [])
    const all = new Set([...first, ...modelsByMaker(mode)])

    return [...all]
        .filter((model) => matches(model, words))
        .map((model) => {
            const runs = offerFor(model, connected) !== undefined

            return {
                model,
                offer: bestOffer(model, connected),
                isLocked: connected.size > 0 && !runs,
                isOlder: laterVersions(model).some(
                    (later) => !runs || offerFor(later, connected) !== undefined,
                ),
            }
        })
        .toSorted((a, b) => Number(a.isLocked) - Number(b.isLocked))
}
