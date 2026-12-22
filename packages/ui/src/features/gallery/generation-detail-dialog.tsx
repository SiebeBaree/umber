import { useState } from 'react'

import { useGallery } from './gallery-context'
import { ImageDetailDialog } from './image-detail-dialog'
import type { Creation } from './records'

const NO_VERSIONS: readonly Creation[] = []

/** The create-stage detail gets the same live version history as the gallery. */
export function GenerationDetailDialog({
    image,
    onClose,
}: {
    readonly image: Creation
    readonly onClose: () => void
}) {
    const { creations } = useGallery()
    const [selectedId, select] = useState(image.id)
    const versions = creations?.kept ?? NO_VERSIONS
    const selected = versions.find((version) => version.id === selectedId) ?? image
    return (
        <ImageDetailDialog
            image={selected}
            onOpenChange={onClose}
            onSelectVersion={select}
            versions={versions}
        />
    )
}
