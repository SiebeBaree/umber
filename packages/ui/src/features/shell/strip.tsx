import { Settings } from 'lucide-react'
import type { ReactNode, RefObject } from 'react'

import { IconButton } from '../../components/ui/button'
import { cn } from '../../lib/cn'
import { onPress } from '../../lib/on-press'
import { onSingleClick } from '../../lib/single-click'
import { useHost } from '../host/host-context'
import { useGo, useWhere } from '../navigation/where'

function Place({
    children,
    here,
    keys,
    name,
    onGo,
    ref,
}: {
    readonly name: string
    readonly keys: string
    readonly children?: ReactNode
    readonly here: boolean
    readonly onGo: () => void
    readonly ref?: RefObject<HTMLButtonElement | null>
}) {
    return (
        <button
            aria-current={here ? 'page' : undefined}
            className={cn(
                'press no-drag relative h-8.5 rounded-control px-3.5 font-semibold hover:text-ink',
                here ? 'bg-white/82 text-ink shadow-low' : 'text-ink/80',
            )}
            data-keys={keys}
            data-tip={name}
            ref={ref}
            type="button"
            {...onPress(onGo)}
        >
            {name}
            {children}
        </button>
    )
}

/** Says that something was finished while someone was elsewhere. */
function News() {
    return (
        <span className="absolute top-1.5 right-1.25 size-1.75 animate-arrive rounded-full bg-accent">
            <span className="sr-only">Something new</span>
        </span>
    )
}

/** Opens the settings, and closes them again. */
function SettingsButton() {
    const go = useGo()
    const isOpen = useWhere().page === 'settings'

    return (
        <IconButton
            aria-current={isOpen ? 'page' : undefined}
            className={cn(
                'no-drag ml-auto hover:bg-white/40',
                isOpen && 'bg-white/82 text-ink shadow-low hover:bg-white/82',
            )}
            icon={Settings}
            iconSize={19}
            keys="⌘,"
            label="Settings"
            onClick={onSingleClick(() =>
                isOpen ? go.back() : go.to({ page: 'settings', tab: 'keys' }),
            )}
        />
    )
}

interface StripProps {
    readonly galleryRef: RefObject<HTMLButtonElement | null>
    readonly hasNews: boolean
    readonly hidden: boolean
}

/** The thin row at the top that moves the window and says where to go. */
export function Strip({ galleryRef, hasNews, hidden }: StripProps) {
    const { overlaidWindowControls = false } = useHost()
    const where = useWhere()
    const go = useGo()

    return (
        <header
            className={cn(
                'absolute inset-x-0 top-0 z-20 flex h-13 items-center pr-5 transition-opacity duration-200',
                overlaidWindowControls ? 'pl-23' : 'pl-5',
                hidden ? 'opacity-0' : 'drag-region',
            )}
            inert={hidden}
        >
            <nav aria-label="Pages" className="flex gap-1">
                <Place
                    here={where.page === 'new'}
                    keys="⌘1"
                    name="New"
                    onGo={() => go.to({ page: 'new' })}
                />
                <Place
                    here={where.page === 'gallery'}
                    keys="⌘2"
                    name="Gallery"
                    onGo={() => go.to({ page: 'gallery' })}
                    ref={galleryRef}
                >
                    {hasNews ? <News /> : null}
                </Place>
            </nav>
            <SettingsButton />
        </header>
    )
}
