import { createHash, randomBytes } from 'node:crypto'
import { createServer, type Server } from 'node:http'

import { ipcMain, net, shell } from 'electron'

import { OPENROUTER_CHANNEL, type SignInDto } from '../shared/bridge'
import { rendererOnly } from './ipc-guard'

/**
 * Sign in with OpenRouter, so nobody has to copy a key. The person approves
 * Umber in their own browser, which then calls back to a port on this computer
 * with a code. The code is worth nothing on its own: only this process holds
 * the verifier it was asked for with (PKCE), so whoever sees the callback URL
 * cannot turn it into a key.
 *
 * https://openrouter.ai/docs/guides/overview/auth/oauth
 */

const TIMEOUT_MS = 5 * 60_000

/** A failure with a sentence for the person who is waiting. */
class SignInError extends Error {}

const REFUSED = 'OpenRouter did not connect. Try again.'

/** Shown for a yes and a no alike. What came of it is on the screen in Umber. */
const PAGE = `<!doctype html><meta charset="utf-8"><title>Umber</title><style>body{display:grid;place-items:center;min-height:100vh;margin:0;font:17px system-ui}</style><p>You can go back to Umber.`

/** The code sits in the page's own address, so nothing may load from or link out of it. */
const PAGE_HEADERS = {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
    'Referrer-Policy': 'no-referrer',
    'Cache-Control': 'no-store',
    Connection: 'close',
}

/**
 * Where the browser goes. The state is in the callback's path as well, because
 * OpenRouter leaves the parameter out when someone says no, and a no has to be
 * told apart from another page guessing at the port.
 */
export function authorizationUrl(port: number, state: string, verifier: string): string {
    const url = new URL('https://openrouter.ai/auth')
    url.search = new URLSearchParams({
        callback_url: `http://localhost:${port}/${state}`,
        code_challenge: createHash('sha256').update(verifier).digest('base64url'),
        code_challenge_method: 'S256',
        key_label: 'Umber',
        state,
    }).toString()
    return url.href
}

/**
 * What a request to the callback server means: the code, null for a no, or
 * undefined for anything that is not the answer Umber is waiting for.
 */
export function readCallback(target: string, state: string): string | null | undefined {
    // Anything on this computer can send a request, and one that is not a URL must not throw.
    const url = URL.parse(target, 'http://localhost')
    if (url?.pathname !== `/${state}`) return undefined
    const code = url.searchParams.get('code')
    if (code === null) return null
    return url.searchParams.get('state') === state ? code : undefined
}

/** Resolves with the port. Only programs on this computer can reach it. */
function listen(server: Server): Promise<number> {
    return new Promise((resolve, reject) => {
        server.once('error', reject)
        server.listen(0, '127.0.0.1', () => {
            const address = server.address()
            if (address !== null && typeof address !== 'string') resolve(address.port)
        })
    })
}

/** Waits for the one callback with the right state, then stops listening. */
function waitForCode(server: Server, state: string, signal: AbortSignal): Promise<string> {
    return new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason), { once: true })
        server.on('request', (request, response) => {
            const code = readCallback(request.url ?? '/', state)
            if (code === undefined || request.method !== 'GET') {
                response.writeHead(404, PAGE_HEADERS).end()
                return
            }
            server.close()
            response.writeHead(200, PAGE_HEADERS).end(PAGE)
            if (code === null) reject(new SignInError(REFUSED))
            else resolve(code)
        })
    })
}

/** Trades the code for the key, which OpenRouter gives out once. */
async function exchange(
    code: string,
    verifier: string,
    { fetch, signal }: Pick<SignInOptions, 'fetch'> & { readonly signal: AbortSignal },
): Promise<string> {
    const response = await fetch('https://openrouter.ai/api/v1/auth/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, code_verifier: verifier, code_challenge_method: 'S256' }),
        signal,
    }).catch(() => {
        signal.throwIfAborted()
        throw new SignInError(
            'Umber could not reach OpenRouter. Check your internet connection and try again.',
        )
    })
    const answer: unknown = response.ok ? await response.json().catch(() => null) : null
    if (typeof answer === 'object' && answer !== null && 'key' in answer) {
        const { key } = answer
        if (typeof key === 'string' && key !== '') return key
    }
    throw new SignInError(REFUSED)
}

export interface SignInOptions {
    readonly openBrowser: (url: string) => Promise<void>
    readonly fetch: (url: string, init: RequestInit) => Promise<Response>
}

async function signIn(
    server: Server,
    signal: AbortSignal,
    { fetch, openBrowser }: SignInOptions,
): Promise<string> {
    const verifier = randomBytes(32).toString('base64url')
    const state = randomBytes(32).toString('base64url')
    const port = await listen(server)
    signal.throwIfAborted()
    const [code] = await Promise.all([
        waitForCode(server, state, signal),
        openBrowser(authorizationUrl(port, state, verifier)),
    ])
    return exchange(code, verifier, { fetch, signal })
}

/** One sign-in at a time: asking again means the first browser tab was closed or lost. */
export function createSignIn(options: SignInOptions): () => Promise<SignInDto> {
    let current: AbortController | undefined

    return async () => {
        current?.abort(new SignInError('You started again.'))
        const attempt = new AbortController()
        current = attempt
        const timer = setTimeout(() => {
            attempt.abort(new SignInError('OpenRouter did not answer in time. Try again.'))
        }, TIMEOUT_MS)
        const server = createServer()
        try {
            return { key: await signIn(server, attempt.signal, options) }
        } catch (error: unknown) {
            return { error: error instanceof SignInError ? error.message : REFUSED }
        } finally {
            clearTimeout(timer)
            server.close()
        }
    }
}

/** The key goes back to the app once, which saves it like a pasted one. It is never logged. */
export function registerOpenRouterIpc(): void {
    const start = createSignIn({
        openBrowser: (url) => shell.openExternal(url),
        fetch: (url, init) => net.fetch(url, init),
    })
    ipcMain.handle(OPENROUTER_CHANNEL, rendererOnly(start))
}
