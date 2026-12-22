import { Download, ExternalLink, Trash2, X, type LucideIcon } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion, type Transition } from 'motion/react'
import { useCallback } from 'react'

import { Button } from '../../components/ui/button'
import { Tooltip } from '../../components/ui/tooltip'
import { downloadImages } from './download'
import { FolderMenu } from './folder-menu'
import type { Creation } from './records'
import type { TileActions } from './tile-controls'
import { revealLabel, useReveal } from './use-reveal'

/** The composer dock's spring, so the two docks move like one material. */
const DOCK_SPRING: Transition = { type: 'spring', stiffness: 420, damping: 40, mass: 0.8 }

/** For anyone who asked for less motion: there, then not. */
const INSTANT: Transition = { duration: 0 }

const OFFSTAGE = { y: 20, opacity: 0, scale: 0.95 }
const ON_STAGE = { y: 0, opacity: 1, scale: 1 }

export interface SelectionDockProps {
    /** What is selected, in wall order; the dock leaves the stage when it is empty. */
    readonly selected: readonly Creation[]
    /** Whether these were deleted, which leaves two things to do with them. */
    readonly inTrash: boolean
    readonly actions: TileActions
    readonly onClear: () => void
}

function DockButton({
    icon: Icon,
    label,
    onClick,
}: {
    readonly icon: LucideIcon
    readonly label: string
    readonly onClick: () => void
}) {
    return (
        <Tooltip label={label}>
            <Button aria-label={label} onClick={onClick} size="icon-sm" variant="ghost">
                <Icon aria-hidden />
            </Button>
        </Tooltip>
    )
}

/** Only for one creation: a folder window per picture is never what someone wants. */
function RevealButton({ id }: { readonly id: string }) {
    const reveal = useReveal()

    const show = useCallback(() => {
        reveal?.(id)
    }, [id, reveal])

    return reveal === undefined ? null : (
        <DockButton icon={ExternalLink} label={revealLabel()} onClick={show} />
    )
}

function KeptVerbs({ actions, onClear, selected }: SelectionDockProps) {
    // Packing an archive takes a moment; the dock does not wait on it.
    const download = useCallback(() => {
        void downloadImages(selected)
    }, [selected])

    const remove = useCallback(() => {
        actions.remove(selected.map(({ id }) => id))
    }, [actions, selected])

    const [first] = selected

    return (
        <>
            <DockButton icon={Download} label="Download" onClick={download} />
            <FolderMenu onFiled={onClear} selected={selected} />
            {selected.length === 1 && first !== undefined ? <RevealButton id={first.id} /> : null}
            <DockButton icon={Trash2} label="Delete" onClick={remove} />
        </>
    )
}

function TrashVerbs({ actions, selected }: SelectionDockProps) {
    const putBack = useCallback(() => {
        actions.putBack(selected.map(({ id }) => id))
    }, [actions, selected])

    const deleteForGood = useCallback(() => {
        actions.deleteForGood(selected.map(({ id }) => id))
    }, [actions, selected])

    return (
        <>
            <Button onClick={putBack} size="sm" variant="ghost">
                Put back
            </Button>
            {/* Red only under the pointer: dangerous on approach, quiet at rest. */}
            <Button
                className="hover:text-rose-600"
                onClick={deleteForGood}
                size="sm"
                variant="ghost"
            >
                Delete for good
            </Button>
        </>
    )
}

/**
 * The floating bar that appears once anything is selected: the count, and what
 * can be done with it. Fixed to the bottom of the window rather than the page,
 * so it stays in reach however far the wall has scrolled.
 *
 * z-40 floats it over the page but under the dialog layer at z-50. The exiting
 * dock keeps its last-rendered content, which is how the count never flashes to
 * zero on the way out.
 */
export function SelectionDock(props: SelectionDockProps) {
    const reducedMotion = useReducedMotion() === true
    const Verbs = props.inTrash ? TrashVerbs : KeptVerbs

    return (
        <AnimatePresence>
            {props.selected.length > 0 ? (
                <motion.div
                    animate={ON_STAGE}
                    className="overlay-surface glass-raised fixed bottom-6 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full py-1.5 ps-4 pe-1.5"
                    exit={OFFSTAGE}
                    initial={reducedMotion ? false : OFFSTAGE}
                    key="selection-dock"
                    transition={reducedMotion ? INSTANT : DOCK_SPRING}
                >
                    <span
                        aria-live="polite"
                        className="me-2 text-[13px] font-medium whitespace-nowrap tabular-nums"
                    >
                        {props.selected.length} selected
                    </span>
                    <Verbs {...props} />
                    <span aria-hidden className="mx-1 h-4 w-px bg-ink/15" />
                    <DockButton icon={X} label="Clear selection" onClick={props.onClear} />
                </motion.div>
            ) : null}
        </AnimatePresence>
    )
}
