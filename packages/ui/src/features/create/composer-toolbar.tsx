import { Clapperboard, Image } from 'lucide-react'
import { motion, type Transition } from 'motion/react'
import { useCallback } from 'react'

import {
    SegmentedControl,
    type SegmentedControlOption,
} from '../../components/ui/segmented-control'
import { GENERATION_MODES, isImageModel, type AspectRatio, type GenerationMode } from './catalog'
import {
    AspectRatioSelect,
    DurationSelect,
    OutputCountStepper,
    QualitySelect,
    ResolutionSelect,
} from './controls'
import { ModelPicker, type ModelPickerProps } from './picker/model-picker'
import type { ComposerSettingsApi } from './settings/use-composer-settings'
import { SubmitCluster } from './submit-cluster'
import type { Composer } from './use-composer'

/**
 * Every control sits in a layout-animated box, so when one changes width — a
 * longer model name, `4s` becoming `12s`, the stepper replacing the duration
 * picker — the rest of the row slides over instead of snapping.
 */
const REFLOW: Transition = { type: 'spring', stiffness: 620, damping: 42, mass: 0.7 }

const MODE_OPTIONS: readonly SegmentedControlOption<GenerationMode>[] = [
    { value: GENERATION_MODES[0], label: 'Image', icon: Image },
    { value: GENERATION_MODES[1], label: 'Video', icon: Clapperboard },
]

interface ControlProps {
    readonly choices: ComposerSettingsApi
}

/**
 * The output amount follows the model: an image model gets a count stepper, a
 * video model a clip-length picker.
 */
function OutputControl({ choices }: ControlProps) {
    const { model, settings, update } = choices

    const setOutputCount = useCallback((outputCount: number) => update({ outputCount }), [update])
    const setDuration = useCallback(
        (durationSeconds: number) => update({ durationSeconds }),
        [update],
    )

    return isImageModel(model) ? (
        <OutputCountStepper
            // The remembered count is stored with a ceiling of four.
            max={Math.min(model.maxOutputs, 4)}
            onValueChange={setOutputCount}
            value={settings.outputCount}
        />
    ) : (
        <DurationSelect
            modelName={model.name}
            onValueChange={setDuration}
            rule={model.durations}
            value={settings.durationSeconds}
        />
    )
}

/** Shape and finish: aspect ratio, resolution, and quality where offered. */
function ShapeControls({ choices }: ControlProps) {
    const { model, settings, update } = choices

    const setAspectRatio = useCallback((aspectRatio: string) => update({ aspectRatio }), [update])
    const setResolution = useCallback((resolution: string) => update({ resolution }), [update])
    const setQuality = useCallback((quality: string) => update({ quality }), [update])

    return (
        <>
            <motion.div layout transition={REFLOW}>
                <AspectRatioSelect
                    allowFirst={isImageModel(model) && model.references.max > 0}
                    modelName={model.name}
                    onValueChange={setAspectRatio}
                    options={model.aspectRatios}
                    value={settings.aspectRatio as AspectRatio | 'first-image'}
                />
            </motion.div>

            <motion.div layout transition={REFLOW}>
                <ResolutionSelect
                    modelName={model.name}
                    onValueChange={setResolution}
                    options={model.resolutions}
                    value={settings.resolution}
                />
            </motion.div>

            {isImageModel(model) && model.quality !== undefined ? (
                <motion.div layout transition={REFLOW}>
                    <QualitySelect
                        onValueChange={setQuality}
                        options={model.quality.options}
                        value={settings.quality}
                    />
                </motion.div>
            ) : null}
        </>
    )
}

export interface ComposerToolbarProps extends Pick<ModelPickerProps, 'onLocked' | 'focusPrompt'> {
    readonly composer: Composer
    /** Why the send button is disabled even with a prompt, if it is. */
    readonly blocker: string | null
}

/** The row under the prompt: what to make, with which model, in which shape, and send. */
export function ComposerToolbar({
    blocker,
    composer,
    focusPrompt,
    onLocked,
}: ComposerToolbarProps) {
    const { choices, comparison, mode, offers, prompt, setMode } = composer

    return (
        <div className="flex items-end gap-2">
            <div className="flex flex-1 flex-wrap items-center gap-2">
                <motion.div layout transition={REFLOW}>
                    <SegmentedControl
                        aria-label="What to generate"
                        onValueChange={setMode}
                        options={MODE_OPTIONS}
                        value={mode}
                    />
                </motion.div>

                <motion.div layout transition={REFLOW}>
                    <ModelPicker
                        composer={composer}
                        focusPrompt={focusPrompt}
                        onLocked={onLocked}
                    />
                </motion.div>

                <ShapeControls choices={choices} />

                {/* A comparison is always one picture from each. */}
                {comparison.others.length > 0 ? null : (
                    <motion.div layout transition={REFLOW}>
                        <OutputControl choices={choices} />
                    </motion.div>
                )}
            </div>

            <SubmitCluster blocker={blocker} canSubmit={prompt.trim() !== ''} offers={offers} />
        </div>
    )
}
