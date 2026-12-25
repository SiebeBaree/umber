import { useState, type ComponentProps } from 'react'

import { cn } from '../../lib/cn'
import { urlOf } from '../../lib/url-of'
import type { Creation } from '../gallery/records'
import { isFresh, markSeen } from './fresh'
import { noteShape } from './shape'
import { useThumb } from './thumbs'

/** How long after each other the pictures of one run come up, in milliseconds. */
const AFTER_EACH_OTHER = 120

interface FileProps extends Pick<ComponentProps<'img'>, 'alt' | 'className' | 'decoding' | 'src'> {
    /** The picture it is a file of. */
    readonly id: string
    readonly onReady: () => void
}

/** One file of a picture. It is ready when it can be drawn, which is later than when it is loaded. */
function File({ alt, className, id, onReady, ...rest }: FileProps) {
    const onLoad = async (file: HTMLImageElement) => {
        noteShape(id, file.naturalWidth, file.naturalHeight)
        await file.decode().catch(() => null)
        onReady()
    }

    return (
        <img
            alt={alt}
            className={cn('absolute inset-0 size-full object-cover', className)}
            draggable={false}
            onLoad={({ currentTarget }) => void onLoad(currentTarget)}
            {...rest}
        />
    )
}

interface PhotoProps {
    readonly creation: Creation
    /** Shows the file itself as soon as it is loaded. The small copy is enough for the wall. */
    readonly isSharp?: boolean
    /** Another version lies under it, and stays in sight until this one covers it. */
    readonly isOver?: boolean
    /** Which one of its run it is, because new ones come up one by one. */
    readonly turn?: number
    /** It is all there: loaded, and developed when it was new. */
    readonly onShown?: () => void
}

/** What there is to see of a picture by now, and whether it still has to come up. */
function useShown(id: string, onShown: PhotoProps['onShown']) {
    const [shown, setShown] = useState<'nothing' | 'copy' | 'file'>('nothing')
    const [isNew, setNew] = useState(() => isFresh(id))

    return {
        shown,
        isNew,
        onCopy: () => setShown((now) => (now === 'file' ? now : 'copy')),
        onFile: () => {
            setShown('file')

            if (!isNew) {
                onShown?.()
            }
        },
        onDeveloped: () => {
            markSeen(id)
            setNew(false)
            onShown?.()
        },
    }
}

/** A picture, filling its frame. A new one comes up like a print in a tray, once. */
export function Photo({ creation, isOver, isSharp, onShown, turn = 0 }: PhotoProps) {
    const { id, image, kind, prompt } = creation
    const thumb = useThumb(creation)
    const { isNew, onCopy, onDeveloped, onFile, shown } = useShown(id, onShown)
    const hasFile = isSharp && kind === 'image'
    // The place it was waited for in stays behind it for as long as it can be seen through.
    const isWaitedFor = !isOver && (isNew || shown === 'nothing')

    return (
        <div className={cn('absolute inset-0', isWaitedFor && 'unmade')}>
            <div
                className={cn(
                    'absolute inset-0',
                    // One that is see-through itself stands on white, and not on the version under it.
                    // That ends just inside its edges, or half a pixel of it shows around a dark one.
                    isSharp && shown !== 'nothing' && 'bg-white bg-clip-content p-px',
                    isNew && (shown === 'nothing' ? 'opacity-0' : 'animate-develop'),
                )}
                onAnimationEnd={onDeveloped}
                style={{ animationDelay: `${turn * AFTER_EACH_OTHER}ms` }}
            >
                {thumb === undefined ? null : (
                    <File
                        alt={hasFile ? '' : prompt}
                        // It stays around, so the next place of this picture has it in the first frame.
                        className={cn(shown === 'file' && 'invisible')}
                        decoding={isSharp ? 'sync' : 'async'}
                        id={id}
                        onReady={onCopy}
                        src={thumb}
                    />
                )}
                {hasFile ? (
                    <File
                        alt={prompt}
                        decoding="async"
                        id={id}
                        onReady={onFile}
                        src={urlOf(image)}
                    />
                ) : null}
            </div>
        </div>
    )
}
