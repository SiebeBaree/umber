import { useState } from 'react'

import type { ComposerAsset } from './asset-fit'
import type { GenerationMode } from './catalog'
import type { Choices } from './settings/schema'
import { useStoredSettings } from './settings/use-stored-settings'

/** Everything in a bar: what to make, and what to make it with. */
export interface Contents {
    readonly words: string
    /** The pictures that go along. */
    readonly pictures: readonly ComposerAsset[]
    readonly mode: GenerationMode
    readonly choices: Choices
    /** The models that get the same words as the chosen one. */
    readonly compared: readonly string[]
}

/** The page that starts with nothing in its bar. */
export const NEW = 'new'

type Patch = Partial<Contents> | ((now: Contents) => Partial<Contents>)

/** What is in the bar of one page, and every way to change it. */
export interface Draft extends Contents {
    /** The page it is on: `NEW`, a run or a picture, by its id. */
    readonly place: string
    /** What the page starts with: an empty bar, or what the run on it was sent with. */
    readonly start: Contents
    /** The words are still the ones the run on this page was sent with. */
    readonly hasSentWords: boolean
    /** Nothing was changed since the start. */
    readonly isUntouched: boolean
    /** Sending makes the very same thing as the run on this page once more. */
    readonly isAgain: boolean
    /** Nothing was changed since this bar was sent to that run. */
    readonly isAsLeft: (run: string) => boolean
    /** Whoever had to wait first says it with a function, which gets what is here by then. */
    readonly change: (patch: Patch) => void
    /** Hands everything to a run. `left` is what stays here for the next one, and so does what was typed since. */
    readonly sendTo: (run: string, left: Partial<Contents>) => void
    /** Forgets the model someone chose here and then did nothing with. */
    readonly leave: () => void
}

/** There is nothing in it that someone would miss. */
export function isBlank({ pictures = [], words = '' }: Partial<Contents> = {}): boolean {
    return words.trim() === '' && pictures.length === 0
}

/** The contents of a draft by themselves, to keep for later. */
export function contentsOf({ choices, compared, mode, pictures, words }: Contents): Contents {
    return { choices, compared, mode, pictures, words }
}

/** What matters for what comes out, in a form that compares. */
function essence({ choices, compared, mode, pictures, words }: Contents): string {
    const settings = Object.entries(choices[mode]).toSorted(([a], [b]) => a.localeCompare(b))
    const attached = pictures.map(({ id, slot }) => [id, slot])

    return JSON.stringify([words.trim(), attached, mode, settings, compared])
}

const EMPTY = { words: '', pictures: [], mode: 'image', compared: [] } as const

interface Drafts {
    /** What someone changed on every page, by the page. */
    readonly changed: Readonly<Record<string, Partial<Contents>>>
    /** What every run was sent with, by the run. */
    readonly sent: Readonly<Record<string, Contents>>
}

const NONE: Drafts = { changed: {}, sent: {} }

function replaced(drafts: Drafts, place: string, here: Partial<Contents>): Drafts {
    return { ...drafts, changed: { ...drafts.changed, [place]: here } }
}

/**
 * What is in the bar of every page that has one. Each page keeps its own words,
 * pictures and model until they are sent, so nobody loses a sentence by looking
 * at the picture next to it.
 */
export function useDrafts() {
    const [{ changed, sent }, setDrafts] = useState(NONE)
    const [{ image, video }] = useStoredSettings()

    const at = (place: string, usual: Partial<Contents> = {}): Draft => {
        const start = sent[place] ?? { ...EMPTY, choices: { image, video }, ...usual }
        const contentsIn = (drafts: Drafts): Contents => ({ ...start, ...drafts.changed[place] })
        const contents = contentsIn({ changed, sent })
        const isUntouched = essence(contents) === essence(start)

        return {
            ...contents,
            place,
            start,
            hasSentWords: contents.words !== '' && contents.words === start.words,
            isUntouched,
            isAgain: isUntouched && place in sent,
            isAsLeft: (run) => {
                const { choices, compared, mode } = sent[run] ?? start

                return essence(contents) === essence({ ...start, choices, compared, mode })
            },
            change: (patch) =>
                setDrafts((drafts) =>
                    replaced(drafts, place, {
                        ...drafts.changed[place],
                        ...(typeof patch === 'function' ? patch(contentsIn(drafts)) : patch),
                    }),
                ),
            sendTo: (run, left) =>
                setDrafts((drafts) => ({
                    ...(essence(contentsIn(drafts)) === essence(contents)
                        ? replaced(drafts, place, left)
                        : drafts),
                    sent: { ...drafts.sent, [run]: contents },
                })),
            leave: () =>
                setDrafts((drafts) =>
                    place in drafts.changed && isBlank(drafts.changed[place])
                        ? replaced(drafts, place, {})
                        : drafts,
                ),
        }
    }

    return { at, forget: () => setDrafts(NONE) }
}
