import type { Implementation } from '@modelcontextprotocol/server'

const KNOWN_APPS: readonly { readonly pattern: RegExp; readonly name: string }[] = [
    { pattern: /claude.?code/iu, name: 'Claude Code' },
    { pattern: /codex/iu, name: 'Codex' },
    { pattern: /cursor/iu, name: 'Cursor' },
]

/**
 * What to call the app behind a request when Umber asks the person about it.
 *
 * Current clients introduce themselves on every request. Older ones do so only
 * on `initialize`, which reaches this server as a request of its own, so those
 * are told apart by their User-Agent.
 */
export function agentName(
    client: Pick<Implementation, 'name' | 'title'> | undefined,
    userAgent: string | null | undefined,
): string {
    const given = client?.title ?? client?.name ?? ''
    const known = KNOWN_APPS.find(({ pattern }) => pattern.test(`${given} ${userAgent ?? ''}`))
    if (known !== undefined) return known.name
    // It ends up in a question about money, so it stays one short, plain name.
    const plain = given.replaceAll(/[^\p{L}\p{N} ._-]/gu, '').trim()
    return plain === '' ? 'An agent' : plain.slice(0, 40)
}
