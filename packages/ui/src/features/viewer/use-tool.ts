import { useCallback, type ReactNode } from 'react'

import type { ImageModel } from '../create/catalog'
import { estimateCost, formatCost } from '../create/pricing'
import { useGeneration } from '../generate/generation-context'
import { useKeys } from '../keys/keys-context'
import { useNotifications } from '../notifications/notifications-context'
import { useKeyGate } from '../templates/connect-key'
import { nextVersion } from './place'
import { fileOf, toolRun, toolSettings } from './source-of'
import type { Place } from './use-place'

export interface Tool {
    readonly price: string
    readonly run: () => void
    /** Asks for the key the tool runs on. Render it beside the menu. */
    readonly dialog: ReactNode
}

/** One of the things a maker does to a finished picture, ready to run on this one. */
export function useTool(tool: ImageModel, { current, row }: Pick<Place, 'current' | 'row'>): Tool {
    const { connectedProviders } = useKeys()
    const { start } = useGeneration()
    const { notify } = useNotifications()
    const { dialog, withKey } = useKeyGate(tool, 'Connect a key to make this')

    const run = useCallback(() => {
        const begin = async () => {
            const file = await fileOf(current)

            void start(toolRun(tool, current, file, nextVersion(row), connectedProviders))
        }

        withKey(() => {
            begin().catch(() => notify('Umber could not open this file', 'Try again.'))
        })
    }, [connectedProviders, current, notify, row, start, tool, withKey])

    return { price: formatCost(estimateCost(tool, toolSettings(tool, current), 1)), run, dialog }
}
