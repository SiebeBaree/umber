import { Check, Copy, Info } from 'lucide-react'
import { Popover } from 'radix-ui'
import { useEffect, type KeyboardEvent } from 'react'

import { Button } from '../../components/ui/button'
import { Tooltip } from '../../components/ui/tooltip'
import { cn } from '../../lib/cn'
import { keepFromShortcuts } from '../../lib/use-shortcut'
import { costLabel } from '../gallery/cost-label'
import type { Creation } from '../gallery/records'
import { useCopyText } from '../mcp/use-copy-text'

/** How long the button says that it worked. */
const COPIED_MS = 1800

const PANEL_CLASSES = cn(
    'overlay-surface glass-raised z-50 w-80 origin-(--radix-popover-content-transform-origin) rounded-2xl p-4 outline-none',
    'data-[state=open]:overlay-enter data-[state=closed]:overlay-exit',
)

/** "13 Aug 2026, 15:30", short enough for one line. */
function madeAt(createdAt: number): string {
    const date = new Date(createdAt)
    const day = date.toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    })
    const time = date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })

    return `${day}, ${time}`
}

/** "8.4s", or "2m 13s" past the minute. Tenths are where two models differ. */
function timeTaken(generationMs: number): string {
    const seconds = Math.round(generationMs / 100) / 10

    if (seconds < 60) {
        return `${seconds.toFixed(1)}s`
    }

    const whole = Math.round(seconds)

    return `${Math.floor(whole / 60)}m ${whole % 60}s`
}

/** What is known about how a creation was made. An older one knows less, and leaves that out. */
function factsOf(creation: Creation): readonly (readonly [label: string, value: string])[] {
    const { createdAt, durationSeconds, generationMs, modelName, ratio, resolution } = creation

    return [
        ['Model', modelName],
        ['Price', costLabel(creation)],
        ['Size', resolution ? `${ratio}, ${resolution}` : ratio],
        ['Length', durationSeconds === undefined ? null : `${durationSeconds}s`],
        ['Made', madeAt(createdAt)],
        ['Took', generationMs === undefined ? null : timeTaken(generationMs)],
    ].flatMap(([label, value]) => (label && value ? [[label, value] as const] : []))
}

function CopyPrompt({ prompt }: { readonly prompt: string }) {
    const { copied, copy, reset } = useCopyText(prompt)

    useEffect(() => {
        const timer = copied ? setTimeout(reset, COPIED_MS) : undefined

        return () => {
            clearTimeout(timer)
        }
    }, [copied, reset])

    return (
        <Tooltip label={copied ? 'Copied' : 'Copy prompt'}>
            <Button
                aria-label="Copy prompt"
                className="-me-1.5 -mt-1.5"
                onClick={copy}
                size="icon-sm"
                variant="ghost"
            >
                {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
            </Button>
        </Tooltip>
    )
}

/** Leaves the keyboard where it was, so the keys go on turning pictures with the details open and after. */
function keepFocus(event: Event) {
    event.preventDefault()
}

/** Up and Down scroll a long prompt that has the focus, and leave the versions alone. */
function keepScrolling(event: KeyboardEvent) {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.stopPropagation()
    }
}

/** How the creation on show was made: the whole prompt, then what is known about the run. */
export function Details({
    creation,
    onOpenChange,
    open,
}: {
    readonly creation: Creation
    readonly onOpenChange: (open: boolean) => void
    readonly open: boolean
}) {
    return (
        <Popover.Root onOpenChange={onOpenChange} open={open}>
            <Tooltip label="Details">
                <Popover.Trigger asChild>
                    <Button aria-label="Details" size="icon" variant="ghost">
                        <Info aria-hidden />
                    </Button>
                </Popover.Trigger>
            </Tooltip>

            <Popover.Content
                align="end"
                aria-label="Details"
                className={PANEL_CLASSES}
                collisionPadding={12}
                onCloseAutoFocus={keepFocus}
                onEscapeKeyDown={keepFromShortcuts}
                onKeyDown={keepScrolling}
                onOpenAutoFocus={keepFocus}
                sideOffset={8}
            >
                <div className="flex items-start gap-2">
                    <p className="max-h-48 min-w-0 flex-1 overflow-y-auto text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap select-text">
                        {creation.prompt}
                    </p>
                    <CopyPrompt key={creation.id} prompt={creation.prompt} />
                </div>
                <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-[13px]">
                    {factsOf(creation).map(([label, value]) => (
                        <div className="contents" key={label}>
                            <dt className="text-muted">{label}</dt>
                            <dd className="text-end tabular-nums">{value}</dd>
                        </div>
                    ))}
                </dl>
            </Popover.Content>
        </Popover.Root>
    )
}
