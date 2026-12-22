/* eslint-disable import/max-dependencies -- Everything that lies over every page comes together here. */
import { Outlet, useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'

import { NotificationStack } from '../../features/notifications/notification-stack'
import { Viewer } from '../../features/viewer/viewer'
import { useViewer } from '../../features/viewer/viewer-context'
import { useAppActive } from '../../lib/app-activity'
import { useDropGuard } from '../../lib/drag-drop'
import { useShortcut, type Shortcut } from '../../lib/use-shortcut'
import { TooltipProvider } from '../ui/tooltip'
import { AppHeader } from './app-header'
import { CanvasBackdrop } from './canvas-backdrop'

/**
 * The pages, on the keys next to them, in the header's order. All fire while
 * typing: reaching Settings mid-prompt is exactly when it is wanted.
 */
const GO_TO_CREATE: Shortcut = { key: '1', meta: true, whileTyping: true }
const GO_TO_GALLERY: Shortcut = { key: '2', meta: true, whileTyping: true }
const GO_TO_TEMPLATES: Shortcut = { key: '3', meta: true, whileTyping: true }
const OPEN_SETTINGS: Shortcut = { key: ',', meta: true, whileTyping: true }

/** The navigation shortcuts, live for as long as the app is on screen. */
function useNavigationShortcuts() {
    const navigate = useNavigate()

    useShortcut(GO_TO_CREATE, () => {
        void navigate({ to: '/' })
    })
    useShortcut(GO_TO_GALLERY, () => {
        void navigate({ to: '/gallery' })
    })
    useShortcut(GO_TO_TEMPLATES, () => {
        void navigate({ to: '/templates' })
    })
    useShortcut(OPEN_SETTINGS, () => {
        void navigate({ to: '/settings' })
    })
}

/**
 * Marks the document while nobody sees the canvas, because the window is in the
 * background or the viewer lies over it. The stylesheet's paused decorative
 * animations key off that. One attribute rather than a prop threaded to every
 * animated element: the drift, the sheens and the breathing marks are CSS, and
 * none of them are worth re-rendering to stop.
 */
function useRestWhenUnwatched(covered: boolean) {
    const watched = useAppActive() && !covered

    useEffect(() => {
        document.documentElement.toggleAttribute('data-resting', !watched)
    }, [watched])
}

/**
 * The root layout every page renders inside: the animated canvas behind
 * everything, header on top, the matched page filling the rest.
 *
 * Pages scroll inside `main`, never the window. The header is the frameless
 * window's only drag region — and on macOS the traffic lights are painted over
 * its row at a fixed window offset — so if the document itself scrolled, a
 * page taller than the viewport would carry the drag surface away and leave
 * the traffic lights floating over page content.
 */
export function AppShell() {
    useNavigationShortcuts()
    // Every route renders inside this, so nowhere in the app is left without it.
    useDropGuard()
    const { isOpen } = useViewer()
    useRestWhenUnwatched(isOpen)

    return (
        <TooltipProvider>
            <div className="flex h-full flex-col">
                <CanvasBackdrop />
                <AppHeader />
                {/* The viewer covers this corner, and shows the notices itself. */}
                {isOpen ? null : <NotificationStack />}
                <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
                    <Outlet />
                </main>
                <Viewer />
            </div>
        </TooltipProvider>
    )
}
