import { useCallback, useState } from 'react'

import { useNotifications } from '../notifications/notifications-context'
import { archiveName, exportKit } from './export-kit'
import type { Kit } from './kit'

/** Long enough for the shell to have read the zip off its URL. */
const REVOKE_AFTER_MS = 60_000

function save(file: Blob, name: string) {
    const url = URL.createObjectURL(file)
    const anchor = document.createElement('a')

    anchor.href = url
    anchor.download = name
    document.body.append(anchor)
    anchor.click()
    anchor.remove()
    setTimeout(() => {
        URL.revokeObjectURL(url)
    }, REVOKE_AFTER_MS)
}

export interface ExportApi {
    readonly exporting: boolean
    readonly run: () => Promise<void>
}

/** Saves the kit as one zip. */
export function useExport(kit: Kit): ExportApi {
    const { notify } = useNotifications()
    const [exporting, setExporting] = useState(false)

    const run = useCallback(async () => {
        setExporting(true)

        try {
            save(await exportKit(kit), archiveName(kit.name))
        } catch {
            notify('The export stopped', 'Umber could not draw every picture. Try again.')
        }

        setExporting(false)
    }, [kit, notify])

    return { exporting, run }
}
