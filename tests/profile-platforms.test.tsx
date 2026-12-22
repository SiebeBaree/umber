import type { KeyVault } from '@umber/ui'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, expect, test } from 'vitest'

import { AppProviders } from '../packages/ui/src/app-providers'
import { useTemplates } from '../packages/ui/src/features/templates/templates-context'

/** What choosing another profile does with the set on screen. */

const vault: KeyVault = {
    list: () => Promise.resolve([]),
    save: () => Promise.reject(new Error('the test never connects a key')),
    remove: () => Promise.resolve(),
    credentials: () => Promise.reject(new Error('the test never renders')),
}

let templates: ReturnType<typeof useTemplates>

function Probe() {
    templates = useTemplates()

    return null
}

/** The prompts on screen, or null while there is no set. */
const scenes = () => templates.profile.set?.shots.map(({ scene }) => scene) ?? null

declare global {
    var IS_REACT_ACT_ENVIRONMENT: boolean
}

beforeEach(async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    localStorage.clear()

    await act(async () => {
        createRoot(document.createElement('div')).render(
            <AppProviders host={undefined} mcp={undefined} updates={undefined} vault={vault}>
                <Probe />
            </AppProviders>,
        )
        // The stored photos and keys are read in the meantime.
        await Promise.resolve()
    })

    act(() => {
        templates.profile.plan()
    })
    act(() => {
        templates.profile.resize(5)
    })
    act(() => {
        const [first] = templates.profile.set?.shots ?? []
        templates.profile.actions.editScene(first?.id ?? '', 'On my own boat.')
    })
})

test('a look at another profile keeps the set, its size and its edits', () => {
    const linkedin = scenes()
    expect(linkedin?.[0]).toBe('On my own boat.')

    act(() => {
        templates.profile.choosePlatform('tinder')
    })
    expect(scenes()).toHaveLength(6)

    act(() => {
        templates.profile.choosePlatform('linkedin')
    })
    expect(scenes()).toEqual(linkedin)
    expect(templates.profile.count).toBe(5)
})

test('erasing forgets the set of every profile', async () => {
    act(() => {
        templates.profile.choosePlatform('tinder')
    })
    await act(() => templates.erase())
    expect(scenes()).toBeNull()

    act(() => {
        templates.profile.choosePlatform('tinder')
    })
    expect(scenes()).toBeNull()
})
