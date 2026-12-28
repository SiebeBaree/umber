import { useEffect, type ReactNode, type RefObject } from 'react'

import type { PanelStand } from '../../components/ui/popover'
import { cn } from '../../lib/cn'
import { isFocusFree } from '../../lib/focus'
import { useShortcut, type Shortcut } from '../../lib/use-shortcut'
import { intakeSlot } from '../create/asset-fit'
import type { Composer } from '../create/use-composer'
import { useFileIntake } from '../create/use-file-intake'
import type { Sendable } from '../create/use-send'
import { useKeyAsk } from '../keys/key-ask-context'
import { AddPicture } from './add-picture'
import { Attached } from './attached'
import { KeyAsk } from './key-ask'
import { PromptField } from './prompt-field'
import { Recipe } from './recipe'
import { SendButton, StopButton } from './send-button'
import { useModelChoice, type ModelChoice } from './use-model-choice'
import { useTall } from './use-tall'

const SEND: Shortcut = { key: 'Enter', meta: true, whileTyping: true }
const SWITCH_MODE: Shortcut = { key: 'm', meta: true, shift: true, whileTyping: true }

type Field = RefObject<HTMLTextAreaElement | null>

/** Where the panels of the bar stand. Whoever closes one goes on with the words, so Enter sends. */
function panelOf(isBig: boolean, field: Field): PanelStand {
    return {
        // As far as the button is from the edge of the bar.
        alignOffset: isBig ? -12 : -8,
        // There is always room on that side, and in a low window it scrolls.
        avoidCollisions: false,
        side: isBig ? 'bottom' : 'top',
        sideOffset: isBig ? 19 : 16,
        onCloseAutoFocus: (event) => {
            event.preventDefault()

            // Unless something else was clicked, which has the focus now.
            if (isFocusFree()) {
                field.current?.focus()
            }
        },
    }
}

interface ComposerBarProps {
    readonly composer: Composer
    /** Where the words are typed. */
    readonly field: Field
    readonly sending: Sendable
    /** The one on New, with more space around everything. */
    readonly isBig: boolean
    /** Out of sight, where no key or file may reach it. */
    readonly isAway: boolean
    readonly placeholder: string
    /** What stands ahead of the pictures that go along. */
    readonly before?: ReactNode
}

interface ButtonsProps extends Omit<ComposerBarProps, 'placeholder'> {
    readonly choice: ModelChoice
    /** In one line with the words, or under them. */
    readonly isTall: boolean
}

/** The pictures that go along. As many as fit, the rest scrolls. */
function Pictures({ composer, field }: Pick<ComposerBarProps, 'composer' | 'field'>) {
    const { pictures } = composer.draft
    const references = pictures.filter(({ slot }) => slot === 'reference')

    return pictures.length === 0 ? null : (
        <div className="-m-2 flex scroll-row gap-2 p-2">
            {pictures.map((asset) => (
                <Attached
                    asset={asset}
                    key={asset.id}
                    number={references.indexOf(asset) + 1}
                    onRemove={() => {
                        composer.assets.remove(asset.id)
                        field.current?.focus()
                    }}
                />
            ))}
        </div>
    )
}

/** What stands around the words, at both ends of the bar. */
function Buttons(props: ButtonsProps) {
    const { before, choice, composer, field, isAway, isBig, isTall, sending } = props
    const panel = panelOf(isBig, field)
    const place = cn(
        'flex',
        isTall ? 'row-start-2 px-2 pb-2' : 'row-start-1 p-2',
        isBig && 'px-3 pb-2.75',
    )

    return (
        <>
            <div className={cn('col-start-1 min-w-0 translate-x-(--dx) gap-2', place)}>
                {before}
                <AddPicture assets={composer.assets} panel={panel} />
                <Pictures composer={composer} field={field} />
            </div>
            <div className={cn('col-start-3 -translate-x-(--dx) gap-1.5', place)}>
                <Recipe choice={choice} composer={composer} isAway={isAway} panel={panel} />
                {sending.stop === undefined ? (
                    <SendButton composer={composer} isBig={isBig} sending={sending} />
                ) : (
                    <StopButton onStop={sending.stop} />
                )}
            </div>
        </>
    )
}

/** The keys that work wherever someone is, for as long as the bar is there. */
function useBarKeys({ draft }: Composer, { send }: Sendable, isOn: boolean) {
    const other = draft.mode === 'image' ? 'video' : 'image'

    useShortcut(SEND, send, isOn)
    useShortcut(SWITCH_MODE, () => draft.change({ mode: other }), isOn)
}

/** Words, pictures, a recipe and a price: everything it takes to make something. */
export function ComposerBar({ placeholder, ...buttons }: ComposerBarProps) {
    const { composer, field, isAway, isBig, sending } = buttons
    const { asked } = useKeyAsk()
    const { assets, draft } = composer
    const words = useTall(field, draft)
    const isTall = isBig || asked !== null || words.isTall
    // Here and not on the button, because the question about a key takes that away.
    const choice = useModelChoice(composer)

    const canTake = !isAway && asked === null && intakeSlot(assets.room) !== null
    const isOver = useFileIntake((files) => assets.add(files), canTake)

    // After the question about a key the words are next again.
    useEffect(() => (asked === null ? undefined : () => field.current?.focus()), [asked, field])

    useBarKeys(composer, sending, !isAway)

    return (
        <div
            className="grid min-h-13.5 grid-cols-[minmax(0,auto)_1fr_auto] items-end"
            data-over={isOver || undefined}
            // The words stand above the buttons of the big one.
            data-tips-below={isBig || undefined}
        >
            <PromptField
                className={cn(
                    isTall
                        ? 'col-span-full px-4 pt-3.75 pb-3'
                        : 'col-start-2 row-start-1 self-center py-4 pr-2',
                    isBig && 'px-5.5 pt-4.5',
                )}
                composer={composer}
                field={field}
                isFolded={words.isFolded}
                onFold={words.fold}
                onSend={sending.send}
                onUnfold={words.unfold}
                placeholder={placeholder}
            />
            {asked === null ? (
                <Buttons {...buttons} choice={choice} isTall={isTall} />
            ) : (
                <KeyAsk {...asked} />
            )}
        </div>
    )
}
