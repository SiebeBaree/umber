import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import {
    parseAnalyticsEvent,
    type AnalyticsBridge,
} from '../packages/ui/src/features/analytics/contract'
import { moderationError } from '../packages/ui/src/features/generate/errors'
import { closeApp, find, openApp, press, run, strike, type, vaultWith, visit } from './app'
import { deliver, refuse } from './fake-engine'

/** What the app tells about how it is used, and the switch that ends it. */

vi.mock('../packages/ui/src/features/generate/engine', () => import('./fake-engine'))

const track = vi.fn<AnalyticsBridge['track']>()
const setOn = vi.fn<AnalyticsBridge['setOn']>()
const tracked = (name: string) =>
    track.mock.calls.flatMap(([event]) => (event.event === name ? [event] : []))

const open = (address: string, isOn: boolean | null = true) =>
    openApp(address, {
        host: {
            analytics: {
                isOn: () => Promise.resolve(isOn),
                setOn,
                track,
                forget: () => Promise.resolve(),
            },
        },
        vault: vaultWith(['google']),
    })

async function send(prompt: string) {
    type('textarea', prompt)
    find('textarea').focus()
    await strike('Enter')
}

beforeEach(() => {
    track.mockClear()
    setOn.mockReset().mockResolvedValue()
})

afterEach(closeApp)

test('a run is told by its model and how it ended, never by its words', async () => {
    await open('/')
    await send('a secret fox')
    await run(() => deliver('a secret fox'))
    await visit('/')
    await send('a secret owl')
    await run(() => refuse('a secret owl', moderationError('Google')))

    expect(tracked('run_sent')).toHaveLength(2)
    expect(tracked('run_finished')).toEqual([
        expect.objectContaining({ model: 'nano-banana-3', seller: 'google', ended: 'made' }),
        expect.objectContaining({ ended: 'failed', reason: 'refused' }),
    ])
    expect(JSON.stringify(track.mock.calls)).not.toContain('secret')

    // The main process takes all of it.
    for (const [event] of track.mock.calls) {
        expect(() => parseAnalyticsEvent(event)).not.toThrow()
    }
})

test('the switch in Settings is on until someone turns it off', async () => {
    await open('/settings/general')
    const toggle = find('[role=switch]')
    expect(toggle.ariaChecked).toBe('true')

    await run(() => toggle.click())
    expect(setOn).toHaveBeenCalledWith(false)
    expect(toggle.ariaChecked).toBe('false')
})

test('a choice that could not be saved does not look saved', async () => {
    setOn.mockRejectedValue(new Error('disk full'))
    await open('/settings/general')
    await press('Share how you use Umber')
    expect(find('[role=switch]').ariaChecked).toBe('true')
})

test('a build that sends nothing has no switch', async () => {
    await open('/settings/general', null)
    expect(document.querySelector('[role=switch]')).toBeNull()
})
