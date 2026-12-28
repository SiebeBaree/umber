import { ArrowUp, RefreshCw, Square } from 'lucide-react'

import { cn } from '../../lib/cn'
import { onSingleClick } from '../../lib/single-click'
import { formatCost, spelled } from '../create/pricing'
import type { Composer } from '../create/use-composer'
import { totalOf, type Sending } from '../create/use-send'

/** Stands where the price was for as long as there is something to call off. */
export function StopButton({ onStop }: { readonly onStop: () => void }) {
    return (
        <button
            className="press flex h-9.5 items-center gap-2 rounded-tile bg-ink px-3.5 font-semibold text-white"
            onClick={onSingleClick(onStop)}
            type="button"
        >
            <Square aria-hidden className="fill-current" size={13} />
            Stop
        </button>
    )
}

interface SendButtonProps {
    readonly composer: Composer
    readonly sending: Sending
    /** On New it always stands out. Elsewhere only when there is something new to pay for. */
    readonly isBig: boolean
}

/** What it costs, on the button that spends it. */
export function SendButton({ composer: { draft, offers }, isBig, sending }: SendButtonProps) {
    const { isAgain, words } = draft
    const isCalm = !isBig && (isAgain || words.trim() === '')
    const Icon = isAgain ? RefreshCw : ArrowUp
    const price = formatCost(totalOf(offers))

    return (
        <button
            aria-label={`${isAgain ? 'Make it again' : 'Make'}, ${spelled(price)}`}
            className={cn(
                'press flex h-9.5 items-center gap-1.5 rounded-tile pr-2.75 pl-3.5 font-semibold whitespace-nowrap tabular-nums',
                isCalm
                    ? 'bg-fill text-soft hover:bg-fill-strong hover:text-ink'
                    : 'bg-accent text-white shadow-raised hover:bg-accent-strong',
                sending.blocker !== null && 'opacity-45',
            )}
            data-keys={sending.blocker === null ? '↵' : undefined}
            data-tip={sending.blocker ?? (isAgain ? 'Make it again' : 'Make')}
            onClick={onSingleClick(sending.send)}
            type="button"
        >
            {price}
            <Icon aria-hidden className="stroke-[2.4]" size={isAgain ? 16 : 18} />
        </button>
    )
}
