import type { ComponentProps } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test, vi } from 'vitest'

import { TooltipProvider } from '../packages/ui/src/components/ui/tooltip'
import { AspectRatioSelect } from '../packages/ui/src/features/create/controls/aspect-ratio-select'

const ratios = ['1:1'] as const

/** The control's button, as it is on the page before anyone presses it. */
function buttonOf(control: Partial<ComponentProps<typeof AspectRatioSelect>>) {
    const container = document.createElement('div')
    container.innerHTML = renderToStaticMarkup(
        <TooltipProvider>
            <AspectRatioSelect
                modelName="Test model"
                onValueChange={vi.fn()}
                options={ratios}
                value="1:1"
                {...control}
            />
        </TooltipProvider>,
    )

    return container.querySelector('button')
}

test.each([true, false])(
    'single-ratio selector respects first-image availability: %s',
    (allowFirst) => {
        const button = buttonOf({ allowFirst })
        expect(button?.disabled).toBe(!allowFirst)
        expect(button?.getAttribute('aria-haspopup')).toBe(allowFirst ? 'menu' : null)
    },
)

test('the control is called what it shows', () => {
    expect(buttonOf({ allowFirst: true, value: 'first-image' })?.ariaLabel).toBe(
        'Aspect ratio: First image',
    )
})
