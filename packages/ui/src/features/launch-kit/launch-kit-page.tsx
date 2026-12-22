import { useCallback, useRef, type ReactNode } from 'react'

import { AssetDropOverlay, useAssetDropzone } from '../create/asset-dropzone'
import { useAssetFilePicker } from '../create/asset-picker'
import type { AssetCapabilities } from '../create/catalog'
import { BackArrow } from './back-arrow'
import { BoardsStep } from './boards-step'
import { DirectionsStep } from './directions-step'
import { MAX_BOARDS, type Step } from './kit'
import { useLaunchKit } from './kit-context'
import { ScreensStep } from './screens-step'

/**
 * Store screenshots and launch pictures, made from the user's own screens in
 * three steps: hand them over, pick a look, write the headlines and export.
 */

/** Screenshots arrive the way references do in Create: picked, dropped or pasted. */
const SCREENSHOTS: AssetCapabilities = {
    frames: false,
    lastFrame: false,
    maxReferences: MAX_BOARDS,
    types: ['image/png', 'image/jpeg', 'image/webp'],
}

export function LaunchKitPage() {
    const { addPictures, kit } = useLaunchKit()
    const pageRef = useRef<HTMLDivElement>(null)
    const { input, open } = useAssetFilePicker(SCREENSHOTS, addPictures)
    const dropzone = useAssetDropzone(SCREENSHOTS, addPictures, pageRef)

    const pick = useCallback(() => {
        open('reference')
    }, [open])

    const steps: Readonly<Record<Step, ReactNode>> = {
        screens: <ScreensStep onPick={pick} />,
        directions: <DirectionsStep />,
        boards: <BoardsStep />,
    }

    return (
        <div className="flex min-h-0 flex-1 flex-col" ref={pageRef}>
            <div className="flex shrink-0 px-6 pb-2">
                <BackArrow />
            </div>
            {steps[kit.step]}
            {input}
            <AssetDropOverlay dropzone={dropzone} />
        </div>
    )
}
