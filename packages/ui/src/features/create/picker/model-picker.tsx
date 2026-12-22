import { ChevronDown } from 'lucide-react'
import { Popover } from 'radix-ui'

import { Button } from '../../../components/ui/button'
import { cn } from '../../../lib/cn'
import { ProviderMark } from '../catalog/provider-mark'
import type { Composer } from '../use-composer'
import { PickerPanel } from './picker-panel'
import { useOpening, type OpeningProps } from './use-opening'

const PANEL_CLASSES = cn(
    'overlay-surface glass-raised z-50 flex h-[27rem] w-[28rem] origin-(--radix-popover-content-transform-origin) flex-col rounded-2xl outline-none',
    // A fixed height, so the panel stays put while a search shortens the list,
    // but never more than the window has room for.
    'max-h-(--radix-popover-content-available-height)',
    'data-[state=open]:overlay-enter data-[state=closed]:overlay-exit',
)

/** Room the panel leaves at the edges of the window, and at the top for the header. */
const KEEP_CLEAR = { top: 68, right: 12, bottom: 12, left: 12 }

export interface ModelPickerProps extends OpeningProps {
    readonly composer: Composer
}

/**
 * The model, or the models being compared, and the panel to choose them in.
 * Choosing one is a step on the way to sending, so the keyboard goes to the
 * prompt after it, and back there too when the shortcut opened the panel.
 */
export function ModelPicker({ composer, focusPrompt, onLocked }: ModelPickerProps) {
    const opening = useOpening({ focusPrompt, onLocked })
    const { model } = composer.choices
    const others = composer.comparison.others.length
    const label = others === 0 ? model.name : `${model.name} +${others}`

    return (
        <Popover.Root onOpenChange={opening.changeOpen} open={opening.open}>
            <Popover.Trigger asChild ref={opening.triggerRef}>
                <Button
                    aria-label={`Model: ${label}`}
                    className="group gap-2 ps-3 pe-3 text-[13px]"
                    variant="glass"
                >
                    <ProviderMark className="size-4 text-muted" provider={model.provider} />
                    {label}
                    <ChevronDown
                        aria-hidden
                        className="size-3.5 text-muted transition-transform duration-200 ease-out group-data-[state=open]:rotate-180"
                    />
                </Button>
            </Popover.Trigger>

            <Popover.Portal>
                <Popover.Content
                    align="start"
                    aria-label="Choose a model"
                    className={PANEL_CLASSES}
                    collisionPadding={KEEP_CLEAR}
                    onCloseAutoFocus={opening.returnFocus}
                    onKeyDown={opening.leave}
                    sideOffset={8}
                >
                    <PickerPanel
                        composer={composer}
                        onDone={opening.done}
                        onLocked={opening.locked}
                    />
                </Popover.Content>
            </Popover.Portal>
        </Popover.Root>
    )
}
