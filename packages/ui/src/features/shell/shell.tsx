import { Tips } from '../../components/ui/tips'
import { usePageViews } from '../analytics/use-page-views'
import { CreateProvider } from '../create/create-context'
import { GalleryViewProvider } from '../gallery/gallery-view'
import { KeyAskProvider } from '../keys/key-ask-context'
import { AppWindow } from './app-window'

/** The window, with everything its pages and its bar share. */
export function Shell() {
    usePageViews()

    return (
        <KeyAskProvider>
            <GalleryViewProvider>
                <CreateProvider>
                    <AppWindow />
                    <Tips />
                </CreateProvider>
            </GalleryViewProvider>
        </KeyAskProvider>
    )
}
