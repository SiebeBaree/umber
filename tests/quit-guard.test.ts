// @vitest-environment node
import { beforeEach, expect, test, vi } from 'vitest'

import { quitGuard } from '../apps/desktop/src/main/quit-guard'

const { ask } = vi.hoisted(() => ({
    ask: vi.fn<(options: { message: string }) => Promise<{ response: number }>>(),
}))
vi.mock('../apps/desktop/node_modules/electron', () => ({ dialog: { showMessageBox: ask } }))

const KEEP = { response: 0 }
const QUIT = { response: 1 }

beforeEach(() => {
    ask.mockReset()
    quitGuard.report(0)
})

test('nothing at risk leaves at once, without a question', () => {
    const leave = vi.fn()
    quitGuard.before(leave)
    expect(leave).toHaveBeenCalledOnce()
    expect(ask).not.toHaveBeenCalled()
})

test('runs at risk hold the quit until someone says so, and then it goes through', async () => {
    ask.mockResolvedValueOnce(KEEP).mockResolvedValueOnce(QUIT)
    const leave = vi.fn()
    quitGuard.report(2)
    quitGuard.before(leave)
    await vi.waitFor(() => {
        expect(ask).toHaveBeenCalledOnce()
    })
    expect(ask).toHaveBeenCalledWith(
        expect.objectContaining({
            message: '2 runs are not in your gallery yet. Quit and lose them?',
            buttons: ['Stay', 'Quit'],
            defaultId: 0,
            cancelId: 0,
        }),
    )
    expect(leave).not.toHaveBeenCalled()
    expect(quitGuard.holds).toBe(true)

    quitGuard.report(1)
    quitGuard.before(leave)
    await vi.waitFor(() => {
        expect(leave).toHaveBeenCalledOnce()
    })
    expect(ask).toHaveBeenLastCalledWith(
        expect.objectContaining({ message: '1 run is not in your gallery yet. Quit and lose it?' }),
    )
    // The quit that follows must not run into the same question.
    expect(quitGuard.holds).toBe(false)
})

test('a run started after a yes is asked about again', async () => {
    ask.mockResolvedValue(QUIT)
    const leave = vi.fn()
    quitGuard.report(1)
    quitGuard.before(leave)
    await vi.waitFor(() => {
        expect(leave).toHaveBeenCalledOnce()
    })
    // An agent can start one while Umber is still leaving.
    quitGuard.report(2)
    expect(quitGuard.holds).toBe(true)
})

test('pressing quit twice asks once', () => {
    ask.mockReturnValue(new Promise(() => {}))
    quitGuard.report(1)
    quitGuard.before(vi.fn())
    quitGuard.before(vi.fn())
    expect(ask).toHaveBeenCalledOnce()
})
