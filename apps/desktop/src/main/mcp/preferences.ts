import { readFile, rename, writeFile } from 'node:fs/promises'

import {
    AgentError,
    type LimitPeriod,
    type AgentAccess,
    type AnsweredQuestion,
    type MediaKind,
    type McpSettings,
    type SpendAnswer,
    type SpendingLimit,
} from '@umber/ui/mcp'

/** What a new install starts with. An agent can loop, so there is a cap from the first day. */
export const DEFAULT_SETTINGS: McpSettings = {
    enabled: false,
    access: 'images',
    limits: [{ usd: 5, days: 1 }],
}

const ACCESS: readonly AgentAccess[] = ['images', 'videos', 'both']
/** Display order too: shortest window first, all time last. */
const PERIODS: readonly LimitPeriod[] = [1, 7, 30, null]

export function kindsOf(access: AgentAccess): readonly MediaKind[] {
    if (access === 'both') return ['image', 'video']
    return access === 'images' ? ['image'] : ['video']
}

/** Throws what the agent should tell the user when the settings do not allow `kind`. */
export function requireAllowed({ access, enabled }: McpSettings, kind: MediaKind): void {
    if (!enabled) throw new AgentError('The user turned agents off in Umber Settings.')
    if (!kindsOf(access).includes(kind))
        throw new AgentError(
            `The user has ${kind}s turned off for agents. Ask them to allow ${kind}s under Agents in Umber Settings.`,
        )
}

function parseLimit(value: unknown): SpendingLimit {
    if (typeof value !== 'object' || value === null || !('usd' in value) || !('days' in value))
        throw new Error('A limit needs usd and days')
    const { days, usd } = value
    const period = PERIODS.find((candidate) => candidate === days)
    if (period === undefined) throw new Error('A limit period must be 1, 7, 30 or null')
    if (typeof usd !== 'number' || !Number.isFinite(usd) || usd <= 0 || usd > 1_000_000)
        throw new Error('A limit must be a positive amount in USD')
    return { usd, days: period }
}

/** Validates a partial settings update. Throws on any malformed field so nothing half-applies. */
export function parseSettingsPatch(value: unknown): Partial<McpSettings> {
    if (typeof value !== 'object' || value === null) throw new Error('Settings must be an object')
    const patch: { -readonly [Key in keyof McpSettings]?: McpSettings[Key] } = {}
    if ('enabled' in value) {
        if (typeof value.enabled !== 'boolean') throw new Error('Enabled must be a boolean')
        patch.enabled = value.enabled
    }
    if ('access' in value) {
        const access = ACCESS.find((candidate) => candidate === value.access)
        if (access === undefined) throw new Error('Access must be images, videos or both')
        patch.access = access
    }
    if ('limits' in value) {
        if (!Array.isArray(value.limits)) throw new Error('Limits must be a list')
        // One limit per period; a later entry replaces an earlier one.
        const byPeriod = new Map(value.limits.map(parseLimit).map((limit) => [limit.days, limit]))
        patch.limits = PERIODS.flatMap((period) => byPeriod.get(period) ?? [])
    }
    return patch
}

const ANSWERS: readonly SpendAnswer[] = ['once', 'today', 'no']

/** Checks an answer from the renderer. Throws on anything the dialog cannot have sent. */
export function parseAnswer(question: unknown, value: unknown): [AnsweredQuestion, SpendAnswer] {
    const answer = ANSWERS.find((candidate) => candidate === value)
    if (
        answer === undefined ||
        typeof question !== 'object' ||
        question === null ||
        !('jobs' in question) ||
        !('untilUsd' in question) ||
        !Array.isArray(question.jobs) ||
        typeof question.untilUsd !== 'number'
    )
        throw new Error('Malformed answer')
    const jobs: readonly string[] = question.jobs.filter((id) => typeof id === 'string')
    return [{ jobs, untilUsd: question.untilUsd }, answer]
}

export async function readSettings(path: string): Promise<McpSettings> {
    try {
        return {
            ...DEFAULT_SETTINGS,
            // Settings saved before limits existed mean none. Only a new install gets the default.
            limits: [],
            ...parseSettingsPatch(JSON.parse(await readFile(path, 'utf8'))),
        }
    } catch {
        // Missing or unreadable settings never open a listener.
        return DEFAULT_SETTINGS
    }
}

/** Atomic and owner-only, for the settings and the spend ledger. */
export async function writeJson(path: string, value: unknown): Promise<void> {
    await writeFile(`${path}.tmp`, JSON.stringify(value), { mode: 0o600 })
    await rename(`${path}.tmp`, path)
}
