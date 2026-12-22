import { useEffect, useMemo, useRef } from 'react'

import { Button } from '../../components/ui/button'
import { headlineBox } from './headline-box'
import type { PlacedText } from './layout-parts'

export interface HeadlineButtonProps {
    /** Null when the board has no headline yet. */
    readonly placed: PlacedText | null
    /** Pixels of the page per pixel of the finished picture. */
    readonly scale: number
    readonly headline: string
    /** Takes the focus back when the field has just closed by key. */
    readonly focused: boolean
    readonly onEdit: () => void
}

/** Opens the headline: the headline itself, or on an empty board a button that shows on hover. */
export function HeadlineButton(props: HeadlineButtonProps) {
    const { focused, headline, onEdit, placed, scale } = props
    const holder = useRef<HTMLDivElement>(null)
    const style = useMemo(
        () => (placed === null ? undefined : headlineBox(placed, scale)),
        [placed, scale],
    )

    useEffect(() => {
        if (focused) {
            holder.current?.querySelector('button')?.focus()
        }
    }, [focused])

    return (
        <div className="contents" ref={holder}>
            {placed === null ? (
                <Button
                    className="absolute top-4 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                    onClick={onEdit}
                    size="sm"
                    variant="overlay"
                >
                    Add a headline
                </Button>
            ) : (
                <button
                    aria-label={`Edit headline: ${headline}`}
                    className="absolute cursor-text rounded-md outline-offset-8 focus-visible:outline-2 focus-visible:outline-accent"
                    onClick={onEdit}
                    style={style}
                    type="button"
                />
            )}
        </div>
    )
}
