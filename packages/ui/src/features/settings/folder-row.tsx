import { useEffect, useEffectEvent, useState } from 'react'

import { Button } from '../../components/ui/button'
import type { LibraryBridge } from '../library/contract'
import { useNotifications } from '../notifications/notifications-context'
import { Row } from './rows'

function useFolder(library: LibraryBridge) {
    const { notify } = useNotifications()
    const [folder, setFolder] = useState<string>()
    const failed = (title: string, body: string) => () => notify({ title, body })

    const find = useEffectEvent(() => {
        library
            .folder()
            .then(setFolder)
            .catch(failed('Umber could not find your folder', 'Press Change to pick it again.'))
    })

    useEffect(() => {
        find()
    }, [library])

    return {
        folder,
        change: () => {
            library
                .chooseFolder()
                .then(setFolder)
                .catch(failed('Umber could not change your folder', 'Try again.'))
        },
        open: () => {
            library
                .openFolder()
                .catch(failed('Umber could not open your folder', 'Check that it still exists.'))
        },
    }
}

/** The folder with a copy of everything. Only the desktop app has one. */
export function FolderRow({ library }: { readonly library: LibraryBridge }) {
    const { change, folder, open } = useFolder(library)

    return (
        <Row
            // Right to left cuts a long path at its start, so the folder's own name stays.
            detail={
                <span className="block truncate" dir="rtl" title={folder}>
                    <bdi dir="ltr">{folder}</bdi>
                </span>
            }
            title="Where pictures are kept"
        >
            <Button onClick={open}>Open</Button>
            <Button onClick={change}>Change</Button>
        </Row>
    )
}
