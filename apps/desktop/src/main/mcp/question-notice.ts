import type { SpendQuestion } from '@umber/ui/mcp'
import { BrowserWindow, Notification } from 'electron'

/** Long enough for an agent to send the rest of a batch, so the notice names the full amount. */
const SETTLE = 1000

function showWindow() {
    const [window] = BrowserWindow.getAllWindows()
    window?.show()
    window?.focus()
}

/**
 * Says in a system notification that an agent waits for an answer. The person is
 * usually looking at that agent rather than at Umber, and no answer means no.
 * Call the result whenever the question may have changed.
 */
export function questionNotice(current: () => SpendQuestion | null) {
    let asked: string | undefined
    let shown: Notification | undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    const show = () => {
        const question = current()
        if (question === null || BrowserWindow.getFocusedWindow() !== null) return
        shown = new Notification({ title: question.title, body: question.detail })
        shown.on('click', showWindow)
        shown.show()
    }
    return () => {
        const first = current()?.jobs[0]
        if (first === asked) return
        asked = first
        clearTimeout(timer)
        shown?.close()
        if (first !== undefined) timer = setTimeout(show, SETTLE)
    }
}
