import { useId, useState, type ReactElement } from 'react'

import { Button } from '../../components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover'
import { pictureCount } from '../../lib/picture-count'
import { BRIEF_MS, useNotifications } from '../notifications/notifications-context'
import { useGallery } from './gallery-context'

interface DeleteForGoodProps {
    readonly ids: readonly string[]
    readonly onDeleted?: () => void
    /** The button that asks for it. */
    readonly children: ReactElement
}

/** The one deletion that cannot be undone, and so the one that asks first. */
export function DeleteForGood({ children, ids, onDeleted }: DeleteForGoodProps) {
    const { deleteForGood } = useGallery()
    const { notify } = useNotifications()
    const question = useId()
    const [isOpen, setOpen] = useState(false)
    const those = ids.length === 1 ? 'this picture' : `these ${pictureCount(ids.length)}`

    const confirm = async () => {
        setOpen(false)

        if (await deleteForGood(ids)) {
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
                    <Button onClick={() => setOpen(false)}>
                        Keep {ids.length === 1 ? 'it' : 'them'}
                    </Button>
                    <Button look="danger" onClick={() => void confirm()}>
                        Delete
                    </Button>
                </div>
            </PopoverContent>
        </Popover>
    )
}
