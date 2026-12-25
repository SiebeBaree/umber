import { useLayoutEffect, useRef, useState, type RefObject } from 'react'

import { cn } from '../../lib/cn'
import { onSingleClick } from '../../lib/single-click'
import type { Creation } from '../gallery/records'
import type { RunningJob } from '../generate/job'
import { Clip } from '../pictures/clip'
import { flyTo } from '../pictures/flight'
import { Photo } from '../pictures/photo'
import { usePlaceOfPicture } from '../pictures/use-place-of-picture'
import { Sheen, useSeconds } from '../pictures/waiting'
import { isAbout } from './use-piece'

/** As large as it goes in the window, in the middle. */
function windowSpot(shape: number) {
    const width = Math.min(window.innerWidth, window.innerHeight * shape)

    return {
        x: (window.innerWidth - width) / 2,
        y: (window.innerHeight - width / shape) / 2,
        width,
    }
}

/** Keeps the picture in the whole window while it is `isFull`, also when the window changes. */
function useFill(ref: RefObject<HTMLElement | null>, isFull: boolean, shape: number) {
    const isFirst = useRef(true)

    useLayoutEffect(() => {
        const { current: element } = ref

        if (element === null || (isFirst.current && !isFull)) {
            isFirst.current = false

            return
        }

        const fill = (still: boolean) => flyTo(element, isFull ? windowSpot(shape) : null, still)
        const refill = () => fill(true)

        fill(isFirst.current)
        isFirst.current = false

        if (!isFull) {
            return
        }

        window.addEventListener('resize', refill)

        return () => window.removeEventListener('resize', refill)
    }, [isFull, ref, shape])
}

function Change({ job }: { readonly job: RunningJob }) {
    const seconds = useSeconds(job.startedAt)

    return (
        <li className="flex animate-appear gap-3">
            <span className="truncate">{job.prompt}</span>
            {seconds === undefined ? null : (
                <span className="shrink-0 tabular-nums">{seconds} s</span>
            )}
        </li>
    )
}

interface ChangesProps {
    readonly changes: readonly RunningJob[]
    readonly isOnClip: boolean
}

/** What is being changed about it, on top of the picture. A clip has its controls at the bottom. */
function Changes({ changes, isOnClip }: ChangesProps) {
    return (
        <ul
            className={cn(
                'pointer-events-none absolute inset-x-0 grid animate-appear gap-1 from-deep/75 to-transparent px-4.5 font-semibold text-white',
                isOnClip
                    ? 'top-0 bg-linear-to-b pt-3.5 pb-12'
                    : 'bottom-0 bg-linear-to-t pt-12 pb-3.5',
            )}
        >
            {changes.map((job) => (
                <Change job={job} key={job.id} />
            ))}
        </ul>
    )
}

/** The pictures on top of each other, each of them once and as it is stored now. */
function stacked(...pictures: readonly Creation[]): readonly Creation[] {
    return [...new Map(pictures.map((picture) => [picture.id, picture])).values()]
}

interface LayersProps {
    readonly creation: Creation
    /** A version someone only has a look at. */
    readonly peeked: Creation | null
    readonly isFull: boolean
    readonly onFill: () => void
}

/** The open one on top of the one that was there, which stays until there is something to see. */
function Layers({ creation, isFull, onFill, peeked }: LayersProps) {
    const [shown, setShown] = useState(creation)

    return stacked(shown, creation, peeked ?? creation).map((layer, at) => {
        const isOpen = layer.id === creation.id
        const onShown = () => isOpen && setShown(layer)

        return isOpen && layer.kind === 'video' ? (
            <Clip
                creation={layer}
                isFull={isFull}
                key={layer.id}
                onFill={onFill}
                onShown={onShown}
            />
        ) : (
            <Photo creation={layer} isOver={at > 0} isSharp key={layer.id} onShown={onShown} />
        )
    })
}

interface OpenPictureProps extends LayersProps {
    readonly shape: number
    /** What is being made of it, or of another version. */
    readonly changes: readonly RunningJob[]
    /** The picture itself, for whoever needs the frame a clip stands at. */
    readonly picture: RefObject<HTMLDivElement | null>
}

/**
 * The picture someone has open, at its place in the page or in the whole window.
 * A new version comes up on top of the one it was made from.
 */
export function OpenPicture(props: OpenPictureProps) {
    const { changes, creation, isFull, onFill, peeked, picture, shape } = props
    const isBusy = changes.some((job) => isAbout(job, creation))
    const ref = usePlaceOfPicture(creation.id, 'open')
    useFill(ref, isFull, shape)

    return (
        <div
            className={cn(
                'edged absolute inset-0 origin-top-left overflow-clip rounded-tile shadow-picture data-flying:will-change-transform',
                isFull && 'shadow-none',
            )}
            data-picture={creation.id}
            ref={ref}
        >
            <div
                className={cn(
                    'absolute inset-0 transition-[filter] duration-300',
                    isBusy && 'brightness-72 saturate-50',
                )}
                ref={picture}
            >
                <Layers creation={creation} isFull={isFull} onFill={onFill} peeked={peeked} />
            </div>
            {isBusy ? <Sheen /> : null}
            {creation.kind === 'image' ? (
                <button
                    aria-label={isFull ? 'Back to the page' : 'Fill the window'}
                    className="absolute inset-0 rounded-[inherit] -outline-offset-2"
                    // The second click of a double click on the wall lands here.
                    onClick={onSingleClick(onFill)}
                    type="button"
                />
            ) : null}
            {changes.length === 0 ? null : (
                <Changes changes={changes} isOnClip={creation.kind === 'video'} />
            )}
        </div>
    )
}
