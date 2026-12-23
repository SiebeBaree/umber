import { useCallback, type Dispatch, type SetStateAction } from 'react'

import { PASSING_MS, useNotifications } from '../notifications/notifications-context'
import { added, MAX_BOARDS, type Board, type Kit } from './kit'
import { readPicture } from './read-picture'

async function readBoard(file: File): Promise<Board> {
    const picture = await readPicture(file)

    return {
        ...picture,
        id: crypto.randomUUID(),
        name: file.name,
        url: URL.createObjectURL(file),
        headline: '',
    }
}

/** Takes the screenshots somebody picked, dropped or pasted, and says which ones it could not. */
export function usePictures(kit: Kit, setKit: Dispatch<SetStateAction<Kit>>) {
    const { notify } = useNotifications()
    const room = MAX_BOARDS - kit.boards.length

    return useCallback(
        async (files: readonly File[]) => {
            const taken = files.slice(0, room)
            const read = await Promise.allSettled(taken.map((file) => readBoard(file)))
            const boards = read.flatMap((one) => (one.status === 'fulfilled' ? [one.value] : []))

            setKit((current) => added(current, boards))

            if (boards.length < taken.length) {
                notify('That file did not open', 'Use PNG, JPEG or WebP screenshots.', {
                    lifetime: PASSING_MS,
                })
            }

            if (files.length > room) {
                notify(
                    `Up to ${MAX_BOARDS} screenshots fit`,
                    `Umber left out ${files.length - room}.`,
                    { lifetime: PASSING_MS },
                )
            }
        },
        [notify, room, setKit],
    )
}
