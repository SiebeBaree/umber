import { offersOf, PROVIDERS, type Model, type ProviderId } from '../create/catalog'
import { KEY_PROVIDERS } from './key-providers'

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
