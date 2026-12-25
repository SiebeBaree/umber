import { afterEach, expect, test } from 'vitest'

import { closeApp, find, openApp } from './app'

/**
 * The app mounts and paints its first page. The desktop shell renders this same
 * component and nothing else, so if this passes, the app runs.
 */

afterEach(closeApp)

test('the app opens on New, ready to type', async () => {
    await openApp()

    expect(document.body.textContent).toContain('What will you create today?')
    expect(document.activeElement).toBe(find('textarea'))
})
