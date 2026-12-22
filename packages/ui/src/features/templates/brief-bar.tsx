import { useCallback, type ChangeEvent } from 'react'

import { BriefPhotos, type BriefPhotosProps } from './brief-photos'
import { TemplateBar, type TemplateBarProps } from './template-bar'

export interface BriefBarProps extends Pick<TemplateBarProps, 'model' | 'step'> {
    readonly brief: BriefPhotosProps['brief']
    readonly photosLabel: string
    /** Set where the template cannot start without a picture. */
    readonly photosRequired?: boolean
    /** Says what the field is for, to screen readers. */
    readonly textLabel: string
    readonly placeholder: string
}

/** The bar of a template that starts from a few words and some pictures. */
export function BriefBar({
    brief,
    model,
    photosLabel,
    photosRequired = false,
    placeholder,
    step,
    textLabel,
}: BriefBarProps) {
    const { setText, text } = brief

    const write = useCallback(
        (event: ChangeEvent<HTMLInputElement>) => {
            setText(event.target.value)
        },
        [setText],
    )

    return (
        <TemplateBar model={model} step={step}>
            <BriefPhotos brief={brief} label={photosLabel} required={photosRequired} />
            <input
                aria-label={textLabel}
                className="h-9 min-w-56 flex-1 bg-transparent px-1 text-[15px] outline-none placeholder:text-muted"
                onChange={write}
                placeholder={placeholder}
                type="text"
                value={text}
            />
        </TemplateBar>
    )
}
