import { Download, Pencil, RotateCw, Shuffle, Undo2, X, type LucideIcon } from 'lucide-react'
import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ChangeEvent,
    type CSSProperties,
} from 'react'

import { Button } from '../../components/ui/button'
import { Tooltip } from '../../components/ui/tooltip'
import { cn } from '../../lib/cn'
import { mediaExtension } from '../../lib/media'
import { ratioToCss } from '../create/catalog'
import { GenerationDetailDialog } from '../gallery/generation-detail-dialog'
import { RenderingTile } from '../generate/rendering-tile'
import { showsPrompt, shownRatio, type Shot, type ShotPhoto } from './template-set'

/**
 * One planned picture, in the spot where it will land: its prompt to read and
 * edit, then the render in progress, then the picture. Its name sits under it
 * in every state and its actions join on hover, so nothing ever covers the
 * picture and the grid keeps one rhythm while cards turn into pictures.
 */

type OnShot = (id: string) => void

/** What a template lets you do with a shot. Whatever it leaves out has no button. */
export interface ShotActions {
    readonly editScene: (id: string, scene: string) => void
    readonly startEditing: OnShot
    readonly cancelEditing: OnShot
    readonly redo?: OnShot | undefined
    /** Puts another scene in a planned shot's place. */
    readonly swap?: OnShot
    /** Drops a planned shot. */
    readonly remove?: OnShot
}

interface ShotActionProps {
    readonly label: string
    readonly icon: LucideIcon
    readonly onAct: OnShot | undefined
    readonly shotId: string
}

function ShotAction({ icon: Icon, label, onAct, shotId }: ShotActionProps) {
    const act = useCallback(() => {
        onAct?.(shotId)
    }, [onAct, shotId])

    if (onAct === undefined) {
        return null
    }

    return (
        <Tooltip label={label}>
            <Button aria-label={label} onClick={act} size="icon-sm" variant="ghost">
                <Icon aria-hidden />
            </Button>
        </Tooltip>
    )
}

function DownloadAction({ photo: { image } }: { readonly photo: ShotPhoto }) {
    return (
        <Tooltip label="Download">
            <Button aria-label="Download" asChild size="icon-sm" variant="ghost">
                <a
                    download={`umber-${image.id.slice(0, 8)}.${mediaExtension(image.mediaType, 'image')}`}
                    href={image.url}
                >
                    <Download aria-hidden />
                </a>
            </Button>
        </Tooltip>
    )
}

/** What a shot offers in its current state. Nothing while it renders. */
function ActionRow({ actions, shot }: { readonly shot: Shot; readonly actions: ShotActions }) {
    const { id, photo } = shot

    if (shot.status !== 'idle') {
        return null
    }

    if (photo === null) {
        return (
            <>
                <ShotAction
                    icon={Shuffle}
                    label="Different scene"
                    onAct={actions.swap}
                    shotId={id}
                />
                <ShotAction icon={X} label="Remove" onAct={actions.remove} shotId={id} />
            </>
        )
    }

    if (shot.editing) {
        return (
            <ShotAction
                icon={Undo2}
                label="Back to the photo"
                onAct={actions.cancelEditing}
                shotId={id}
            />
        )
    }

    return (
        <>
            <ShotAction icon={RotateCw} label="Make again" onAct={actions.redo} shotId={id} />
            <ShotAction
                icon={Pencil}
                label="Edit prompt"
                onAct={actions.startEditing}
                shotId={id}
            />
            <DownloadAction photo={photo} />
        </>
    )
}

function PromptCard({
    onEdit,
    shot,
    style,
}: {
    readonly shot: Shot
    readonly style: CSSProperties
    readonly onEdit: ShotActions['editScene']
}) {
    const field = useRef<HTMLTextAreaElement>(null)

    // The pencil that opened this is gone from the page, and the focus with it.
    useEffect(() => {
        if (shot.editing && document.activeElement === document.body) {
            field.current?.focus()
        }
    }, [shot.editing])

    const edit = useCallback(
        (event: ChangeEvent<HTMLTextAreaElement>) => {
            onEdit(shot.id, event.target.value)
        },
        [onEdit, shot.id],
    )

    return (
        <div
            className="glass flex rounded-2xl p-3.5 transition-shadow duration-200 ease-out focus-within:ring-2 focus-within:ring-accent"
            style={style}
        >
            <textarea
                aria-label={`Prompt for ${shot.card.title}`}
                className="size-full resize-none bg-transparent text-[13px] leading-relaxed text-ink outline-none"
                onChange={edit}
                ref={field}
                spellCheck={false}
                value={shot.scene}
            />
        </div>
    )
}

export interface ShotTileProps {
    readonly shot: Shot
    readonly actions: ShotActions
    /** Whose mark breathes on the tile while it renders. */
    readonly maker: string
    /** Set where a click chooses the picture instead of opening it. */
    readonly onPick?: OnShot | undefined
    /** Another picture was chosen over this one. */
    readonly dimmed?: boolean
}

/** The landed picture. A click opens the same detail view as everywhere else, or picks it. */
function PhotoButton({
    onPick,
    photo,
    shot,
    style,
}: Pick<ShotTileProps, 'onPick' | 'shot'> & {
    readonly photo: ShotPhoto
    readonly style: CSSProperties
}) {
    const [open, setOpen] = useState(false)

    const press = useCallback(() => {
        if (onPick === undefined) {
            setOpen(true)
        } else {
            onPick(shot.id)
        }
    }, [onPick, shot.id])

    const close = useCallback(() => {
        setOpen(false)
    }, [])

    return (
        <>
            <button
                aria-label={onPick === undefined ? shot.card.title : `Use ${shot.card.title}`}
                className="block w-full cursor-pointer rounded-2xl outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                onClick={press}
                type="button"
            >
                <img
                    alt=""
                    className="block w-full rounded-2xl object-cover shadow-[0_16px_40px_-18px_var(--umber-glass-shadow)] inset-ring inset-ring-ink/10"
                    draggable={false}
                    src={photo.image.url}
                    style={style}
                />
            </button>
            {open ? <GenerationDetailDialog image={photo.image} onClose={close} /> : null}
        </>
    )
}

function ShotBody({ actions, maker, onPick, shot }: Omit<ShotTileProps, 'dimmed'>) {
    const ratio = shownRatio(shot.card)
    const style = useMemo(() => ({ aspectRatio: ratioToCss(ratio) }), [ratio])

    if (shot.status === 'rendering') {
        return <RenderingTile providerId={maker} ratio={ratio} />
    }

    if (shot.status === 'queued') {
        return (
            <div
                className="glass flex items-center justify-center rounded-2xl text-[13px] font-medium text-muted"
                style={style}
            >
                Waiting
            </div>
        )
    }

    if (shot.photo === null || showsPrompt(shot)) {
        return <PromptCard onEdit={actions.editScene} shot={shot} style={style} />
    }

    return <PhotoButton onPick={onPick} photo={shot.photo} shot={shot} style={style} />
}

export function ShotTile({ dimmed = false, ...props }: ShotTileProps) {
    const { actions, shot } = props

    return (
        <div
            className={cn(
                'group flex min-w-0 flex-col gap-1.5 transition-opacity duration-200 ease-out',
                dimmed && 'opacity-45 hover:opacity-100 has-[:focus-visible]:opacity-100',
            )}
        >
            <ShotBody {...props} />
            <div className="relative flex h-8 items-center ps-1">
                <span className="truncate text-[13px] font-medium group-hover:pe-24 group-has-[:focus-visible]:pe-24">
                    {shot.card.title}
                </span>
                <span className="absolute end-0 flex items-center opacity-0 transition-opacity duration-150 ease-out group-hover:opacity-100 group-has-[:focus-visible]:opacity-100">
                    <ActionRow actions={actions} shot={shot} />
                </span>
            </div>
        </div>
    )
}
