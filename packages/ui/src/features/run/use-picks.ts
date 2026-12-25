import { useShortcut, type Shortcut } from '../../lib/use-shortcut'

const PICKS: readonly [Shortcut, Shortcut, Shortcut, Shortcut] = [
    { key: '1' },
    { key: '2' },
    { key: '3' },
    { key: '4' },
]

/** The digits, each for one of the results of a run. */
export function usePicks(pick: (at: number) => void, enabled = true): void {
    useShortcut(PICKS[0], () => pick(0), enabled)
    useShortcut(PICKS[1], () => pick(1), enabled)
    useShortcut(PICKS[2], () => pick(2), enabled)
    useShortcut(PICKS[3], () => pick(3), enabled)
}
