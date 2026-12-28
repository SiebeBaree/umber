const IS_MAC = /mac/iu.test(navigator.platform)

/** Keys written as on a Mac, the way this computer has them: "⇧⌘M" or "Ctrl+Shift+M". */
export function keysHere(keys: string): string {
    return IS_MAC
        ? keys
        : keys
              .replace('⇧⌘', 'Ctrl+Shift+')
              .replace('⇧', 'Shift+')
              .replace(/⌘ ?/u, 'Ctrl+')
              .replace('⌫', 'Backspace')
              .replace('↵', 'Enter')
}
