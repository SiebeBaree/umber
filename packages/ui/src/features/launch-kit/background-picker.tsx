import { Popover, ToggleGroup } from 'radix-ui'
import { useCallback, useMemo } from 'react'

import { Button } from '../../components/ui/button'
import { Tooltip } from '../../components/ui/tooltip'
import { cn } from '../../lib/cn'
import { toHex, type Colour } from './colour'
import { lookOf, type Background } from './kit'
import { useLaunchKit } from './kit-context'
import { TONES } from './palette'
import { SceneForm } from './scene-form'

/** What stands behind the boards: a colour out of the screenshots, or a scene a model makes. */

const NAMES: Readonly<Record<Background, string>> = {
    mist: 'Pale',
    soft: 'Soft',
    brand: 'Main colour',
    accent: 'Second colour',
    deep: 'Deep',
    night: 'Dark',
    scene: 'Scene',
}

const SWATCH_CLASSES =
    'block rounded-full border border-ink/10 shadow-[inset_0_1px_0_rgb(255_255_255/0.35)]'

const CONTENT_CLASSES = cn(
    'overlay-surface glass-raised z-50 flex w-80 origin-(--radix-popover-content-transform-origin) flex-col gap-3 rounded-3xl p-3 outline-none',
    'data-[state=open]:overlay-enter data-[state=closed]:overlay-exit',
)

function Swatch({ colour }: { readonly colour: Colour }) {
    const style = useMemo(() => ({ background: toHex(colour) }), [colour])

    return <span className={cn(SWATCH_CLASSES, 'size-full')} style={style} />
}

function Swatches() {
    const { change, kit } = useLaunchKit()
    const { background, palette, scene } = kit
    const options = useMemo<readonly Background[]>(
        () => (scene === null ? TONES : [...TONES, 'scene']),
        [scene],
    )

    const pick = useCallback(
        (next: string) => {
            const chosen = options.find((option) => option === next)

            if (chosen !== undefined) {
                change((current) => ({ ...current, background: chosen }))
            }
        },
        [change, options],
    )

    return (
        <ToggleGroup.Root
            aria-label="Background"
            className="flex justify-between"
            onValueChange={pick}
            type="single"
            value={background}
        >
            {options.map((option) => (
                <ToggleGroup.Item
                    aria-label={NAMES[option]}
                    className="size-9 cursor-pointer rounded-full p-1 outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent data-[state=on]:ring-2 data-[state=on]:ring-ink"
                    key={option}
                    value={option}
                >
                    <Swatch
                        colour={
                            option === 'scene'
                                ? (scene?.look.background ?? palette.brand.background)
                                : palette[option].background
                        }
                    />
                </ToggleGroup.Item>
            ))}
        </ToggleGroup.Root>
    )
}

export function BackgroundPicker() {
    const { kit } = useLaunchKit()

    return (
        <Popover.Root>
            <Tooltip label="Background">
                <Popover.Trigger asChild>
                    <Button aria-label="Background" className="p-1.5" size="icon" variant="ghost">
                        <Swatch colour={lookOf(kit).background} />
                    </Button>
                </Popover.Trigger>
            </Tooltip>
            <Popover.Portal>
                <Popover.Content className={CONTENT_CLASSES} collisionPadding={12} sideOffset={12}>
                    <Swatches />
                    <SceneForm />
                </Popover.Content>
            </Popover.Portal>
        </Popover.Root>
    )
}
