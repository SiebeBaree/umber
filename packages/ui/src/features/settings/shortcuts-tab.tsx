import { Column, Group } from './rows'

interface ShortcutGroup {
    readonly title: string
    /** What it does, and the keys as a Mac writes them. */
    readonly shortcuts: readonly (readonly [does: string, keys: string])[]
}

/**
 * Every shortcut in the app. Each is wired up next to the state it drives: the
 * way around in the shell, the bar's in the bar, a picture's on its page. One
 * that changes there changes here.
 */
const GROUPS: readonly ShortcutGroup[] = [
    {
        title: 'Create',
        shortcuts: [
            ['Go to the bar', '/'],
            ['Previous prompt', '↑'],
            ['Make', '↵'],
            ['New line', '⇧↵'],
            ['Compare models', '⌘ click'],
            ['Picture or video', '⇧⌘M'],
        ],
    },
    {
        title: 'Picture',
        shortcuts: [
            ['Next and previous', '← →'],
            ['Versions', '↑ ↓'],
            ['Pick a picture', '1 to 4'],
            ['Favourite', '⌘D'],
            ['Full window', 'Space'],
            ['Delete', '⌫'],
        ],
    },
    {
        title: 'Gallery',
        shortcuts: [
            ['Search', '/'],
            ['Select all', '⌘A'],
            ['Delete', '⌫'],
            ['Undo delete', '⌘Z'],
        ],
    },
    {
        title: 'Anywhere',
        shortcuts: [
            ['New', '⌘1'],
            ['Gallery', '⌘2'],
            ['Settings', '⌘,'],
            ['One step back', 'Esc'],
        ],
    },
]

const IS_MAC = /mac/iu.test(navigator.platform)

/** "⇧⌘M", or "Ctrl+Shift+M" where the keys have names instead of signs. */
function keysHere(keys: string): string {
    return IS_MAC
        ? keys
        : keys
              .replace('⇧⌘', 'Ctrl+Shift+')
              .replace('⇧', 'Shift+')
              .replace(/⌘ ?/u, 'Ctrl+')
              .replace('⌫', 'Backspace')
              .replace('↵', 'Enter')
}

export function ShortcutsTab() {
    return (
        <Column isWide>
            <div className="-mt-5.5 grid grid-cols-2 gap-x-14">
                {GROUPS.map(({ shortcuts, title }) => (
                    <Group key={title} title={title}>
                        <dl>
                            {shortcuts.map(([does, keys]) => (
                                <div
                                    className="flex min-h-10.5 items-center justify-between gap-4 border-b border-line"
                                    key={does}
                                >
                                    <dt>{does}</dt>
                                    <dd className="text-soft">{keysHere(keys)}</dd>
                                </div>
                            ))}
                        </dl>
                    </Group>
                ))}
            </div>
        </Column>
    )
}
