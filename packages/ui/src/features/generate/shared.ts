import { httpFetch } from '../../lib/http'
import { ratioParts, type AspectRatio } from '../create/catalog'
import { GenerationError, LostTouchError, messageOf } from './errors'
import type { EngineRequest } from './request'

/**
 * The handful of moves every provider integration makes: waiting for an async
 * job, decoding base64 payloads, downloading a finished file. Kept together
 * so each provider module is only its API's vocabulary.
 */

export const wait = (ms: number) =>
    new Promise<void>((resolve) => {
        setTimeout(resolve, ms)
    })

/** Statuses that say something about this moment and nothing about the job. 409 is "not ready yet". */
function isPassing(status: number): boolean {
    return status === 408 || status === 409 || status === 429 || status >= 500
}

type JobHeaders = Readonly<Record<string, string>>

/** A job a provider has taken, and how to ask about it. */
interface JobWatch<T> {
    /** The name to use in the sentence when Umber stops waiting. */
    readonly provider: string
    readonly url: string
    /** A function where they can expire during the wait, so that each question gets new ones. */
    readonly headers: JobHeaders | (() => Promise<JobHeaders>)
    readonly intervalMs: number
    readonly minutes: number
    /** Set where a 404 says that the thing is not there yet. Elsewhere it is gone for good. */
    readonly mayComeLater?: boolean
    /** Reads one answer. Null means the job is still going, a failed job throws. */
    readonly read: (response: Response) => Promise<T | null>
}

/**
 * Asks about a job until it is done.
 *
 * The job is already paid for, so a dropped connection or a busy provider never
 * ends the wait. Umber just asks again. The wait is counted in questions rather
 * than by the clock, so a laptop that slept through it still gets to ask.
 */
export async function awaitJob<T>(job: JobWatch<T>): Promise<T> {
    const questions = Math.ceil((job.minutes * 60_000) / job.intervalMs)

    for (let asked = 0; asked <= questions; asked += 1) {
        if (asked > 0) {
            await wait(job.intervalMs)
        }

        const headers = typeof job.headers === 'function' ? await job.headers() : job.headers
        const response = await httpFetch(job.url, { headers }).catch(() => null)

        const missing = response?.status === 404

        // Makers keep a finished file for a day or so, and then the job is gone.
        if (response?.status === 410 || (missing && job.mayComeLater !== true)) {
            throw new GenerationError(`${job.provider} no longer has this one.`)
        }

        const result =
            response === null || missing || isPassing(response.status)
                ? null
                : await job.read(response)

        if (result !== null) {
            return result
        }
    }

    throw new LostTouchError(
        `${job.provider} is still working on this one after ${job.minutes} minutes.`,
    )
}

/**
 * The two halves of a video run: hand the job in, then wait for the clip. A run
 * picked up after a restart already has its ticket, so only the second half
 * happens and nothing is paid for twice.
 */
export async function submitOrResume(
    request: EngineRequest,
    submit: () => Promise<string>,
): Promise<string> {
    if (request.ticket !== undefined) {
        return request.ticket
    }

    const ticket = await submit()
    request.onAccepted?.(ticket)

    return ticket
}

/** An image that did not land, and whether its maker may bill for it without having named a price. */
interface Miss {
    readonly error: unknown
    readonly charged: 'no' | 'maybe'
}

/**
 * Waits for every image of a run and keeps whatever lands.
 *
 * A run of four where one call fails is still three pictures the user asked
 * for, so a lone failure is reported back through the request instead of
 * throwing the other three away with it. Every one failing is an ordinary
 * failure, told in the first reason, unless one got lost halfway: that one may
 * have been made and charged for all the same.
 */
async function keepLanded(
    request: EngineRequest,
    images: readonly Promise<Blob | Miss>[],
): Promise<Blob[]> {
    const blobs: Blob[] = []
    const misses: Miss[] = []

    for (const image of await Promise.all(images)) {
        if ('charged' in image) {
            misses.push(image)
        } else {
            blobs.push(image)
        }
    }

    if (blobs.length === 0) {
        throw (
            misses.find(({ error }) => error instanceof LostTouchError)?.error ??
            misses[0]?.error ??
            new GenerationError('Nothing came back from this run. Try again.')
        )
    }

    for (const { charged, error } of misses) {
        request.onAttemptFailed?.(messageOf(error), charged)
    }

    return blobs
}

/**
 * Runs one independent attempt per requested image, for makers that make one per
 * call. An attempt has to use the request it is handed, because that one says
 * whether this very attempt was taken before it failed.
 */
export function fanOut(
    request: EngineRequest,
    attempt: (request: EngineRequest) => Promise<Blob>,
): Promise<Blob[]> {
    const one = async (): Promise<Blob | Miss> => {
        let taken = false
        let priced = false

        try {
            return await attempt({
                ...request,
                onAccepted: () => {
                    taken = true
                    request.onAccepted?.()
                },
                onCharged: (usd) => {
                    priced = true
                    request.onCharged?.(usd)
                },
            })
        } catch (error: unknown) {
            const mayBill = !priced && (taken || error instanceof LostTouchError)

            return { error, charged: mayBill ? 'maybe' : 'no' }
        }
    }

    return keepLanded(request, Array.from({ length: request.count }, one))
}

/** Downloads every image of a run that a maker made in one call. All of them are billed by then. */
export function downloadAll(
    request: EngineRequest,
    providerName: string,
    urls: readonly string[],
    fallbackType: string,
): Promise<Blob[]> {
    return keepLanded(
        request,
        urls.map((url) =>
            fetchBinary(providerName, url, fallbackType).catch((error: unknown): Miss => ({
                error,
                charged: 'maybe',
            })),
        ),
    )
}

export function decodeBase64Blob(b64: string, mimeType: string): Blob {
    const bytes = Uint8Array.from(atob(b64), (character) => character.codePointAt(0) ?? 0)

    return new Blob([bytes], { type: mimeType })
}

/** A `File` as base64, for APIs that take reference images inline. */
export async function encodeBase64(file: File): Promise<string> {
    const bytes = new Uint8Array(await file.arrayBuffer())

    let binary = ''
    // Chunked: spreading a multi-megabyte image into one call overflows the
    // argument limit.
    const CHUNK = 0x8000
    for (let offset = 0; offset < bytes.length; offset += CHUNK) {
        binary += String.fromCodePoint(...bytes.subarray(offset, offset + CHUNK))
    }

    return btoa(binary)
}

const DOWNLOAD_TRIES = 3

/**
 * Downloads a finished asset. Providers hand results back as short-lived URLs
 * more often than as bytes. The file is paid for and stays there for a while, so
 * a moment without an answer is worth another try. `fallbackType` names the
 * blob's type when the server does not.
 */
export async function fetchBinary(
    providerName: string,
    url: string,
    fallbackType: string,
    headers?: Readonly<Record<string, string>>,
): Promise<Blob> {
    const reason = `Umber could not download the finished result from ${providerName}.`

    for (let tried = 0; tried < DOWNLOAD_TRIES; tried += 1) {
        if (tried > 0) {
            await wait(2000)
        }

        const response = await httpFetch(url, headers === undefined ? {} : { headers }).catch(
            () => null,
        )

        if (response?.ok === true) {
            const blob = await response.blob()

            return blob.type === '' ? new Blob([blob], { type: fallbackType }) : blob
        }

        if (response !== null && !isPassing(response.status)) {
            throw new GenerationError(reason)
        }
    }

    // The file is still over there, so this counts as losing touch.
    throw new LostTouchError(reason)
}

/** Reads a JSON body without trusting it to be one. */
export async function readJson(response: Response): Promise<unknown> {
    try {
        return await response.json()
    } catch {
        return null
    }
}

/**
 * The size from a model's fixed list whose shape best matches `ratio`,
 * compared on log-ratio so landscape and portrait err evenly.
 */
export function nearestSize(ratio: AspectRatio, sizes: readonly string[], separator = 'x'): string {
    const { height, width } = ratioParts(ratio)
    const target = Math.log(width / height)

    let best = sizes[0] ?? '1024x1024'
    let bestDistance = Number.POSITIVE_INFINITY

    for (const size of sizes) {
        const [sizeWidth, sizeHeight] = size.split(separator).map(Number)

        if (sizeWidth === undefined || sizeHeight === undefined || sizeHeight === 0) {
            continue
        }

        const distance = Math.abs(Math.log(sizeWidth / sizeHeight) - target)

        if (distance < bestDistance) {
            best = size
            bestDistance = distance
        }
    }

    return best
}

/** A `File` as a `data:` URI, for APIs that take reference images by URL. */
export async function encodeDataUri(file: File): Promise<string> {
    const type = file.type === '' ? 'image/png' : file.type

    return `data:${type};base64,${await encodeBase64(file)}`
}
