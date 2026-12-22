import { PROVIDERS, ratioParts } from '../create/catalog'
import type { Creation } from './records'

/**
 * What the gallery's search field means. The field holds plain text: words it
 * knows, like "vertical" or the name of a folder, are filters, and everything
 * else is looked for in the prompt, the model and its maker.
 */

/** A word, or a few in a row, that filters rather than being looked for. */
export interface KnownWord {
    /** Lower case, with single spaces. */
    readonly phrase: string
    /** Filters in one group widen each other, filters across groups narrow. */
    readonly group: 'kind' | 'shape' | 'time' | 'favourite' | 'deleted' | 'folder' | 'model'
    readonly matches: (creation: Creation) => boolean
}

/** Where a filter stands in the text, so the field can show it and take it out whole. */
export interface SearchFilter {
    readonly word: KnownWord
    readonly start: number
    readonly end: number
}

export interface SearchWord {
    readonly text: string
    /** What it could still become. A half typed "vert" already finds vertical pictures. */
    readonly unfinished: readonly KnownWord[]
}

export interface SearchQuery {
    readonly filters: readonly SearchFilter[]
    readonly words: readonly SearchWord[]
}

function shapeOf({ ratio }: Creation): 'vertical' | 'square' | 'wide' {
    const { height, width } = ratioParts(ratio)

    if (height === width) {
        return 'square'
    }

    return height > width ? 'vertical' : 'wide'
}

/** Days before and after today are counted on the calendar, so a clock change never shifts them. */
function daysFrom(now: number, days: number): number {
    const date = new Date(now)
    date.setHours(0, 0, 0, 0)
    date.setDate(date.getDate() + days)

    return date.getTime()
}

function madeBetween(phrase: string, from: number, until: number): KnownWord {
    return {
        phrase,
        group: 'time',
        matches: ({ createdAt }) => createdAt >= from && createdAt < until,
    }
}

function timeWords(now: number): readonly KnownWord[] {
    const today = daysFrom(now, 0)
    const date = new Date(now)
    // Weeks start on Monday. `getDay` counts from Sunday.
    const monday = -((date.getDay() + 6) % 7)

    return [
        madeBetween('today', today, Infinity),
        madeBetween('yesterday', daysFrom(now, -1), today),
        madeBetween('last week', daysFrom(now, monday - 7), daysFrom(now, monday)),
        madeBetween('this month', daysFrom(now, 1 - date.getDate()), Infinity),
    ]
}

function normalized(name: string): string {
    return name.trim().split(/\s+/u).join(' ').toLowerCase()
}

/** "Nano Banana" is also the start of "Nano Banana 3", and typing it means both. */
function isModel(modelName: string, phrase: string): boolean {
    return `${normalized(modelName)} `.startsWith(`${phrase} `)
}

/** The names of the folders in use, in alphabetical order. */
export function folderNames(creations: readonly Creation[]): readonly string[] {
    return [...new Set(creations.flatMap(({ folder }) => folder ?? []))].toSorted((a, b) =>
        a.localeCompare(b),
    )
}

/**
 * Every word that filters: the fixed ones, and the folders and models these
 * creations have. The first of two equal words wins, so a folder called "Videos"
 * means the folder, and nothing can stand in front of the trash.
 */
export function knownWords(creations: readonly Creation[], now: number): readonly KnownWord[] {
    const models = new Set(creations.map(({ modelName }) => normalized(modelName)))

    return [
        {
            phrase: 'deleted',
            group: 'deleted',
            matches: ({ deletedAt }) => deletedAt !== undefined,
        },
        ...folderNames(creations).map<KnownWord>((name) => ({
            phrase: normalized(name),
            group: 'folder',
            matches: ({ folder }) => folder === name,
        })),
        ...['image', 'images'].map<KnownWord>((phrase) => ({
            phrase,
            group: 'kind',
            matches: ({ kind }) => kind === 'image',
        })),
        ...['video', 'videos'].map<KnownWord>((phrase) => ({
            phrase,
            group: 'kind',
            matches: ({ kind }) => kind === 'video',
        })),
        ...(['vertical', 'square', 'wide'] as const).map<KnownWord>((phrase) => ({
            phrase,
            group: 'shape',
            matches: (creation) => shapeOf(creation) === phrase,
        })),
        ...timeWords(now),
        ...['favourites', 'favourite', 'favorites', 'favorite'].map<KnownWord>((phrase) => ({
            phrase,
            group: 'favourite',
            matches: ({ favorite }) => favorite === true,
        })),
        ...[...models].map<KnownWord>((phrase) => ({
            phrase,
            group: 'model',
            matches: ({ modelName }) => isModel(modelName, phrase),
        })),
    ]
}

/**
 * Reads the text from left to right. The longest known phrase wins, so "nano
 * banana 3" is one filter, and only the end of the text can still be unfinished.
 */
export function parseSearch(text: string, known: readonly KnownWord[]): SearchQuery {
    const longestFirst = known.toSorted((a, b) => b.phrase.length - a.phrase.length)
    const filters: SearchFilter[] = []
    const words: SearchWord[] = []
    let rest = [...text.matchAll(/\S+/gu)]

    while (rest.length > 0) {
        const line = rest.map(([word]) => word.toLowerCase()).join(' ')
        const word = longestFirst.find(({ phrase }) => `${line} `.startsWith(`${phrase} `))

        if (word === undefined) {
            const unfinished = known.filter(({ phrase }) => phrase.startsWith(line))
            const [first = line] = line.split(' ')

            words.push({ text: unfinished.length > 0 ? line : first, unfinished })
            rest = unfinished.length > 0 ? [] : rest.slice(1)
        } else {
            const taken = rest.splice(0, word.phrase.split(' ').length)
            const last = taken.at(-1)

            filters.push({
                word,
                start: taken[0]?.index ?? 0,
                end: (last?.index ?? 0) + (last?.[0].length ?? 0),
            })
        }
    }

    return { filters, words }
}

const MAKER_NAMES = new Map<string, string>(
    Object.values(PROVIDERS).map(({ id, name }) => [id, name]),
)

export function matchesSearch(creation: Creation, { filters, words }: SearchQuery): boolean {
    const text = [creation.prompt, creation.modelName, MAKER_NAMES.get(creation.providerId)]
        .join(' ')
        .toLowerCase()
    const groups = new Set(filters.map(({ word }) => word.group))

    return (
        [...groups].every((group) =>
            filters.some(({ word }) => word.group === group && word.matches(creation)),
        ) &&
        words.every(
            (word) =>
                text.includes(word.text) ||
                word.unfinished.some((candidate) => candidate.matches(creation)),
        )
    )
}
