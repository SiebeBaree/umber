import { useEffect, useEffectEvent, useState } from 'react'

import { carriesFiles } from '../../lib/drag-drop'

/**
 * Files that arrive without the add button: pasted, or dragged onto the window
 * from anywhere. Returns whether some are over the window right now. Dropping
 * them never leaves the app, which is `useDropGuard`'s doing.
 */
export function useFileIntake(take: (files: readonly File[]) => void, enabled: boolean): boolean {
    const [isOver, setOver] = useState(false)
    const receive = useEffectEvent((event: Event, files: FileList | undefined) => {
        if (files !== undefined && files.length > 0) {
            // Some sources put text beside the file. The file is what was meant.
            event.preventDefault()
            take([...files])
        }
    })

    useEffect(() => {
        if (!enabled) {
            return
        }

        const onPaste = (event: ClipboardEvent) => receive(event, event.clipboardData?.files)
        const onDragOver = (event: DragEvent) => {
            if (carriesFiles(event) && event.dataTransfer !== null) {
                event.dataTransfer.dropEffect = 'copy'
                setOver(true)
            }
        }
        const onLeave = ({ relatedTarget }: DragEvent) => {
            // Leaving one element for another is not leaving the window.
            if (relatedTarget === null) {
                setOver(false)
            }
        }
        const onDrop = (event: DragEvent) => {
            setOver(false)
            receive(event, event.dataTransfer?.files)
        }

        window.addEventListener('paste', onPaste)
        window.addEventListener('dragover', onDragOver)
        window.addEventListener('dragleave', onLeave)
        window.addEventListener('drop', onDrop)

        return () => {
            window.removeEventListener('paste', onPaste)
            window.removeEventListener('dragover', onDragOver)
            window.removeEventListener('dragleave', onLeave)
            window.removeEventListener('drop', onDrop)
            setOver(false)
        }
    }, [enabled])

    return isOver
}
