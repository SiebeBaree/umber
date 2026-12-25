import {
    createHashHistory,
    createRootRoute,
    createRoute,
    createRouter,
} from '@tanstack/react-router'

import { Shell } from './features/shell/shell'

const rootRoute = createRootRoute({ component: Shell })

/**
 * The addresses there are. None of them has a component of its own: the shell
 * reads the address and stays mounted, which is what lets the bar, the sheet and
 * the pictures move from one page to the next instead of being swapped.
 */
const routeTree = rootRoute.addChildren([
    createRoute({ getParentRoute: () => rootRoute, path: '/' }),
    createRoute({ getParentRoute: () => rootRoute, path: '/gallery' }),
    createRoute({ getParentRoute: () => rootRoute, path: '/gallery/$piece' }),
    createRoute({ getParentRoute: () => rootRoute, path: '/run/$run' }),
    createRoute({ getParentRoute: () => rootRoute, path: '/run/$run/$piece' }),
    createRoute({ getParentRoute: () => rootRoute, path: '/settings/$tab' }),
])

/**
 * Builds the app router. History is hash-based because the packaged renderer is
 * served from a `file://` URL, where real paths have nowhere to point.
 */
export function createUmberRouter() {
    return createRouter({ routeTree, history: createHashHistory() })
}

/** Registers the router's type globally, which is what makes a link to nowhere a type error. */
declare module '@tanstack/react-router' {
    interface Register {
        router: ReturnType<typeof createUmberRouter>
    }
}
