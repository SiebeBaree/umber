import { ArrowRight, Lock } from 'lucide-react'
import { useRef } from 'react'

import { Button } from '../../components/ui/button'
import { TextInput } from '../../components/ui/text-input'
import { Tooltip } from '../../components/ui/tooltip'
import { CheckLine } from './check-line'
import { OwnerMenu } from './owner-menu'
import { useKeyEntry, type KeyEntryProps } from './use-key-entry'

export interface PasteKeyFieldProps extends KeyEntryProps {
    readonly placeholder: string
}

function SubmitKey({ busy }: { readonly busy: boolean }) {
    return (
        <Button
            aria-label="Connect"
            className="absolute top-1/2 end-1 -translate-y-1/2"
            disabled={busy}
            size="icon-sm"
            type="submit"
            variant="ghost"
        >
            <ArrowRight aria-hidden />
        </Button>
    )
}

/**
 * One field for any key. Most keys say whose they are, and pasting one of those
 * is the whole job. For the others a small menu asks.
 */
export function PasteKeyField(props: PasteKeyFieldProps) {
    const { checking, placeholder } = props
    const busy = checking.check.phase === 'checking'
    const entry = useKeyEntry(props)
    const inputRef = useRef<HTMLInputElement>(null)

    return (
        <form onSubmit={entry.submit}>
            <div className="relative">
                <Tooltip label="Stays on this computer and goes only to the company it is from.">
                    <Lock
                        aria-hidden
                        className="absolute top-1/2 start-3.5 size-4 -translate-y-1/2 text-muted"
                    />
                </Tooltip>
                <TextInput
                    aria-label="Key"
                    autoComplete="off"
                    className="ps-10 pe-11"
                    onChange={entry.change}
                    onPaste={entry.paste}
                    placeholder={placeholder}
                    readOnly={busy}
                    ref={inputRef}
                    spellCheck={false}
                    type="password"
                    value={entry.value}
                />
                {entry.value.trim() === '' ? null : <SubmitKey busy={busy} />}

                <OwnerMenu
                    inputRef={inputRef}
                    onAnswer={entry.answer}
                    onOpenChange={entry.setAsking}
                    open={entry.asking}
                />
            </div>

            <CheckLine check={checking.check} connectAnyway={checking.connectAnyway} />
        </form>
    )
}
