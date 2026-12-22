import { Menu, shell, type MenuItemConstructorOptions } from 'electron'

/** Reloading drops every run in flight, so only a development build offers it. */
const DEVELOPER_ITEMS: readonly MenuItemConstructorOptions[] = [
    { role: 'reload' },
    { role: 'forceReload' },
    { role: 'toggleDevTools' },
    { type: 'separator' },
]

function link(label: string, url: string): MenuItemConstructorOptions {
    return {
        label,
        click: () => {
            void shell.openExternal(url)
        },
    }
}

/** The menus people expect of any app, in place of Electron's own. */
export function installMenu({ isDev }: { readonly isDev: boolean }): void {
    Menu.setApplicationMenu(
        Menu.buildFromTemplate([
            ...(process.platform === 'darwin' ? [{ role: 'appMenu' as const }] : []),
            { role: 'fileMenu' },
            { role: 'editMenu' },
            {
                label: 'View',
                submenu: [
                    ...(isDev ? DEVELOPER_ITEMS : []),
                    { role: 'resetZoom' },
                    { role: 'zoomIn' },
                    { role: 'zoomOut' },
                    { type: 'separator' },
                    { role: 'togglefullscreen' },
                ],
            },
            { role: 'windowMenu' },
            {
                role: 'help',
                submenu: [
                    link('Umber Website', 'https://umber.cc'),
                    link('Report a Problem', 'https://github.com/SiebeBaree/umber/issues'),
                ],
            },
        ]),
    )
}
