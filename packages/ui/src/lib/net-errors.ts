/** Chromium's names for a connection that never came about. The rest can also mean one that broke later. */
const NO_CONNECTION =
    /net::ERR_(?:INTERNET_DISCONNECTED|NAME_NOT_RESOLVED|ADDRESS_UNREACHABLE|CONNECTION_(?:REFUSED|TIMED_OUT)|(?:PROXY_|TUNNEL_)?CONNECTION_FAILED|CERT_)/u

/**
 * Whether a request that broke never left this computer, so that nobody can have
 * made or billed anything for it. Goes by the name in the message, which is all
 * of the error that is left once it has crossed from the shell to the page.
 */
export function neverLeft(error: unknown): boolean {
    return error instanceof Error && NO_CONNECTION.test(error.message)
}
