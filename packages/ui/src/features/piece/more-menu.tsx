import { Copy, Ellipsis } from 'lucide-react'
import { useState } from 'react'

import { IconButton } from '../../components/ui/button'
import { Popover, PopoverContent, PopoverRow, PopoverTrigger } from '../../components/ui/popover'
import { useCreate } from '../create/create-context'
import { costLabel } from '../gallery/cost-label'
import { FolderList } from '../gallery/folder-list'
import type { Creation } from '../gallery/records'
import { BRIEF_MS, useNotifications } from '../notifications/notifications-context'
import { priceOfTool, TOOLS, useTool, type Tool } from './tools'

/** "13 Aug 2026, 15:30". */
function madeAt(createdAt: number): string {
    return new Date(createdAt).toLocaleString(undefined, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    })
}

/** "8 s", or "2 min 13 s" past the minute. */
function timeTaken(generationMs: number): string {
    const seconds = Math.max(1, Math.round(generationMs / 1000))

    return seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`
}

/** What is known about how it was made. An older one knows less, and leaves that out. */
function factsOf(creation: Creation): readonly string[] {
    const { createdAt, durationSeconds, generationMs, modelName, ratio, resolution } = creation
    const run = [
        modelName,
        costLabel(creation),
        generationMs === undefined ? null : `made in ${timeTaken(generationMs)}`,
    ]
    const file = [
        ratio,
        resolution,
        durationSeconds === undefined ? null : `${durationSeconds} s`,
        madeAt(createdAt),
    ]

    return [run, file].map((facts) => facts.filter(Boolean).join(', '))
}

function About({ creation }: { readonly creation: Creation }) {
    const { notify } = useNotifications()
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(creation.prompt)
            notify({ title: 'Copied the words', lifetime: BRIEF_MS })
        } catch {
            notify({ title: 'Umber could not copy the words', body: 'Try again.' })
        }
    }

    return (
        <div className="flex flex-col gap-0.5 px-3 pt-1.5 pb-2.5">
            <div className="flex items-start gap-1 pb-1">
                <p className="max-h-44 min-w-0 flex-1 scroll-column wrap-anywhere whitespace-pre-wrap select-text">
                    {creation.prompt}
                </p>
                <IconButton
                    className="-mt-1.5 -mr-2 size-8"
                    icon={Copy}
                    iconSize={16}
                    label="Copy the words"
                    onClick={() => void copy()}
                />
            </div>
            {factsOf(creation).map((line) => (
                <span className="text-soft tabular-nums" key={line}>
                    {line}
                </span>
            ))}
        </div>
    )
}

interface ToolsProps {
    readonly creation: Creation
    readonly onRun: (tool: Tool) => void
}

/** What can be done to a picture without words, with what it costs. */
function Tools({ creation, onRun }: ToolsProps) {
    return TOOLS.map((tool) => (
        <PopoverRow aside={priceOfTool(tool, creation)} key={tool.name} onClick={() => onRun(tool)}>
            {tool.name}
        </PopoverRow>
    ))
}

/** The row that was pressed to get to the folders is gone, so the keys go on from the first of them. */
function focusFirst(folders: HTMLElement | null) {
    folders?.querySelector<HTMLElement>('button, input')?.focus()
}

interface MoreMenuProps {
    readonly creation: Creation
    readonly onDelete: () => void
}

/** What there is to know about a picture, and what is not done often enough to have a button. */
export function MoreMenu({ creation, onDelete }: MoreMenuProps) {
    const { reuse } = useCreate()
    const runTool = useTool(creation)
    const [isOpen, setOpen] = useState(false)
    const [isFiling, setFiling] = useState(false)

    const change = (open: boolean) => {
        setOpen(open)
        setFiling(false)
    }
    const andClose = (act: () => void) => () => {
        change(false)
        act()
    }

    return (
        <Popover onOpenChange={change} open={isOpen}>
            <PopoverTrigger asChild>
                <IconButton icon={Ellipsis} label="More" />
            </PopoverTrigger>
            <PopoverContent align="end" className="w-75">
                {isFiling ? (
                    <div ref={focusFirst}>
                        <FolderList creations={[creation]} onFiled={() => change(false)} />
                    </div>
                ) : (
                    <>
                        <About creation={creation} />
                        {creation.kind === 'image' ? (
                            <Tools
                                creation={creation}
                                onRun={(tool) => andClose(() => runTool(tool))()}
                            />
                        ) : null}
                        <PopoverRow aside={creation.folder} onClick={() => setFiling(true)}>
                            Put in a folder
                        </PopoverRow>
                        {/* The words of a change mean nothing without the picture they were about. */}
                        {creation.parentId === undefined ? (
                            <PopoverRow onClick={andClose(() => reuse(creation))}>
                                Use these words again
                            </PopoverRow>
                        ) : null}
                        <PopoverRow onClick={andClose(onDelete)}>Delete</PopoverRow>
                    </>
                )}
            </PopoverContent>
        </Popover>
    )
}
