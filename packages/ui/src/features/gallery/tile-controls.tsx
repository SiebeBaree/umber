import { Download, Heart, Trash2, Undo2, type LucideIcon } from 'lucide-react'
import { useCallback, type MouseEvent } from 'react'

import { Button } from '../../components/ui/button'
import { Tooltip } from '../../components/ui/tooltip'
import { cn } from '../../lib/cn'
import { mediaExtension } from '../../lib/media'
import type { Creation } from './records'

/**
 * Asks for a creation's selection to change: `toggle` flips this one, `range`
 * is the Shift sweep from the last creation touched.
 */
export type SelectRequest = (id: string, mode: 'toggle' | 'range') => void

/** Everything a tile can ask for. One stable object, so a wall of tiles only
 * renders again when something on it changed. */
export interface TileActions {
    readonly open: (id: string) => void
    readonly select: SelectRequest
    readonly setFavorite: (id: string, favorite: boolean) => void
    readonly remove: (ids: readonly string[]) => void
    readonly putBack: (ids: readonly string[]) => void
    readonly deleteForGood: (ids: readonly string[]) => void
}

/** Always the same chip, so what is under the pointer never depends on the tile. */
function TileButton({
    className,
    icon: Icon,
    label,
    onClick,
    pressed,
    prompt,
}: {
    readonly icon: LucideIcon
    readonly label: string
    readonly prompt: string
    readonly onClick: (event: MouseEvent<HTMLButtonElement>) => void
    readonly pressed?: boolean | undefined
    readonly className?: string | undefined
}) {
    return (
        <Tooltip label={label}>
            <Button
                aria-label={`${label} “${prompt}”`}
                aria-pressed={pressed}
                className={className}
                onClick={onClick}
                size="icon-sm"
                variant="overlay"
            >
                <Icon aria-hidden className={cn(pressed === true && 'fill-current')} />
            </Button>
        </Tooltip>
    )
}

function KeptControls({
    actions,
    image,
}: {
    readonly image: Creation
    readonly actions: TileActions
}) {
    const favorite = image.favorite === true

    const toggleFavorite = useCallback(() => {
        actions.setFavorite(image.id, !favorite)
    }, [actions, favorite, image.id])

    const remove = useCallback(() => {
        actions.remove([image.id])
    }, [actions, image.id])

    return (
        <>
            <TileButton
                icon={Heart}
                label="Favourite"
                onClick={toggleFavorite}
                pressed={favorite}
                prompt={image.prompt}
            />
            <Tooltip label="Download">
                <Button
                    aria-label={`Download “${image.prompt}”`}
                    asChild
                    size="icon-sm"
                    variant="overlay"
                >
                    <a
                        download={`umber-${image.id.slice(0, 8)}.${mediaExtension(image.mediaType, image.kind)}`}
                        href={image.url}
                    >
                        <Download aria-hidden />
                    </a>
                </Button>
            </Tooltip>
            <TileButton icon={Trash2} label="Delete" onClick={remove} prompt={image.prompt} />
        </>
    )
}

function DeletedControls({
    actions,
    image,
}: {
    readonly image: Creation
    readonly actions: TileActions
}) {
    const putBack = useCallback(() => {
        actions.putBack([image.id])
    }, [actions, image.id])

    const deleteForGood = useCallback(() => {
        actions.deleteForGood([image.id])
    }, [actions, image.id])

    return (
        <>
            <TileButton icon={Undo2} label="Put back" onClick={putBack} prompt={image.prompt} />
            {/* The one control here with no way back, so it reddens under the
                pointer rather than looking like its harmless neighbour right up
                to the click. */}
            <TileButton
                className="hover:text-rose-600"
                icon={Trash2}
                label="Delete for good"
                onClick={deleteForGood}
                prompt={image.prompt}
            />
        </>
    )
}

/**
 * The controls over the picture, revealed on hover.
 *
 * The reveal lives on the wrapper so each button keeps its own hover/press
 * transitions untouched. `pointer-events` gates clicks while hidden, but
 * tabbing still reaches the buttons — `has-[:focus-visible]` brings them into
 * view for exactly that case. While a selection is underway the controls stay
 * put away: the dock holds these actions for the whole selection, and a lone
 * delete button over a tile mid-sweep would invite the wrong click.
 */
export function TileControls({
    actions,
    hidden,
    image,
}: {
    readonly hidden: boolean
    readonly image: Creation
    readonly actions: TileActions
}) {
    const Controls = image.deletedAt === undefined ? KeptControls : DeletedControls

    return (
        <span
            className={cn(
                'pointer-events-none absolute top-2.5 right-2.5 flex translate-y-1 gap-1.5 opacity-0 transition-[opacity,translate] duration-200 ease-out',
                !hidden &&
                    'group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100 has-[:focus-visible]:pointer-events-auto has-[:focus-visible]:translate-y-0 has-[:focus-visible]:opacity-100',
            )}
            data-no-marquee
        >
            <Controls actions={actions} image={image} />
        </span>
    )
}
