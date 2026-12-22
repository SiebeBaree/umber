import { useCallback, useMemo, useState, type RefObject, type SyntheticEvent } from 'react'

import { VideoPlayer } from '../../components/ui/video-player'
import { cn } from '../../lib/cn'
import { ratioParts } from '../create/catalog'
import type { Creation } from '../gallery/records'

export interface StageProps {
    readonly creation: Creation
    /** Takes its place while it is there. */
    readonly original: Creation | undefined
    /** Holds a clip at its frame, because that is what the composer goes on from. */
    readonly frozen: boolean
    readonly ref: RefObject<HTMLDivElement | null>
}

function plannedRatio({ ratio }: Creation): number {
    const { height, width } = ratioParts(ratio)

    return width / height
}

/** As large as the stage has room for, whole. */
function useFit(ratio: number) {
    return useMemo(() => ({ aspectRatio: ratio, width: `min(100cqw, ${ratio * 100}cqh)` }), [ratio])
}

/**
 * One element for every picture shown after another. It holds on to the last
 * one, and to its shape, until the next is ready, so nothing flashes between.
 */
function Picture({ creation }: { readonly creation: Creation }) {
    const [ratio, setRatio] = useState(() => plannedRatio(creation))
    const style = useFit(ratio)

    // What came back is not always the shape that was asked for.
    const measure = useCallback(({ currentTarget }: SyntheticEvent<HTMLImageElement>) => {
        setRatio(currentTarget.naturalWidth / currentTarget.naturalHeight)
    }, [])

    return (
        <img
            alt={creation.prompt}
            className="col-start-1 row-start-1 block rounded-2xl"
            decoding="sync"
            draggable={false}
            onLoad={measure}
            src={creation.url}
            style={style}
        />
    )
}

function Clip({
    creation,
    frozen,
    hidden,
}: Pick<StageProps, 'creation' | 'frozen'> & { readonly hidden: boolean }) {
    const [ratio, setRatio] = useState(() => plannedRatio(creation))
    const style = useFit(ratio)

    const measure = useCallback(({ target }: SyntheticEvent) => {
        if (target instanceof HTMLVideoElement && target.videoHeight > 0) {
            setRatio(target.videoWidth / target.videoHeight)
        }
    }, [])

    return (
        <div
            className={cn('col-start-1 row-start-1', hidden && 'invisible')}
            inert={frozen}
            onLoadedMetadataCapture={measure}
            style={style}
        >
            <VideoPlayer
                autoPlay
                className="size-full"
                controls={!frozen}
                label={creation.prompt}
                src={creation.url}
            />
        </div>
    )
}

/** The picture or the clip, and nothing else. */
export function Stage({ creation, frozen, original, ref }: StageProps) {
    const picture = original ?? (creation.kind === 'image' ? creation : undefined)

    return (
        <div className="min-h-0 flex-1 px-6" ref={ref}>
            <div className="grid size-full place-items-center [container-type:size]">
                {creation.kind === 'video' ? (
                    <Clip
                        creation={creation}
                        frozen={frozen}
                        hidden={original !== undefined}
                        // A new file starts a new player, which starts playing it.
                        key={creation.url}
                    />
                ) : null}
                {picture === undefined ? null : <Picture creation={picture} />}
            </div>
        </div>
    )
}
