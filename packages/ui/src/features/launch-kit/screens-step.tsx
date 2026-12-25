import { ImagePlus, X } from 'lucide-react'
import { useCallback, type ChangeEvent, type FormEvent } from 'react'

import { Button } from '../../components/ui/button'
import { TextInput } from '../../components/ui/text-input'
import { made, MAX_BOARDS, removed, renamed, type Board } from './kit'
import { useLaunchKit } from './kit-context'

/** Where a kit starts: the screenshots, the name of the app, and Make. */

interface ScreenshotProps {
    readonly board: Board
    readonly onRemove: (id: string) => void
}

function Screenshot({ board, onRemove }: ScreenshotProps) {
    const remove = useCallback(() => {
        onRemove(board.id)
    }, [board.id, onRemove])

    return (
        <li className="group relative">
            <img
                alt={board.name}
                className="block h-28 max-w-48 rounded-xl object-cover shadow-[0_2px_8px_-4px_var(--umber-glass-shadow)]"
                src={board.url}
            />
            <Button
                aria-label={`Remove ${board.name}`}
                className="absolute -top-1.5 -right-1.5 size-5 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [&_svg]:size-3"
                onClick={remove}
                size="icon-sm"
                variant="overlay"
            >
                <X aria-hidden />
            </Button>
        </li>
    )
}

function ScreenshotList() {
    const { change, kit } = useLaunchKit()

    const remove = useCallback(
        (id: string) => {
            change((current) => removed(current, id))
        },
        [change],
    )

    return (
        <ul aria-label="Screenshots" className="flex flex-wrap items-center gap-2.5 px-1 pt-1 pb-3">
            {kit.boards.map((board) => (
                <Screenshot board={board} key={board.id} onRemove={remove} />
            ))}
        </ul>
    )
}

function KitForm({ onPick }: { readonly onPick: () => void }) {
    const { change, kit } = useLaunchKit()

    const rename = useCallback(
        (event: ChangeEvent<HTMLInputElement>) => {
            const { value } = event.target

            change((current) => renamed(current, value))
        },
        [change],
    )
    const make = useCallback(
        (event: FormEvent) => {
            event.preventDefault()
            change(made)
        },
        [change],
    )

    return (
        <form className="glass w-full rounded-[1.75rem] p-3" onSubmit={make}>
            {kit.boards.length === 0 ? null : <ScreenshotList />}

            <div className="flex items-center gap-2">
                <Button
                    disabled={kit.boards.length === MAX_BOARDS}
                    onClick={onPick}
                    variant="glass"
                >
                    <ImagePlus aria-hidden />
                    Screenshots
                </Button>
                <TextInput
                    aria-label="App name"
                    className="h-9 min-w-0 flex-1 rounded-full"
                    maxLength={40}
                    onChange={rename}
                    placeholder="App name"
                    value={kit.name}
                />
                <Button disabled={kit.boards.length === 0} type="submit">
                    Make
                </Button>
            </div>
        </form>
    )
}

export function ScreensStep({ onPick }: { readonly onPick: () => void }) {
    return (
        <div className="mx-auto flex w-full max-w-[44rem] flex-1 flex-col px-6">
            <div className="flex flex-1 flex-col justify-end pb-8">
                <h1 className="text-center text-4xl font-semibold tracking-tight">
                    Show off your app
                </h1>
            </div>
            <KitForm onPick={onPick} />
            {/* Puts the bar where the other templates have theirs. */}
            <div aria-hidden className="flex-1 pb-33" />
        </div>
    )
}
