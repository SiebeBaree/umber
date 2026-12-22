import { useRouter } from '@tanstack/react-router'
import { useEffect } from 'react'

import { useViewer } from './viewer-context'
import { ViewerWindow } from './viewer-window'

/**
 * One picture or clip over the whole window, header included. The shell renders
 * it once, and any page opens it through `useViewer`.
 */
export function Viewer() {
    const { close, opened } = useViewer()
    const router = useRouter()

    // Going anywhere takes it away, also to the page it already lies over.
    useEffect(() => router.subscribe('onBeforeNavigate', close), [close, router])

    return opened === null ? null : <ViewerWindow key={opened.turn} opened={opened} />
}
