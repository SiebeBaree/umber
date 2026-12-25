import { useLatest } from '../../lib/use-latest'
import { bestOffer, offerFor, REMOVE_BACKGROUND, UPSCALE, type ImageModel } from '../create/catalog'
import { estimateCost, formatCost } from '../create/pricing'
import type { RunSettings } from '../create/settings/schema'
import { useGallery } from '../gallery/gallery-context'
import type { Creation } from '../gallery/records'
import { nextVersion, rootOf } from '../gallery/versions'
import { useGeneration } from '../generate/generation-context'
import type { RunningJob, StartInput } from '../generate/job'
import { useAskForModel } from '../keys/key-ask-context'
import { useKeys } from '../keys/keys-context'
import { fileOf } from '../pictures/files'

export interface Tool {
    readonly model: ImageModel
    /** What it does, on its button. */
    readonly name: string
    /** What stands over the picture while it works. */
    readonly working: string
    /** What the version it made is called. */
    readonly made: string
}

/** What a maker can do to a finished picture without any words. */
export const TOOLS: readonly Tool[] = [
    { model: UPSCALE, name: 'Sharpen', working: 'Sharpening', made: 'Sharpened' },
    {
        model: REMOVE_BACKGROUND,
        name: 'Remove the background',
        working: 'Removing the background',
        made: 'Without background',
    },
]

function toolOf(modelId: string): Tool | undefined {
    return TOOLS.find(({ model }) => model.id === modelId)
}

/** What a version is called in the row of versions: the words that made it. */
export function titleOf({ modelId, prompt }: Creation): string {
    return toolOf(modelId)?.made ?? prompt
}

/** What a run is busy with. */
export function workOf({ modelId, prompt }: RunningJob): string {
    return toolOf(modelId)?.working ?? prompt
}

/** A tool has nothing to choose. The picture brings its own shape. */
function toolSettings(tool: ImageModel, { ratio }: Creation): RunSettings {
    return {
        modelId: tool.id,
        aspectRatio: ratio,
        resolution: '',
        quality: '',
        outputCount: 1,
        durationSeconds: 0,
    }
}

/** Upscaling a picture or taking its background away: a run like any other, whose result is its next version. */
export function toolRun(
    tool: ImageModel,
    creation: Creation,
    version: number,
    connected: ReadonlySet<string>,
): StartInput {
    return {
        ...bestOffer(tool, connected),
        // The words the picture is still about, so a search finds the result too.
        prompt: creation.prompt,
        settings: toolSettings(tool, creation),
        references: [fileOf(creation)],
        parentId: creation.id,
        rootId: rootOf(creation),
        version,
    }
}

export function priceOfTool({ model }: Tool, creation: Creation): string {
    return formatCost(estimateCost(model, toolSettings(model, creation), 1))
}

/** Runs a tool on a creation. Without the key it needs, the bar asks for that first. */
export function useTool(creation: Creation): (tool: Tool) => void {
    const { connectedProviders } = useKeys()
    const { forgetFailures, start } = useGeneration()
    const { kept } = useGallery()
    const askForModel = useAskForModel()

    const run = useLatest((tool: ImageModel) => {
        forgetFailures()
        void start(toolRun(tool, creation, nextVersion(creation, kept), connectedProviders))
    })

    return ({ model }) => {
        if (offerFor(model, connectedProviders) === undefined) {
            askForModel(model, () => run(model))
        } else {
            run(model)
        }
    }
}
