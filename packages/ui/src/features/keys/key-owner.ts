import { offersOf, PROVIDERS, type Model, type ProviderId } from '../create/catalog'
import { KEY_PROVIDERS, type KeyProvider } from './key-providers'

/**
 * Whose key was just pasted. Some say so in how they begin. The others can only
 * be told apart when a single company is left whose keys say nothing, which
 * happens when the key is for one model that few sell.
 */
export function keyOwner(key: string, sellers = KEY_PROVIDERS): KeyProvider | undefined {
    const pasted = key.trim()
    const named = KEY_PROVIDERS.find(({ keyStarts }) =>
        keyStarts?.some((start) => pasted.startsWith(start)),
    )

    if (named !== undefined) {
        return named
    }

    const silent = sellers.filter(({ keyStarts }) => keyStarts === undefined)

    return silent.length === 1 ? silent[0] : undefined
}

/** How keys begin. OpenAI's old ones and some of others only say that they are a key. */
const STARTS = ['sk-', ...KEY_PROVIDERS.flatMap(({ keyStarts = [] }) => keyStarts)]

/** Whether someone pasted a key where the words go. */
export function looksLikeKey(words: string): boolean {
    return /^\S{20,}$/u.test(words) && STARTS.some((start) => words.startsWith(start))
}

/** "a Google key", "an OpenAI key". Every name with a vowel sound up front, xAI included. */
export function aKey(id: ProviderId): string {
    const { name } = PROVIDERS[id]

    return `${/^[aeiou]|^xai$/iu.test(name) ? 'an' : 'a'} ${name} key`
}

/** "a Kling key or a Runway key": everyone whose key runs this model. */
export function keysThatRun(model: Model): string {
    return offersOf(model)
        .map(({ via }) => aKey(via))
        .join(' or ')
}
