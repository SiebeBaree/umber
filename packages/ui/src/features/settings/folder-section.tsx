import { FolderOpen, Pencil } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { Button } from '../../components/ui/button'
import { useHost } from '../host/host-context'
import type { LibraryBridge } from '../library/contract'

/** Where the files go, read once and again after a change. Null until the shell has answered. */
function useFolder(library: LibraryBridge) {
    const [folder, setFolder] = useState<string | null>(null)

    useEffect(() => {
        void library.folder().then(setFolder)
    }, [library])

    const change = useCallback(() => {
        void library.chooseFolder().then(setFolder)
    }, [library])

    const open = useCallback(() => {
        // A folder that is gone and cannot be made again has nothing to open.
        void library.openFolder().catch(() => null)
    }, [library])

    return { folder, change, open }
}

function FolderRow({ library }: { readonly library: LibraryBridge }) {
    const { change, folder, open } = useFolder(library)

    return (
        <section aria-labelledby="settings-folder" className="glass rounded-3xl p-6">
            <div className="flex items-center justify-between gap-4">
                <h2 className="shrink-0 font-semibold" id="settings-folder">
                    Folder
                </h2>
                {/* Right to left cuts a long path at its start, so the folder's own name stays. */}
                <p
                    className="min-w-0 flex-1 truncate text-right text-sm text-muted"
                    dir="rtl"
                    title={folder ?? undefined}
                >
                    <bdi dir="ltr">{folder}</bdi>
                </p>

                <div className="flex shrink-0 gap-2">
                    <Button onClick={open} size="sm" variant="glass">
                        <FolderOpen aria-hidden />
                        Open
                    </Button>
                    <Button onClick={change} size="sm" variant="glass">
                        <Pencil aria-hidden />
                        Change
                    </Button>
                </div>
            </div>
        </section>
    )
}

/** Where copies of every creation go. Only the desktop app has a folder. */
export function FolderSection() {
    const { library } = useHost()

    return library === undefined ? null : <FolderRow library={library} />
}
