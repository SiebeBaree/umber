import { useCallback, useRef, type ReactNode } from 'react'

import { AssetDropOverlay, useAssetDropzone } from '../create/asset-dropzone'
import { useAssetFilePicker } from '../create/asset-picker'
import type { AssetCapabilities } from '../create/catalog'
import { TopRow } from '../templates/top-row'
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

/** One step back: from the boards to the looks, to the screenshots. The first step leads to Templates. */
function useStepBack() {
    const { change, kit } = useLaunchKit()

    const back = useCallback(() => {
        change((current) => ({
            ...current,
            step: current.step === 'boards' ? 'directions' : 'screens',
        }))
    }, [change])

    return kit.step === 'screens' ? undefined : back
}

export function LaunchKitPage() {
    const { addPictures, kit } = useLaunchKit()
    const pageRef = useRef<HTMLDivElement>(null)
    const { input, open } = useAssetFilePicker(SCREENSHOTS, addPictures)
    const dropzone = useAssetDropzone(SCREENSHOTS, addPictures, pageRef)

    const back = useStepBack()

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
            <TopRow onBack={back} />
            {steps[kit.step]}
            {input}
            <AssetDropOverlay dropzone={dropzone} />
        </div>
    )
}
