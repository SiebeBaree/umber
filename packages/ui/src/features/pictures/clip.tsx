import { Expand, Pause, Play, Shrink, Volume2, VolumeX } from 'lucide-react'
import {
    useEffect,
    useEffectEvent,
    useRef,
    useState,
    type ComponentProps,
    type RefObject,
} from 'react'

import { IconButton } from '../../components/ui/button'
import { cn } from '../../lib/cn'
import { urlOf } from '../../lib/url-of'
import type { Creation } from '../gallery/records'
import { noteShape } from './shape'
import { useThumb } from './thumbs'

type Player = RefObject<HTMLVideoElement | null>

/** `73` is `1:13`. */
function clock(seconds: number): string {
    const whole = Math.floor(seconds)

    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

/** It stays paused when it is not allowed to play. */
function play(clip: HTMLVideoElement | null) {
    clip?.play().catch(() => null)
}

function playOrPause(clip: HTMLVideoElement | null) {
    if (clip?.paused === false) {
        clip.pause()
    } else {
        play(clip)
    }
}

/** Goes to a part of it, from 0 to 1, once it is known how long it is. */
function seekTo(clip: HTMLVideoElement | null, at: number) {
    if (clip !== null && Number.isFinite(clip.duration)) {
        clip.currentTime = at * clip.duration
    }
}

/** Where the clip is, and the line to take it somewhere else. */
function Timeline({ player }: { readonly player: Player }) {
    const line = useRef<HTMLInputElement>(null)
    const time = useRef<HTMLSpanElement>(null)

    // Written straight to the page: drawing it again four times a second would be a waste.
    const follow = useEffectEvent(() => {
        const { currentTime = 0, duration = 0 } = player.current ?? {}
        const at = duration > 0 ? currentTime / duration : 0

        if (line.current !== null && time.current !== null) {
            line.current.value = `${at}`
            line.current.style.setProperty('--at', `${at}`)
            line.current.ariaValueText = clock(currentTime)
            time.current.textContent = clock(currentTime)
        }
    })

    useEffect(() => {
        const listening = new AbortController()

        for (const event of ['timeupdate', 'seeking']) {
            player.current?.addEventListener(event, () => follow(), { signal: listening.signal })
        }

        return () => listening.abort()
    }, [player])

    return (
        <>
            <span className="w-9 font-semibold tabular-nums" ref={time}>
                0:00
            </span>
            <input
                aria-label="Seek"
                className="drag-line h-8 min-w-0 flex-1"
                defaultValue={0}
                max={1}
                min={0}
                onInput={({ currentTarget }) => seekTo(player.current, currentTarget.valueAsNumber)}
                ref={line}
                step="any"
                type="range"
            />
        </>
    )
}

function Control(props: ComponentProps<typeof IconButton>) {
    return (
        <IconButton
            className="size-8 text-white outline-white hover:bg-white/20 hover:text-white"
            iconSize={17}
            {...props}
        />
    )
}

interface ControlsProps {
    readonly player: Player
    readonly isFull: boolean
    readonly isPlaying: boolean
    readonly isMuted: boolean
    readonly onMute: () => void
    readonly onFill: () => void
}

/** Over the bottom of the clip. While it plays they only show under the pointer. */
function Controls({ isFull, isMuted, isPlaying, onFill, onMute, player }: ControlsProps) {
    return (
        <div
            className={cn(
                'absolute inset-x-0 bottom-0 flex items-center gap-1 bg-linear-to-t from-ink/60 to-transparent px-2 pt-8 pb-2 text-white transition-opacity duration-200',
                isPlaying && 'opacity-0 group-hover/clip:opacity-100 has-focus-visible:opacity-100',
            )}
        >
            <Control
                icon={isPlaying ? Pause : Play}
                label={isPlaying ? 'Pause' : 'Play'}
                onClick={() => playOrPause(player.current)}
            />
            <Timeline player={player} />
            <Control
                icon={isMuted ? VolumeX : Volume2}
                label={isMuted ? 'Sound on' : 'Sound off'}
                onClick={onMute}
            />
            <Control
                icon={isFull ? Shrink : Expand}
                label={isFull ? 'Back to the page' : 'Fill the window'}
                onClick={onFill}
            />
        </div>
    )
}

interface ClipProps {
    readonly creation: Creation
    readonly isFull: boolean
    readonly onFill: () => void
    /** There is something to see. */
    readonly onShown: () => void
}

/** A clip that is open. It starts by itself and plays once. A click stops it and starts it again. */
export function Clip({ creation, isFull, onFill, onShown }: ClipProps) {
    const { id, image, prompt } = creation
    const player = useRef<HTMLVideoElement>(null)
    const thumb = useThumb(creation)
    const [isPlaying, setPlaying] = useState(false)
    const [isMuted, setMuted] = useState(false)

    useEffect(() => {
        const { current } = player
        play(current)

        return () => current?.pause()
    }, [])

    return (
        <div className="group/clip absolute inset-0">
            <video
                aria-label={prompt}
                className="absolute inset-0 size-full object-cover"
                muted={isMuted}
                onClick={({ currentTarget }) => playOrPause(currentTarget)}
                onLoadedData={({ currentTarget }) => {
                    noteShape(id, currentTarget.videoWidth, currentTarget.videoHeight)
                    onShown()
                }}
                onPause={() => setPlaying(false)}
                onPlay={() => setPlaying(true)}
                playsInline
                poster={thumb}
                ref={player}
                src={urlOf(image)}
            />
            <Controls
                isFull={isFull}
                isMuted={isMuted}
                isPlaying={isPlaying}
                onFill={onFill}
                onMute={() => setMuted(!isMuted)}
                player={player}
            />
        </div>
    )
}
