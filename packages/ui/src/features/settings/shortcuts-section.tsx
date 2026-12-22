import { Keyboard } from 'lucide-react'

import { Button } from '../../components/ui/button'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '../../components/ui/dialog'

/**
 * Every shortcut in the app, behind one button. Each is wired up next to the
 * state it drives: navigation in the app shell, the composer's in the composer,
 * the gallery's in the gallery and a picture's in the viewer. One that changes
 * there changes here.
 */

interface ShortcutGroup {
    readonly title: string
    /** What it does, and the keys as a Mac writes them. */
    readonly shortcuts: readonly (readonly [does: string, keys: string])[]
}

const SHORTCUT_GROUPS: readonly ShortcutGroup[] = [
    {
        title: 'Create',
        shortcuts: [
            ['Go to the prompt', '/'],
            ['Previous prompt', '↑'],
            ['Send', '⌘↵'],
            ['Choose a model', '⌘P'],
            ['Compare models', '⌘ click'],
            ['Switch image and video', '⇧⌘M'],
            ['Clear finished runs', '⇧⌘⌫'],
        ],
    },
    {
        title: 'Gallery',
        shortcuts: [
            ['Search', '/ or ⌘F'],
            ['Open or play', 'Space'],
            ['Delete', '⌘⌫'],
            ['Undo delete', '⌘Z'],
            ['Select all', '⌘A'],
            ['Clear selection', 'Esc'],
        ],
    },
    {
        title: 'Picture',
        shortcuts: [
            ['Previous and next', '← →'],
            ['Versions', '↑ ↓'],
            ['Compared results', '1 to 4'],
            ['See the original', 'hold M'],
            ['Favourite', 'F'],
            ['Reuse', 'R'],
            ['Edit', 'E'],
            ['Use this video frame', 'S'],
            ['Play or pause', 'Space'],
        ],
    },
    {
        title: 'Anywhere',
        shortcuts: [
            ['Create', '⌘1'],
            ['Gallery', '⌘2'],
            ['Templates', '⌘3'],
            ['Settings', '⌘,'],
        ],
    },
]

const ON_A_MAC = /mac/iu.test(navigator.platform)

/** "⇧⌘M", or "Ctrl+Shift+M" where the keys have names instead of signs. */
function keysHere(keys: string): string {
    return ON_A_MAC
        ? keys
        : keys
              .replace('⇧⌘', 'Ctrl+Shift+')
              .replace(/⌘ ?/u, 'Ctrl+')
              .replace('⌫', 'Backspace')
              .replace('↵', 'Enter')
}

function Group({ shortcuts, title }: ShortcutGroup) {
    return (
        <div className="mb-6 break-inside-avoid">
            <h3 className="pb-1 text-sm font-semibold">{title}</h3>
            <dl>
                {shortcuts.map(([does, keys]) => (
                    <div
                        className="flex items-baseline justify-between gap-4 py-1 text-sm"
                        key={does}
                    >
                        <dt>{does}</dt>
                        <dd className="whitespace-nowrap text-muted">{keysHere(keys)}</dd>
                    </div>
                ))}
            </dl>
        </div>
    )
}

export function ShortcutsSection() {
    return (
        <section aria-labelledby="settings-shortcuts" className="glass rounded-3xl p-6">
            <div className="flex items-center justify-between gap-4">
                <h2 className="font-semibold" id="settings-shortcuts">
                    Keyboard shortcuts
                </h2>

                <Dialog>
                    <DialogTrigger asChild>
                        <Button size="sm" variant="glass">
                            <Keyboard aria-hidden />
                            View
                        </Button>
                    </DialogTrigger>
                    <DialogContent aria-describedby={undefined} className="max-w-[38rem]">
                        <DialogTitle>Keyboard shortcuts</DialogTitle>

                        <div className="mt-5 min-h-0 flex-1 columns-2 gap-x-12 overflow-y-auto">
                            {SHORTCUT_GROUPS.map((group) => (
                                <Group key={group.title} {...group} />
                            ))}
                        </div>
                    </DialogContent>
                </Dialog>
            </div>
        </section>
    )
}
