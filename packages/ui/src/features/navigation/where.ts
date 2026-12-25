import { useNavigate, useRouter, useRouterState } from '@tanstack/react-router'

const SETTINGS_TABS = ['keys', 'agents', 'usage', 'general', 'shortcuts'] as const

export type SettingsTab = (typeof SETTINGS_TABS)[number]

/** Where someone is. The URL says it, so Back always works. */
export type Where =
    | { readonly page: 'new' }
    | { readonly page: 'gallery'; readonly piece?: string }
    | { readonly page: 'run'; readonly run: string; readonly piece?: string }
    | { readonly page: 'settings'; readonly tab: SettingsTab }

function settingsTab(name: string): SettingsTab {
    return SETTINGS_TABS.find((tab) => tab === name) ?? 'keys'
}

export function useWhere(): Where {
    return useRouterState({
        select: ({ matches }): Where => {
            const match = matches.at(-1)

            switch (match?.routeId) {
                case '/gallery': {
                    return { page: 'gallery' }
                }
                case '/gallery/$piece': {
                    return { page: 'gallery', piece: match.params.piece }
                }
                case '/run/$run': {
                    return { page: 'run', run: match.params.run }
                }
                case '/run/$run/$piece': {
                    return { page: 'run', run: match.params.run, piece: match.params.piece }
                }
                case '/settings/$tab': {
                    return { page: 'settings', tab: settingsTab(match.params.tab) }
                }
                default: {
                    return { page: 'new' }
                }
            }
        },
        structuralSharing: true,
    })
}

/** Whether the sheet is up. On its way down it still holds a page, which sends nobody anywhere any more. */
export function useIsSheetUp(): boolean {
    return useWhere().page !== 'new'
}

interface GoOptions {
    /** Takes the place of where someone is, so Back does not come by it. */
    readonly replace?: boolean
}

/** Every way to get somewhere else. */
export function useGo() {
    const navigate = useNavigate()
    const { history } = useRouter()

    const to = (where: Where, { replace = false }: GoOptions = {}) => {
        switch (where.page) {
            case 'new': {
                void navigate({ to: '/', replace })
                break
            }
            case 'gallery': {
                void (where.piece === undefined
                    ? navigate({ to: '/gallery', replace })
                    : navigate({
                          to: '/gallery/$piece',
                          params: { piece: where.piece },
                          replace,
                      }))
                break
            }
            case 'run': {
                const { piece, run } = where

                void (piece === undefined
                    ? navigate({ to: '/run/$run', params: { run }, replace })
                    : navigate({ to: '/run/$run/$piece', params: { run, piece }, replace }))
                break
            }
            case 'settings': {
                void navigate({ to: '/settings/$tab', params: { tab: where.tab }, replace })
                break
            }
        }
    }

    return {
        to,
        /** Back to where someone came from, which is New when they came from nowhere. */
        back: () => (history.canGoBack() ? history.back() : to({ page: 'new' })),
    }
}
