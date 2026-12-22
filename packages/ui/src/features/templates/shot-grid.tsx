import { useMemo } from 'react'

import { cn } from '../../lib/cn'
import { ratioParts, type ImageModel } from '../create/catalog'
import { ShotTile, type ShotActions, type ShotTileProps } from './shot-tile'
import { shownRatio, type Shot } from './template-set'

export interface ShotGridProps {
    readonly shots: readonly Shot[]
    readonly actions: ShotActions
    readonly model: ImageModel
}

/** A set whose pictures all have one shape. */
export function ShotGrid({ actions, model, shots }: ShotGridProps) {
    // Portrait sets fit four across on a wide window; square cards need the
    // width of three to hold their prompt without scrolling.
    const portrait = shots.some((shot) => shot.card.ratio !== '1:1')

    return (
        <ul
            className={cn(
                'grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-3',
                portrait && 'lg:grid-cols-4',
            )}
        >
            {shots.map((shot) => (
                <li key={shot.id}>
                    <ShotTile actions={actions} maker={model.provider} shot={shot} shots={shots} />
                </li>
            ))}
        </ul>
    )
}

/** Its share of the row's width is its shape, which is what makes every tile in it equally tall. */
function RowItem(props: ShotTileProps) {
    const { height, width } = ratioParts(shownRatio(props.shot.card))
    const style = useMemo(() => ({ flex: `${width / height} 1 0` }), [height, width])

    return (
        <li className="min-w-0" style={style}>
            <ShotTile {...props} />
        </li>
    )
}

export interface ShotRowProps extends ShotGridProps {
    readonly onPick?: ShotTileProps['onPick']
    /** The chosen one, which the others step back for. */
    readonly picked?: string | null
}

/** Pictures of different shapes side by side at one height. */
export function ShotRow({ actions, model, onPick, picked = null, shots }: ShotRowProps) {
    return (
        <ul className="flex gap-4">
            {shots.map((shot) => (
                <RowItem
                    actions={actions}
                    dimmed={picked !== null && picked !== shot.id}
                    key={shot.id}
                    maker={model.provider}
                    // A click on the chosen one opens it, like any other picture.
                    onPick={picked === shot.id ? undefined : onPick}
                    shot={shot}
                    shots={shots}
                />
            ))}
        </ul>
    )
}
