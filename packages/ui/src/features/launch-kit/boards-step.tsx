import { useCallback } from 'react'

import { Button } from '../../components/ui/button'
import {
    SegmentedControl,
    type SegmentedControlOption,
} from '../../components/ui/segmented-control'
import { BackgroundPicker } from './background-picker'
import { BoardRow } from './board-row'
import { FORMAT_IDS, FORMATS, type FormatId } from './formats'
import { useLaunchKit } from './kit-context'
import { useExport } from './use-export'

const FORMAT_OPTIONS: readonly SegmentedControlOption<FormatId>[] = FORMAT_IDS.map((id) => ({
    value: id,
    label: FORMATS[id].name,
}))

/** The bar under the boards: where they go, what stands behind them, and the way out. */
function KitBar() {
    const { change, kit } = useLaunchKit()
    const { exporting, run } = useExport(kit)

    const show = useCallback(
        (format: FormatId) => {
            change((current) => ({ ...current, format }))
        },
        [change],
    )

    return (
        <div className="glass flex items-center gap-2 rounded-full p-2">
            <SegmentedControl
                aria-label="Format"
                onValueChange={show}
                options={FORMAT_OPTIONS}
                value={kit.format}
            />
            <BackgroundPicker />
            {/* As wide as the longer word, so the centred bar stays put. */}
            <Button className="min-w-24" disabled={exporting} onClick={run}>
                {exporting ? 'Exporting' : 'Export'}
            </Button>
        </div>
    )
}

/** The finished boards, and nothing else but the bar. */
export function BoardsStep() {
    const { kit } = useLaunchKit()

    return (
        <>
            {/* Another format is another row, so it starts at the first board. */}
            <BoardRow key={kit.format} />
            <div className="flex justify-center px-6 pt-5 pb-6">
                <KitBar />
            </div>
        </>
    )
}
