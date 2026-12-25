import { Image } from 'lucide-react'
import type { ReactNode } from 'react'

import { Slider } from '../../components/ui/slider'
import { cn } from '../../lib/cn'
import { AspectRatioIcon } from '../create/aspect-ratio-icon'
import {
    durationOptions,
    isImageModel,
    outputLimit,
    type ImageModel,
    type ImageQuality,
    type Model,
} from '../create/catalog'
import type { ModeSettings } from '../create/settings/schema'
import type { Composer } from '../create/use-composer'

const QUALITY_NAMES: Readonly<Record<ImageQuality, string>> = {
    low: 'Low',
    medium: 'Medium',
    high: 'High',
    xhigh: 'Extra high',
    max: 'Max',
    auto: 'Auto',
}

interface Option<Value> {
    readonly value: Value
    readonly name: string
    /** What stands on the button, when that is not its name. */
    readonly sign?: ReactNode
}

/** A line stands between two groups. The one ahead of a whole row of them falls outside `Groups`. */
function Group({ children, label }: { readonly label: string; readonly children: ReactNode }) {
    return (
        <fieldset
            aria-label={label}
            className="my-0.5 ms-2 flex items-center border-s border-line ps-2"
        >
            {children}
        </fieldset>
    )
}

function Groups({ children }: { readonly children: ReactNode }) {
    return (
        <div className="mt-2 shrink-0 overflow-clip border-t border-line px-1 pt-1.5 [overflow-clip-margin:4px]">
            <div className="-ms-4.25 flex flex-wrap">{children}</div>
        </div>
    )
}

interface OptionsProps<Value> {
    readonly label: string
    readonly options: readonly Option<Value>[]
    readonly value: string | number
    readonly onChange: (value: Value) => void
}

/** A few small buttons of which one is chosen. With only one there is nothing to choose. */
function Options<Value extends string | number>({
    label,
    onChange,
    options,
    value,
}: OptionsProps<Value>) {
    return options.length < 2 ? null : (
        <Group label={label}>
            {options.map((option) => (
                <button
                    aria-label={option.name}
                    aria-pressed={option.value === value}
                    className={cn(
                        'press flex h-8.5 min-w-7.5 items-center justify-center rounded-control px-1.25 font-semibold tabular-nums',
                        option.value === value
                            ? 'bg-accent-fill text-accent-strong'
                            : 'text-soft hover:bg-fill hover:text-ink',
                    )}
                    data-tip={option.sign === undefined ? undefined : option.name}
                    key={option.value}
                    onClick={() => onChange(option.value)}
                    type="button"
                >
                    {option.sign ?? option.name}
                </button>
            ))}
        </Group>
    )
}

/** The shapes the model makes, and that of the first picture where one goes along. */
function shapesOf(
    model: Model,
    hasPictures: boolean,
): readonly Option<ModeSettings['aspectRatio']>[] {
    const listed = model.aspectRatios.map((ratio) => ({
        value: ratio,
        name: ratio,
        sign: <AspectRatioIcon className="size-4.75" ratio={ratio} />,
    }))

    return isImageModel(model) && model.references.max > 0 && hasPictures
        ? [
              {
                  value: 'first-image',
                  name: 'Same as the picture',
                  sign: <Image aria-hidden size={18} />,
              },
              ...listed,
          ]
        : listed
}

/** The names of plain values are the values themselves. */
function plain<Value extends string | number>(values: readonly Value[]): readonly Option<Value>[] {
    return values.map((value) => ({ value, name: `${value}` }))
}

/** From one up to as many as the model makes in a run. */
function countsOf(model: ImageModel): readonly number[] {
    return Array.from({ length: outputLimit(model) }, (_, index) => index + 1)
}

interface ImageOptionsProps {
    readonly composer: Composer
    readonly model: ImageModel
}

/** What there is to choose for a picture and not for a clip. */
function ImageOptions({ composer, model }: ImageOptionsProps) {
    const { choices, offers, source } = composer
    const { settings, update } = choices
    const qualities = model.quality?.options ?? []

    return (
        <>
            {source === undefined && offers.length === 1 ? (
                <Options
                    label="How many"
                    onChange={(outputCount) => update({ outputCount })}
                    options={plain(countsOf(model))}
                    value={settings.outputCount}
                />
            ) : null}
            {offers.length > 1 ? (
                <Group label="How many">
                    <span className="px-1.5 text-soft">One from each</span>
                </Group>
            ) : null}
            <Options
                label="Quality"
                onChange={(quality) => update({ quality })}
                options={qualities.map((value) => ({ value, name: QUALITY_NAMES[value] }))}
                value={settings.quality}
            />
        </>
    )
}

/** What is left to choose once there is a model. A picture that is changed keeps its shape. */
export function RecipeOptions({ composer }: { readonly composer: Composer }) {
    const { choices, draft, source } = composer
    const { model, settings, update } = choices

    return (
        <Groups>
            {source === undefined ? (
                <Options
                    label="Shape"
                    onChange={(aspectRatio) => update({ aspectRatio })}
                    options={shapesOf(model, draft.pictures.length > 0)}
                    value={settings.aspectRatio}
                />
            ) : null}
            <Options
                label="Size"
                onChange={(resolution) => update({ resolution })}
                options={plain(model.resolutions)}
                value={settings.resolution}
            />
            {isImageModel(model) ? (
                <ImageOptions composer={composer} model={model} />
            ) : (
                <Group label="Length">
                    <Slider
                        label="Length in seconds"
                        onChange={(durationSeconds) => update({ durationSeconds })}
                        steps={durationOptions(model.durations)}
                        value={settings.durationSeconds}
                    />
                    <span className="min-w-9 ps-2 font-semibold tabular-nums">
                        {settings.durationSeconds} s
                    </span>
                </Group>
            )}
        </Groups>
    )
}
