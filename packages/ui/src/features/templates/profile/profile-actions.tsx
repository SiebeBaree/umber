import { Download, Shuffle } from 'lucide-react'
import { useCallback } from 'react'

import { Button } from '../../../components/ui/button'
import { Tooltip } from '../../../components/ui/tooltip'
import { downloadImages } from '../../gallery/download'
import { useTemplates } from '../templates-context'
import { untouched } from './profile-set'

/** What works on the whole set, while there is something for it to work on. */
export function ProfileActions() {
    const { set, shuffle } = useTemplates().profile
    const shots = set?.shots ?? []
    const images = shots.flatMap(({ photo }) => (photo === null ? [] : [photo.image]))

    const downloadAll = useCallback(() => {
        void downloadImages(images)
    }, [images])

    return (
        <>
            {shots.some((shot) => untouched(shot)) ? (
                <Tooltip label="Other scenes">
                    <Button aria-label="Other scenes" onClick={shuffle} size="icon" variant="ghost">
                        <Shuffle aria-hidden />
                    </Button>
                </Tooltip>
            ) : null}
            {images.length > 1 ? (
                <Tooltip label="Download all">
                    <Button
                        aria-label="Download all"
                        onClick={downloadAll}
                        size="icon"
                        variant="ghost"
                    >
                        <Download aria-hidden />
                    </Button>
                </Tooltip>
            ) : null}
        </>
    )
}
