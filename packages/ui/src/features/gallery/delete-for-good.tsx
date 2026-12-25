import { useId, useState, type ReactElement } from 'react'

import { Button } from '../../components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover'
import { countOf, wordFor } from '../../lib/picture-count'
import { BRIEF_MS, useNotifications } from '../notifications/notifications-context'
import { useGallery } from './gallery-context'
import type { Creation } from './records'

interface DeleteForGoodProps {
    readonly creations: readonly Creation[]
    readonly onDeleted?: () => void
    /** The button that asks for it. */
    readonly children: ReactElement
}

/** The one deletion that cannot be undone, and so the one that asks first. */
export function DeleteForGood({ children, creations, onDeleted }: DeleteForGoodProps) {
    const { deleteForGood } = useGallery()
    const { notify } = useNotifications()
    const question = useId()
    const [isOpen, setOpen] = useState(false)
    const isOne = creations.length === 1
    const those = isOne ? `this ${wordFor(creations)}` : `these ${countOf(creations)}`

    const confirm = async () => {
        setOpen(false)

        if (await deleteForGood(creations.map(({ id }) => id))) {
            notify({ title: 'Deleted for good', lifetime: BRIEF_MS })
            onDeleted?.()
        }
    }

    return (
        <Popover onOpenChange={setOpen} open={isOpen}>
            <PopoverTrigger asChild>{children}</PopoverTrigger>
            <PopoverContent
                aria-labelledby={question}
                className="flex w-72 flex-col gap-3.5 p-4"
                sideOffset={12}
            >
                <p id={question}>Delete {those} for good? This cannot be undone.</p>
                {/* The focus goes to the first, so Enter lands on the harmless one. */}
                <div className="flex gap-2">
                    <Button onClick={() => setOpen(false)}>Keep {isOne ? 'it' : 'them'}</Button>
                    <Button look="danger" onClick={() => void confirm()}>
                        Delete
                    </Button>
                </div>
            </PopoverContent>
        </Popover>
    )
}
