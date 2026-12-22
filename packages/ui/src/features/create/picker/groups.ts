import {
    bestOffer,
    findModel,
    groupModels,
    MODELS_BY_MODE,
    offerFor,
    PICKS,
    PROVIDERS,
    starredModels,
    type GenerationMode,
    type Model,
    type Offer,
} from '../catalog'

/** How many recently used models are worth a second place in the list. */
const RECENT_SHOWN = 3

export interface PickerRow {
    /** Unique per place in the list: a pick is also listed under its maker. */
    readonly key: string
    readonly model: Model
    /** How it would be bought. */
    readonly offer: Offer
    /** There are keys, but none that runs this one. */
    readonly locked: boolean
    /** What a pick is good at, in its own group only. */
    readonly job?: string | undefined
}

export interface PickerGroup {
    /** Absent for search results, which are one list. */
    readonly title?: string
    readonly rows: readonly PickerRow[]
}

export interface PickerView {
    readonly mode: GenerationMode
    readonly query: string
    readonly connected: ReadonlySet<string>
    readonly starred: ReadonlySet<string>
    readonly recent: readonly string[]
}

function matches(model: Model, words: readonly string[]): boolean {
    const text = [model.name, PROVIDERS[model.provider].name, model.bestFor ?? '']
        .join(' ')
        .toLowerCase()

    return words.every((word) => text.includes(word))
}

/**
 * What the picker lists. First the few models worth trying, then the ones this
 * person pins and uses, then everything by maker. What the connected keys can
 * run always comes before what they cannot. Without any key nothing is locked,
 * because the first send asks for one anyway.
 */
export function pickerGroups(view: PickerView): readonly PickerGroup[] {
    const { connected, mode, recent, starred } = view
    const words = view.query.trim().toLowerCase().split(/\s+/u).filter(Boolean)

    const rowsOf = (place: string, models: readonly Model[]): readonly PickerRow[] =>
        models
            .map((model) => ({
                key: `${place}-${model.id}`,
                model,
                offer: bestOffer(model, connected),
                locked: connected.size > 0 && offerFor(model, connected) === undefined,
                job: place === 'picks' ? model.bestFor : undefined,
            }))
            .toSorted((a, b) => Number(a.locked) - Number(b.locked))

    if (words.length > 0) {
        const found = MODELS_BY_MODE[mode]
            .filter((model) => matches(model, words))
            .toSorted((a, b) => b.releasedOn.localeCompare(a.releasedOn))

        return found.length === 0 ? [] : [{ rows: rowsOf('found', found) }]
    }

    const byId = (ids: readonly string[]) => ids.flatMap((id) => findModel(mode, id) ?? [])
    const lately = byId(recent)
        .filter(({ id }) => !starred.has(id) && !PICKS[mode].ids.includes(id))
        .slice(0, RECENT_SHOWN)

    const makers = groupModels(mode)
        .map(({ models, provider }) => ({
            title: provider.name,
            rows: rowsOf(provider.id, models),
        }))
        .toSorted((a, b) => Number(isLocked(a)) - Number(isLocked(b)))

    return [
        { title: 'Picks', rows: rowsOf('picks', byId(PICKS[mode].ids)) },
        { title: 'Yours', rows: rowsOf('yours', [...starredModels(mode, starred), ...lately]) },
        ...makers,
    ].filter(({ rows }) => rows.length > 0)
}

function isLocked({ rows }: PickerGroup): boolean {
    return rows.every((row) => row.locked)
}
