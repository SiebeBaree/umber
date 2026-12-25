/**
 * Stands in for the engine, so nothing is asked of a real maker:
 * `vi.mock('…/generate/engine', () => import('./fake-engine'))`. Every request
 * waits for the test to answer it, inside `run`. This cannot import the app,
 * which waits for this file itself.
 */

const waiting = new Map<string, (answer: Blob[] | Promise<never>) => void>()

export function runGeneration({ prompt }: { readonly prompt: string }): Promise<Blob[]> {
    return new Promise((resolve) => {
        waiting.set(prompt, resolve)
    })
}

function answer(prompt: string, what: Blob[] | Promise<never>) {
    const settle = waiting.get(prompt)

    if (settle === undefined) {
        throw new Error(`Nobody asked for "${prompt}"`)
    }

    waiting.delete(prompt)
    settle(what)
}

/** Hands over as many pictures. */
export function deliver(prompt: string, count = 1) {
    answer(
        prompt,
        Array.from({ length: count }, () => new Blob([prompt], { type: 'image/png' })),
    )
}

export function refuse(prompt: string, error: unknown) {
    answer(prompt, Promise.reject(error))
}
