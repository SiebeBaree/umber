import { Ellipsis } from 'lucide-react'
import { useCallback, useMemo } from 'react'

import { Button } from '../../components/ui/button'
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
    DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu'
import { Tooltip } from '../../components/ui/tooltip'
import { REMOVE_BACKGROUND, UPSCALE } from '../create/catalog'
import { useFolderItems } from '../gallery/folder-menu'
import { revealLabel, useReveal } from '../gallery/use-reveal'
import type { Place } from './use-place'
import { useTool, type Tool } from './use-tool'

export interface MoreMenuProps {
    readonly place: Place
    readonly onReuse: () => void
}

function ToolItem({ label, tool }: { readonly label: string; readonly tool: Tool }) {
    return (
        <DropdownMenuItem className="justify-between gap-8" onSelect={tool.run}>
            {label}
            <span className="text-[13px] text-muted tabular-nums">{tool.price}</span>
        </DropdownMenuItem>
    )
}

/** Shows the file on disk. Nothing where the app keeps no folder. */
function RevealItem({ id }: { readonly id: string }) {
    const reveal = useReveal()
    const show = useCallback(() => reveal?.(id), [id, reveal])

    return reveal === undefined ? null : (
        <DropdownMenuItem onSelect={show}>{revealLabel()}</DropdownMenuItem>
    )
}

/** Everything about a creation that is not asked for often enough to stand on screen. */
export function MoreMenu({ onReuse, place }: MoreMenuProps) {
    const { current, remove } = place
    const upscale = useTool(UPSCALE, place)
    const removeBackground = useTool(REMOVE_BACKGROUND, place)
    const selected = useMemo(() => [current], [current])
    const folder = useFolderItems({ selected })

    return (
        <>
            <DropdownMenu>
                <Tooltip label="More">
                    <DropdownMenuTrigger asChild>
                        <Button aria-label="More" size="icon" variant="ghost">
                            <Ellipsis aria-hidden />
                        </Button>
                    </DropdownMenuTrigger>
                </Tooltip>
                <DropdownMenuContent align="end">
                    {current.kind === 'image' ? (
                        <>
                            <ToolItem label="Upscale" tool={upscale} />
                            <ToolItem label="Remove background" tool={removeBackground} />
                        </>
                    ) : null}
                    <DropdownMenuItem onSelect={onReuse}>Reuse</DropdownMenuItem>
                    <DropdownMenuSub>
                        <DropdownMenuSubTrigger>Folder</DropdownMenuSubTrigger>
                        <DropdownMenuSubContent className="max-w-72">
                            {folder.items}
                        </DropdownMenuSubContent>
                    </DropdownMenuSub>
                    <RevealItem id={current.id} />
                    <DropdownMenuItem onSelect={remove}>Delete</DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
            {folder.dialog}
            {upscale.dialog}
            {removeBackground.dialog}
        </>
    )
}
