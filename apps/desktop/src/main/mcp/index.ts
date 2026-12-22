import { join } from 'node:path'

import type { McpReply } from '@umber/ui/mcp'
import { app, BrowserWindow, ipcMain } from 'electron'

import { MCP_CHANNELS } from '../../shared/mcp'
import { rendererOnly } from '../ipc-guard'
import { McpController } from './controller'
import { CreationFiles } from './files'
import { readSettings } from './preferences'
import { McpRenderer } from './renderer'
import { SpendLedger } from './spend'

export async function registerMcpIpc() {
    // Both files keep the names they had when agents used an HTTP API, so the
    // access, limits and recorded spend a user already has carry over.
    const path = join(app.getPath('userData'), 'local-api.json')
    const ledger = await SpendLedger.open(join(app.getPath('userData'), 'local-api-spend.json'))
    const files = new CreationFiles(join(app.getPath('userData'), 'agent-files'))
    // A second Umber on this profile cannot get the port, so it never has files of
    // its own here. It leaves the folder to the one agents are using.
    const ownsFiles = app.requestSingleInstanceLock()
    if (ownsFiles) files.clear()
    const renderer = new McpRenderer()
    const controller = new McpController(path, await readSettings(path), {
        version: app.getVersion(),
        ledger,
        files,
        dispatch: renderer.dispatch,
        changed: (status) => {
            for (const window of BrowserWindow.getAllWindows())
                window.webContents.send(MCP_CHANNELS.changed, status)
        },
    })
    ipcMain.handle(MCP_CHANNELS.status, rendererOnly(controller.status))
    ipcMain.handle(MCP_CHANNELS.update, rendererOnly(controller.update))
    ipcMain.handle(MCP_CHANNELS.reset, rendererOnly(controller.reset))
    ipcMain.handle(MCP_CHANNELS.ready, (event, ready: unknown) =>
        rendererOnly(() => {
            if (ready === true) {
                renderer.ready(event.sender)
                return controller.ready()
            }
            renderer.disconnect()
            return controller.status()
        })(event),
    )
    ipcMain.handle(MCP_CHANNELS.response, (event, id: string, reply: McpReply) =>
        rendererOnly(() => {
            renderer.respond(id, reply, event.sender)
        })(event),
    )
    // Not before-quit, which also fires for a quit that is then called off.
    app.on('will-quit', () => {
        renderer.disconnect()
        void controller.stop()
        if (ownsFiles) files.clear()
    })
    return { keepWindow: () => controller.status().enabled || controller.busy }
}
