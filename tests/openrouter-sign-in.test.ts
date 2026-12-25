// @vitest-environment node
import { createHash } from 'node:crypto'

import { afterEach, expect, test, vi } from 'vitest'

import {
    authorizationUrl,
    createSignIn,
    readCallback,
} from '../apps/desktop/src/main/openrouter-sign-in'

vi.mock('../apps/desktop/node_modules/electron', () => ({ ipcMain: {}, net: {}, shell: {} }))

type Fetch = (url: string, init: RequestInit) => Promise<Response>

/** Stands in for the browser and for OpenRouter's side of the exchange. */
function openRouter(answer: () => Response = () => Response.json({ key: 'sk-or-v1-new' })) {
    const opened: URL[] = []
    const fetch = vi.fn<Fetch>(() => Promise.resolve(answer()))
    const signIn = createSignIn({
        fetch,
        openBrowser: (url) => {
            opened.push(new URL(url))
            return Promise.resolve()
        },
    })
    /** Where the browser is sent back to, once it was opened for the `nth` time. */
    const callback = async (nth = 0) => {
        await vi.waitFor(() => {
            expect(opened).toHaveLength(nth + 1)
        })
        // The server only listens on 127.0.0.1, which is what browsers make of localhost.
        const url = new URL(opened[nth]?.searchParams.get('callback_url') ?? '')
        url.hostname = '127.0.0.1'
        return url
    }
    return { callback, fetch, opened, signIn }
}

/** The address OpenRouter sends the browser to after a yes. */
function approved(callback: URL, code = 'the-code'): string {
    const url = new URL(callback)
    url.searchParams.set('code', code)
    url.searchParams.set('state', url.pathname.slice(1))
    return url.href
}

afterEach(() => {
    vi.useRealTimers()
})

test('the browser goes to OpenRouter with a challenge and never with the verifier', () => {
    const url = new URL(authorizationUrl(51423, 'the-state', 'the-verifier'))
    expect(url.origin + url.pathname).toBe('https://openrouter.ai/auth')
    expect(Object.fromEntries(url.searchParams)).toEqual({
        callback_url: 'http://localhost:51423/the-state',
        code_challenge: createHash('sha256').update('the-verifier').digest('base64url'),
        code_challenge_method: 'S256',
        key_label: 'Umber',
        state: 'the-state',
    })
})

test('only a request with the right state is an answer', () => {
    expect(readCallback('/s3cret?code=abc&state=s3cret', 's3cret')).toBe('abc')
    // OpenRouter leaves the state out when someone says no. The path still has it.
    expect(readCallback('/s3cret?error=access_denied', 's3cret')).toBeNull()
    for (const other of [
        '/',
        '/favicon.ico',
        '/guess?code=abc&state=s3cret',
        '/s3cret?code=abc',
        '/s3cret?code=abc&state=guess',
        'http://[',
        '//',
    ]) {
        expect(readCallback(other, 's3cret')).toBeUndefined()
    }
})

test('a yes in the browser becomes a key, once', async () => {
    const { callback, fetch, opened, signIn } = openRouter()
    const result = signIn()
    const address = await callback()

    // Another page guessing at the port gets nothing and does not end the wait.
    expect((await globalThis.fetch(new URL('/?code=evil&state=evil', address))).status).toBe(404)
    expect((await globalThis.fetch(approved(address), { method: 'POST' })).status).toBe(404)
    expect(fetch).not.toHaveBeenCalled()

    const page = await globalThis.fetch(approved(address))
    expect(await page.text()).toContain('You can go back to Umber.')
    expect(await result).toEqual({ key: 'sk-or-v1-new' })

    const [url, init] = fetch.mock.calls[0] ?? []
    expect(url).toBe('https://openrouter.ai/api/v1/auth/keys')
    const sent: unknown = JSON.parse(String(init?.body))
    expect(sent).toMatchObject({ code: 'the-code', code_challenge_method: 'S256' })
    const { code_verifier: verifier } = sent as { code_verifier: string }
    expect(createHash('sha256').update(verifier).digest('base64url')).toBe(
        opened[0]?.searchParams.get('code_challenge'),
    )

    await expect(globalThis.fetch(approved(address, 'second'))).rejects.toThrow()
    expect(fetch).toHaveBeenCalledOnce()
})

test('a no in the browser ends the wait', async () => {
    const { callback, fetch, signIn } = openRouter()
    const result = signIn()
    const page = await globalThis.fetch(await callback())
    expect(await page.text()).toContain('You can go back to Umber.')
    expect(await result).toEqual({ error: 'OpenRouter did not connect. Try again.' })
    expect(fetch).not.toHaveBeenCalled()
})

test('asking again ends the first try and its port', async () => {
    const { callback, signIn } = openRouter()
    const first = signIn()
    const firstAddress = await callback()
    const second = signIn()

    expect(await first).toHaveProperty('error')
    await expect(globalThis.fetch(approved(firstAddress))).rejects.toThrow()
    await globalThis.fetch(approved(await callback(1)))
    expect(await second).toEqual({ key: 'sk-or-v1-new' })
})

test('an unanswered sign-in stops after five minutes', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const { opened, signIn } = openRouter()
    const result = signIn()
    // Real sockets, so the port opens on the real clock.
    while (opened.length === 0) {
        // oxlint-disable-next-line eslint/no-await-in-loop
        await new Promise((resolve) => {
            setImmediate(resolve)
        })
    }
    vi.advanceTimersByTime(5 * 60_000)
    expect(await result).toEqual({ error: 'OpenRouter did not answer in time. Try again.' })
})

test.each([
    ['refuses the code', () => new Response('{"error":{}}', { status: 403 }), 'did not connect'],
    ['answers with something else', () => new Response('<html>'), 'did not connect'],
    [
        'cannot be reached',
        () => {
            throw new TypeError('fetch failed')
        },
        'Check your internet connection',
    ],
])('says what to do when OpenRouter %s', async (_case, answer, sentence) => {
    const fetch = vi.fn<Fetch>(() => Promise.resolve().then(answer))
    let opened = ''
    const signIn = createSignIn({
        fetch,
        openBrowser: (url) => {
            opened = new URL(url).searchParams.get('callback_url') ?? ''
            return Promise.resolve()
        },
    })
    const result = signIn()
    await vi.waitFor(() => {
        expect(opened).not.toBe('')
    })
    await globalThis.fetch(approved(new URL(opened.replace('localhost', '127.0.0.1'))))
    expect(await result).toEqual({ error: expect.stringContaining(sentence) })
})
