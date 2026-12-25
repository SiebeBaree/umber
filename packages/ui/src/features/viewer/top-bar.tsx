import { useRouteContext } from '@tanstack/react-router'
import { ArrowLeft, Download, Heart } from 'lucide-react'

import { Button } from '../../components/ui/button'
import { Tooltip } from '../../components/ui/tooltip'
import { cn } from '../../lib/cn'
import { mediaExtension } from '../../lib/media'
import type { Creation } from '../gallery/records'
import { Details } from './details'
import { MoreMenu } from './more-menu'
import type { Viewing } from './use-viewing'

function DownloadButton({
    creation: { id, kind, mediaType, url },
}: {
    readonly creation: Creation
}) {
    return (
        <Tooltip label="Download">
            <Button aria-label="Download" asChild size="icon" variant="ghost">
                <a
                    download={`umber-${id.slice(0, 8)}.${mediaExtension(mediaType, kind)}`}
                    href={url}
                >
                    <Download aria-hidden />
                </a>
            </Button>
        </Tooltip>
    )
}

/**
 * The way back and what can be done with the picture. It covers the app's own
 * header, so it moves the window too and stays clear of the traffic lights.
 */
export function TopBar({
    onBack,
    viewing,
}: {
    readonly onBack: () => void
    readonly viewing: Viewing
}) {
    const { overlaidWindowControls } = useRouteContext({ from: '__root__' })
    const { actions, current } = viewing
    const favorite = current.favorite === true

    return (
        <header className="drag-region flex h-[4.75rem] shrink-0 items-center justify-between px-6">
            <Tooltip label="Back">
                <Button
                    aria-label="Back"
                    // Lines the arrow itself up with the wordmark it replaces.
                    className={cn('no-drag', overlaidWindowControls ? 'ms-16' : '-ms-2')}
                    onClick={onBack}
                    size="icon"
                    variant="ghost"
                >
                    <ArrowLeft aria-hidden />
                </Button>
            </Tooltip>

            <div className="no-drag -me-2 flex gap-1">
                <Tooltip label="Favourite">
                    <Button
                        aria-label="Favourite"
                        aria-pressed={favorite}
                        onClick={actions.favorite}
                        size="icon"
                        variant="ghost"
                    >
                        <Heart aria-hidden className={cn(favorite && 'fill-current')} />
                    </Button>
                </Tooltip>
                <DownloadButton creation={current} />
                <Details
                    creation={current}
                    onOpenChange={viewing.setDetailsOpen}
                    open={viewing.detailsOpen}
                />
                <MoreMenu onReuse={actions.reuse} place={viewing} />
            </div>
        </header>
    )
}
