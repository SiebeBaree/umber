import { chmod, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

import { app, ipcMain, safeStorage } from 'electron'

import { VAULT_CHANNELS, type VaultConnectionDto, type VaultSaveDto } from '../shared/bridge'
import { rendererOnly } from './ipc-guard'
import { oneAtATime } from './one-at-a-time'

/**
 * Credential storage for the desktop shell.
 *
 * Secrets are encrypted with `safeStorage` — the OS keychain's key, so the
 * file on disk is useless off this machine — and kept in one JSON file in
 * `userData`. Only the provider and the date are stored in the clear. Where the OS
 * offers no keystore (some Linux setups) the payload falls back to plain base64,
 * marked as such, which is still no worse than what those setups' browsers do.
 */

interface VaultRecord {
    readonly addedAt: string
    readonly scheme: 'safeStorage' | 'plain'
    /** The credentials JSON: encrypted or not per `scheme`, then base64. */
    readonly payload: string
}

interface VaultFile {
    readonly version: 1
    readonly entries: Record<string, VaultRecord>
}

const EMPTY: VaultFile = { version: 1, entries: {} }

/** Owner-only, like every other credential holder on disk. */
const VAULT_MODE = 0o600

function vaultPath(): string {
    return join(app.getPath('userData'), 'vault.json')
}

/**
 * Umber 0.6 and older also wrote the end of each key, in the clear. Only what is
 * named here is taken along, so that is gone the next time the file is written.
 */
function withoutTail({ addedAt, payload, scheme }: VaultRecord): VaultRecord {
    return { addedAt, payload, scheme }
}

async function readVault(): Promise<VaultFile> {
    try {
        const raw = await readFile(vaultPath(), 'utf8')
        const { entries, version } = JSON.parse(raw) as VaultFile
        const known = Object.entries(entries).map(
            ([providerId, record]) => [providerId, withoutTail(record)] as const,
        )

        return version === 1 ? { version, entries: Object.fromEntries(known) } : EMPTY
    } catch {
        // Missing file on first run; anything unreadable starts fresh too.
        return EMPTY
    }
}

async function writeVault(file: VaultFile): Promise<void> {
    const path = vaultPath()
    await mkdir(dirname(path), { recursive: true })

    // Write-then-rename, so a crash mid-write can't torch every stored key.
    const temporary = `${path}.tmp`
    await writeFile(temporary, JSON.stringify(file, null, 2), {
        encoding: 'utf8',
        mode: VAULT_MODE,
    })
    await rename(temporary, path)

    // Vaults written by older builds keep their old mode until rewritten.
    await chmod(path, VAULT_MODE)
}

function encrypt(
    credentials: Readonly<Record<string, string>>,
): Pick<VaultRecord, 'scheme' | 'payload'> {
    const json = JSON.stringify(credentials)

    if (safeStorage.isEncryptionAvailable()) {
        return {
            scheme: 'safeStorage',
            payload: safeStorage.encryptString(json).toString('base64'),
        }
    }

    return { scheme: 'plain', payload: Buffer.from(json, 'utf8').toString('base64') }
}

function decrypt(record: VaultRecord): Record<string, string> | null {
    try {
        const buffer = Buffer.from(record.payload, 'base64')
        const json =
            record.scheme === 'safeStorage'
                ? safeStorage.decryptString(buffer)
                : buffer.toString('utf8')

        const parsed = JSON.parse(json) as unknown

        return typeof parsed === 'object' && parsed !== null
            ? (parsed as Record<string, string>)
            : null
    } catch {
        // A key encrypted under another OS user or a wiped keychain entry;
        // reporting it missing lets the UI ask for it again.
        return null
    }
}

function toConnection(providerId: string, record: VaultRecord): VaultConnectionDto {
    return { providerId, addedAt: record.addedAt }
}

/** A short printable string, or empty — nothing else crosses into the file. */
function cleanId(value: unknown): string {
    return typeof value === 'string' && value.length > 0 && value.length <= 64 ? value : ''
}

async function handleList(): Promise<readonly VaultConnectionDto[]> {
    const vault = await readVault()

    return Object.entries(vault.entries)
        .map(([providerId, record]) => toConnection(providerId, record))
        .toSorted((a, b) => a.addedAt.localeCompare(b.addedAt))
}

async function handleSave(entry: VaultSaveDto): Promise<VaultConnectionDto> {
    const providerId = cleanId(entry?.providerId)

    if (providerId === '' || entry.credentials === null || typeof entry.credentials !== 'object') {
        throw new Error('Malformed vault entry')
    }

    const record: VaultRecord = {
        addedAt: new Date().toISOString(),
        ...encrypt(entry.credentials),
    }

    const vault = await readVault()
    await writeVault({ ...vault, entries: { ...vault.entries, [providerId]: record } })

    return toConnection(providerId, record)
}

async function handleRemove(rawId: unknown): Promise<void> {
    const providerId = cleanId(rawId)
    const vault = await readVault()

    if (providerId === '' || !(providerId in vault.entries)) {
        return
    }

    const entries = { ...vault.entries }
    delete entries[providerId]
    await writeVault({ ...vault, entries })
}

async function handleCredentials(rawId: unknown): Promise<Record<string, string> | null> {
    const providerId = cleanId(rawId)
    const vault = await readVault()
    const record = providerId === '' ? undefined : vault.entries[providerId]

    return record === undefined ? null : decrypt(record)
}

export function registerVaultIpc(): void {
    // Every change reads and writes the whole file.
    const inTurn = oneAtATime()

    ipcMain.handle(
        VAULT_CHANNELS.list,
        rendererOnly(() => inTurn(handleList)),
    )
    ipcMain.handle(
        VAULT_CHANNELS.save,
        rendererOnly((entry: VaultSaveDto) => inTurn(() => handleSave(entry))),
    )
    ipcMain.handle(
        VAULT_CHANNELS.remove,
        rendererOnly((rawId: unknown) => inTurn(() => handleRemove(rawId))),
    )
    ipcMain.handle(
        VAULT_CHANNELS.credentials,
        rendererOnly((rawId: unknown) => inTurn(() => handleCredentials(rawId))),
    )
}
