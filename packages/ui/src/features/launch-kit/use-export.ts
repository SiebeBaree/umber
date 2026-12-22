import { useCallback, useState } from 'react'

import { saveFile } from '../../lib/save-file'
import { useNotifications } from '../notifications/notifications-context'
import { archiveName, exportKit } from './export-kit'
import type { Kit } from './kit'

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
            saveFile(await exportKit(kit), archiveName(kit.name))
        } catch {
            notify('The export stopped', 'Umber could not draw every picture. Try again.')
        }

        setExporting(false)
    }, [kit, notify])

    return { exporting, run }
}
