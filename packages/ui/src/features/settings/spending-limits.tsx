import { Plus } from 'lucide-react'
import { useState } from 'react'

import { Button } from '../../components/ui/button'
import { Tabs } from '../../components/ui/tabs'
import { cn } from '../../lib/cn'
import { onEscape } from '../../lib/use-shortcut'
import type { LimitPeriod, LimitUsage, SpendingLimit } from '../mcp/contract'
import { RemoveButton, Row, ROW, ROW_BUTTON } from './rows'

const PERIODS = [
    { value: 'day', label: 'a day', days: 1 },
    { value: 'week', label: 'a week', days: 7 },
    { value: 'month', label: 'a month', days: 30 },
    { value: 'ever', label: 'in total', days: null },
] as const satisfies readonly {
    readonly value: string
    readonly label: string
    readonly days: LimitPeriod
}[]

type Period = (typeof PERIODS)[number]['value']

/** "$5" and "$2.50". */
function dollars(usd: number): string {
    return `$${Number.isInteger(usd) ? usd : usd.toFixed(2)}`
}

function Limit({ limit, onRemove }: { readonly limit: LimitUsage; readonly onRemove: () => void }) {
    const { days, spent, usd } = limit
    const name = `${dollars(usd)} ${PERIODS.find((period) => period.days === days)?.label}`
    const isReached = spent >= usd

    return (
        <Row
            detail={
                <span className={cn(isReached && 'text-danger')}>${spent.toFixed(2)} used</span>
            }
            title={name}
        >
            <span aria-hidden className="h-1.5 w-30 overflow-hidden rounded-full bg-fill">
                <span
                    className={cn(
                        'block h-full rounded-full',
                        isReached ? 'bg-danger' : 'bg-accent',
                    )}
                    style={{ width: `${Math.min(1, spent / usd) * 100}%` }}
                />
            </span>
            <RemoveButton label={`Remove the limit of ${name}`} onClick={onRemove} />
        </Row>
    )
}

interface NewLimitProps {
    readonly onAdd: (limit: SpendingLimit) => void
    readonly onCancel: () => void
}

/** The line a limit is typed on. */
function NewLimit({ onAdd, onCancel }: NewLimitProps) {
    const [amount, setAmount] = useState('')
    const [period, setPeriod] = useState<Period>('week')
    const usd = Math.round(Number(amount.replace(',', '.')) * 100) / 100
    const isAmount = Number.isFinite(usd) && usd > 0

    return (
        // Escape works from everything in it, the tabs as well.
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
        <form
            className={cn(ROW, 'animate-appear border-b border-line')}
            onKeyDown={onEscape(onCancel)}
            onSubmit={(event) => {
                event.preventDefault()
                const days = PERIODS.find(({ value }) => value === period)?.days

                if (isAmount && days !== undefined) {
                    onAdd({ usd, days })
                }
            }}
        >
            <label className="flex h-9 w-23 items-center gap-1 rounded-control bg-white px-2.5 shadow-low focus-within:outline-2 focus-within:outline-accent">
                $
                <input
                    aria-label="Amount in dollars"
                    autoComplete="off"
                    // Someone just asked for this very field.
                    // oxlint-disable-next-line jsx-a11y/no-autofocus
                    autoFocus
                    className="min-w-0 flex-1"
                    inputMode="decimal"
                    onChange={({ target }) => setAmount(target.value)}
                    placeholder="10"
                    value={amount}
                />
            </label>
            <Tabs label="Period" onChange={setPeriod} tabs={PERIODS} value={period} />
            <Button className="ms-auto" disabled={!isAmount} type="submit">
                Add
            </Button>
        </form>
    )
}

interface SpendingLimitsProps {
    readonly limits: readonly LimitUsage[]
    /** A limit for a period that has one already takes its place. */
    readonly onChange: (limits: readonly SpendingLimit[]) => void
}

export function SpendingLimits({ limits, onChange }: SpendingLimitsProps) {
    const [isAdding, setAdding] = useState(false)
    const plain = limits.map(({ days, usd }) => ({ days, usd }))

    return (
        <>
            {limits.map((limit) => (
                <Limit
                    key={limit.days}
                    limit={limit}
                    onRemove={() => onChange(plain.filter(({ days }) => days !== limit.days))}
                />
            ))}
            {isAdding ? (
                <NewLimit
                    onAdd={(limit) => {
                        onChange([...plain, limit])
                        setAdding(false)
                    }}
                    onCancel={() => setAdding(false)}
                />
            ) : (
                <div className="border-b border-line">
                    <button
                        className={cn(ROW, ROW_BUTTON, 'text-soft hover:text-ink')}
                        onClick={() => setAdding(true)}
                        type="button"
                    >
                        <Plus aria-hidden size={18} />
                        Add a limit
                    </button>
                </div>
            )}
        </>
    )
}
