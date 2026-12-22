import { Dialog as DialogPrimitive } from 'radix-ui'
import { useRef } from 'react'

import { NotificationStack } from '../notifications/notification-stack'
import { Below } from './below'
import { Stage } from './stage'
import { TopBar } from './top-bar'
import { useHoldingM, useViewerKeys } from './use-viewer-keys'
import { useViewing } from './use-viewing'
import { useWindowFocus } from './use-window-focus'
import { useViewer, type Opened } from './viewer-context'

// No scrim: this covers the page whole. While it fades out it lets clicks through.
const WINDOW_CLASSES =
    'overlay-surface fixed inset-0 z-50 flex flex-col bg-neutral-100 outline-none data-[state=open]:scrim-enter data-[state=closed]:scrim-exit data-[state=closed]:pointer-events-none'

/** The viewer as it was opened once. Opening it again makes a new one. */
export function ViewerWindow({ opened }: { readonly opened: Opened }) {
    const { close, isOpen } = useViewer()
    const windowRef = useRef<HTMLDivElement>(null)
    const stageRef = useRef<HTMLDivElement>(null)
    const viewing = useViewing(opened, stageRef)
    const { current, parent, source } = viewing
    const editing = source !== null

    const onEscapeKeyDown = useViewerKeys(windowRef, viewing)
    const focus = useWindowFocus(windowRef, opened.creation.id, current.id, editing)
    const holding = useHoldingM(windowRef)
    const original = holding && !editing && parent?.kind === 'image' ? parent : undefined

    return (
        <DialogPrimitive.Root onOpenChange={close} open={isOpen}>
            <DialogPrimitive.Portal>
                <DialogPrimitive.Content
                    aria-describedby={undefined}
                    className={WINDOW_CLASSES}
                    onEscapeKeyDown={onEscapeKeyDown}
                    ref={windowRef}
                    {...focus}
                >
                    <DialogPrimitive.Title className="sr-only">
                        {current.prompt}
                    </DialogPrimitive.Title>
                    <TopBar onBack={close} viewing={viewing} />
                    <Stage creation={current} frozen={editing} original={original} ref={stageRef} />
                    <Below {...viewing} />
                    {/* The page's own is behind this, where nobody could reach its Undo. */}
                    {isOpen ? <NotificationStack /> : null}
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    )
}
