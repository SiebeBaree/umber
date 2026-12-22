import { Plus, X } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'

import { Button } from '../../components/ui/button'
import {
    SegmentedControl,
    type SegmentedControlOption,
} from '../../components/ui/segmented-control'
import { Tooltip } from '../../components/ui/tooltip'
import { cn } from '../../lib/cn'
import type {
    LimitUsage,
    AgentAccess,
    McpSettings,
    McpStatus,
    SpendingLimit,
} from '../mcp/contract'
import { useMcp } from '../mcp/mcp-context'
import { AddLimitDialog, periodLabel } from './add-limit-dialog'
import { McpApps } from './mcp-apps'

/**
 * MCP for agents: one switch, the apps that use Umber, what agents may make and
 * how much they may spend. The shell owns the listener and enforces the rest;
 * this section only reads and writes the settings.
 */

const ACCESS_OPTIONS: readonly SegmentedControlOption<AgentAccess>[] = [
    { value: 'images', label: 'Images' },
    { value: 'videos', label: 'Videos' },
    { value: 'both', label: 'Both' },
]

/** Whole dollars stay whole, so a limit reads "$10" rather than "$10.00". */
function formatUsd(amount: number): string {
    return Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`
}

function EnabledSwitch({
    checked,
    disabled,
    onChange,
}: {
    readonly checked: boolean
    readonly disabled: boolean
    readonly onChange: () => void
}) {
    return (
        <button
            aria-checked={checked}
            aria-label="Enable MCP"
            className={cn(
                'relative h-6 w-10 shrink-0 cursor-pointer rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent disabled:opacity-45',
                checked ? 'bg-accent' : 'bg-ink/15',
            )}
            disabled={disabled}
            onClick={onChange}
            role="switch"
            type="button"
        >
            <span
                aria-hidden
                className={cn(
                    'absolute top-0.5 size-5 rounded-full bg-white shadow-sm',
                    checked ? 'left-[18px]' : 'left-0.5',
                )}
            />
        </button>
    )
}

function LimitRow({
    limit,
    onRemove,
}: {
    readonly limit: LimitUsage
    readonly onRemove: (limit: LimitUsage) => void
}) {
    const reached = limit.spent >= limit.usd
    const name = `${formatUsd(limit.usd)} ${periodLabel(limit.days)}`
    const remove = useCallback(() => onRemove(limit), [limit, onRemove])

    return (
        <li className="flex h-11 items-center gap-3">
            <span className="flex-1 text-sm tabular-nums">{name}</span>
            <span
                className={cn('text-[13px] tabular-nums', reached ? 'text-rose-600' : 'text-muted')}
            >
                ${limit.spent.toFixed(2)} spent
            </span>
            <Tooltip label="Remove this limit">
                <Button
                    aria-label={`Remove the ${name} limit`}
                    className="-me-2"
                    onClick={remove}
                    size="icon-sm"
                    variant="ghost"
                >
                    <X aria-hidden />
                </Button>
            </Tooltip>
        </li>
    )
}

function SpendingLimits({
    limits,
    onChange,
}: {
    readonly limits: readonly LimitUsage[]
    readonly onChange: (limits: readonly SpendingLimit[]) => void
}) {
    const [adding, setAdding] = useState(false)
    const open = useCallback(() => setAdding(true), [])
    const settings = useMemo(() => limits.map(({ days, usd }) => ({ days, usd })), [limits])
    const add = useCallback(
        (limit: SpendingLimit) => onChange([...settings, limit]),
        [settings, onChange],
    )
    const remove = useCallback(
        (limit: SpendingLimit) => onChange(settings.filter((kept) => kept.days !== limit.days)),
        [settings, onChange],
    )

    return (
        <>
            <div className="flex h-11 items-center gap-3">
                <h3 className="flex-1 text-sm font-medium">Spending limits</h3>
                {limits.length === 0 ? <span className="text-[13px] text-muted">None</span> : null}
                <Button className="-me-3.5" onClick={open} size="sm" variant="ghost">
                    <Plus aria-hidden />
                    Add limit
                </Button>
            </div>
            <ul>
                {limits.map((limit) => (
                    <LimitRow key={String(limit.days)} limit={limit} onRemove={remove} />
                ))}
            </ul>
            <AddLimitDialog onAdd={add} onOpenChange={setAdding} open={adding} />
        </>
    )
}

/** The settings the section writes, as stable callbacks. */
function useSettingsActions(
    status: McpStatus | null,
    update: (patch: Partial<McpSettings>) => void,
) {
    const toggle = useCallback(() => {
        if (status !== null) update({ enabled: !status.enabled })
    }, [status, update])
    const setAccess = useCallback((access: AgentAccess) => update({ access }), [update])
    const setLimits = useCallback(
        (limits: readonly SpendingLimit[]) => update({ limits }),
        [update],
    )
    return { toggle, setAccess, setLimits }
}

export function McpSection() {
    const { bridge, busy, error, status, update } = useMcp()
    const { setAccess, setLimits, toggle } = useSettingsActions(status, update)
    if (bridge === undefined) return null

    const problem = error ?? status?.error ?? null

    return (
        <section aria-labelledby="settings-mcp" className="glass rounded-3xl p-6">
            <div className="flex items-center justify-between gap-4">
                <h2 className="font-semibold" id="settings-mcp">
                    MCP
                </h2>
                <EnabledSwitch
                    checked={status?.enabled ?? false}
                    disabled={busy || status === null}
                    onChange={toggle}
                />
            </div>
            {problem === null ? null : (
                <p className="mt-2 text-[13px] text-rose-600" role="alert">
                    {problem}
                </p>
            )}
            {status?.enabled ? (
                <div className="mt-3 -mb-2">
                    {status.listening ? <McpApps url={status.url} /> : null}
                    <div className="mt-4 flex h-11 items-center justify-between gap-3">
                        <h3 className="text-sm font-medium">Agents can make</h3>
                        <SegmentedControl
                            aria-label="What agents can make"
                            onValueChange={setAccess}
                            options={ACCESS_OPTIONS}
                            value={status.access}
                        />
                    </div>
                    <SpendingLimits limits={status.limits} onChange={setLimits} />
                </div>
            ) : null}
        </section>
    )
}
