import type { AnalyticsBridge } from '@umber/ui/analytics'
import type { LibraryBridge } from '@umber/ui/library'
import type { McpBridge } from '@umber/ui/mcp'
import type { UpdateChecker } from '@umber/ui/updates'

/**
 * The contract between the preload script and the renderer.
 *
 * This is the only thing the desktop shell adds on top of `@umber/ui`. Keeping it
 * in one file means the preload script and the renderer can never disagree about
 * the shape of `window.umber`.
 */

/** The global the preload script exposes the bridge under. */
export const BRIDGE_KEY = 'umber'

interface UmberVersions {
    /** Umber's own version, as `apps/desktop/package.json` declares it. */
    readonly app: string
}

/**
 * The switch the main process reads the app version off its own command line
 * with, so the sandboxed preload can report it without a round trip.
 */
export const APP_VERSION_ARGUMENT = '--umber-app-version='

/** Pulls the app version out of a preload `process.argv`; `null` if absent. */
export function readAppVersionArgument(argv: readonly string[]): string | null {
    const argument = argv.find((entry) => entry.startsWith(APP_VERSION_ARGUMENT))

    return argument === undefined ? null : argument.slice(APP_VERSION_ARGUMENT.length)
}

/**
 * The host operating system, reduced to what the UI actually reacts to. macOS is
 * the only one that paints its window controls *over* the app's own chrome.
 */
type UmberOperatingSystem = 'macos' | 'windows' | 'linux'

/** A connected provider, as the vault reports it. Mirrors `@umber/ui`'s shape. */
export interface VaultConnectionDto {
    readonly providerId: string
    /** ISO timestamp of when the key was saved. */
    readonly addedAt: string
}

export interface VaultSaveDto {
    readonly providerId: string
    /** Field id → value, exactly as the provider's credential form declares. */
    readonly credentials: Readonly<Record<string, string>>
}

/**
 * Credential storage, backed by `safeStorage` in the main process. The
 * renderer only ever sees credentials it explicitly asks for, right before a
 * generation call needs them.
 */
interface UmberVaultBridge {
    list(): Promise<readonly VaultConnectionDto[]>
    save(entry: VaultSaveDto): Promise<VaultConnectionDto>
    remove(providerId: string): Promise<void>
    credentials(providerId: string): Promise<Readonly<Record<string, string>> | null>
}

/** The IPC channel per vault method; shared so both sides stay in step. */
export const VAULT_CHANNELS = {
    list: 'umber:vault:list',
    save: 'umber:vault:save',
    remove: 'umber:vault:remove',
    credentials: 'umber:vault:credentials',
} as const

/**
 * One provider HTTP request, decomposed so it can cross IPC. Mirrors
 * `@umber/ui`'s transport shapes — the renderer builds these, the main process
 * performs them with its own network stack, which is not subject to CORS.
 */
type NetFormPartDto =
    | { readonly kind: 'field'; readonly name: string; readonly value: string }
    | {
          readonly kind: 'file'
          readonly name: string
          readonly filename: string
          readonly contentType: string
          readonly bytes: Uint8Array
      }

export type NetBodyDto =
    | { readonly kind: 'text'; readonly text: string; readonly contentType: string }
    | { readonly kind: 'form'; readonly parts: readonly NetFormPartDto[] }

export interface NetRequestDto {
    readonly url: string
    readonly method: string
    readonly headers: Readonly<Record<string, string>>
    readonly body?: NetBodyDto
}

export interface NetResponseDto {
    readonly status: number
    readonly headers: Readonly<Record<string, string>>
    readonly body: Uint8Array
}

export const NET_CHANNEL = 'umber:net:fetch'

interface UmberNetBridge {
    fetch(request: NetRequestDto): Promise<NetResponseDto>
}

export const UPDATE_CHANNELS = {
    status: 'umber:updates:status',
    check: 'umber:updates:check',
    install: 'umber:updates:install',
    changed: 'umber:updates:changed',
} as const

/** The IPC channel per library method. */
export const LIBRARY_CHANNELS = {
    folder: 'umber:library:folder',
    chooseFolder: 'umber:library:choose-folder',
    openFolder: 'umber:library:open-folder',
    missing: 'umber:library:missing',
    save: 'umber:library:save',
    trash: 'umber:library:trash',
    trashAll: 'umber:library:trash-all',
    saveAs: 'umber:library:save-as',
    choosePlace: 'umber:library:choose-place',
    saveCopy: 'umber:library:save-copy',
    showCopy: 'umber:library:show-copy',
} as const

export const ANALYTICS_CHANNELS = {
    isOn: 'umber:analytics:is-on',
    setOn: 'umber:analytics:set-on',
    track: 'umber:analytics:track',
    forget: 'umber:analytics:forget',
} as const

export const OPENROUTER_CHANNEL = 'umber:openrouter:sign-in'

/**
 * How a sign-in ended. The error is a sentence to show, and travels as a value
 * because Electron puts its own words in front of anything thrown across IPC.
 */
export type SignInDto = { readonly key: string } | { readonly error: string }

export const RUNS_AT_RISK_CHANNEL = 'umber:runs-at-risk'

export interface UmberBridge {
    readonly mcp?: McpBridge
    readonly analytics: AnalyticsBridge
    readonly library: LibraryBridge
    /** Opens OpenRouter in the browser. Calling it again ends the try before it. */
    signInToOpenRouter(): Promise<SignInDto>
    /** Keeps the shell informed of how many runs quitting would lose. */
    reportRunsAtRisk(count: number): void

    readonly os: UmberOperatingSystem
    readonly versions: UmberVersions
    readonly vault: UmberVaultBridge
    readonly net: UmberNetBridge
    readonly updates: UpdateChecker
}

/**
 * Maps Node's `process.platform` onto the three cases the UI distinguishes.
 * Takes a plain `string` because this file is also compiled for the sandboxed
 * renderer, where the `NodeJS` namespace does not exist.
 */
export function toOperatingSystem(platform: string): UmberOperatingSystem {
    if (platform === 'darwin') {
        return 'macos'
    }

    return platform === 'win32' ? 'windows' : 'linux'
}
