import { join } from 'node:path'

import type { McpReply, McpStatus } from '@umber/ui/mcp'
import { app, BrowserWindow, ipcMain } from 'electron'

import { MCP_CHANNELS } from '../../shared/mcp'
import { rendererOnly } from '../ipc-guard'
import { connectAgentApp, disconnectAgentApp, listAgentApps } from './agent-apps'
import { openController } from './controller'
import { CreationFiles } from './files'
import { questionNotice } from './question-notice'
import { McpRenderer } from './renderer'

function tellWindows(status: McpStatus) {
    for (const window of BrowserWindow.getAllWindows())
        window.webContents.send(MCP_CHANNELS.changed, status)
}

export async function registerMcpIpc() {
    const files = new CreationFiles(join(app.getPath('userData'), 'agent-files'))
    // A second Umber on this profile cannot get the port, so it never has files of
    // its own here. It leaves the folder to the one agents are using.
    const ownsFiles = app.requestSingleInstanceLock()
    if (ownsFiles) files.clear()
    const renderer = new McpRenderer()
    const controller = await openController(app.getPath('userData'), {
        version: app.getVersion(),
        files,
        dispatch: renderer.dispatch,
        changed: (status) => {
            tellWindows(status)
            noticeQuestion()
        },
    })
    const noticeQuestion = questionNotice(() => controller.status().question)
    ipcMain.handle(MCP_CHANNELS.status, rendererOnly(controller.status))
    ipcMain.handle(MCP_CHANNELS.update, rendererOnly(controller.update))
    ipcMain.handle(MCP_CHANNELS.reset, rendererOnly(controller.reset))
    ipcMain.handle(MCP_CHANNELS.answer, rendererOnly(controller.answer))
    ipcMain.handle(MCP_CHANNELS.apps, rendererOnly(listAgentApps))
    ipcMain.handle(MCP_CHANNELS.connect, rendererOnly(connectAgentApp))
    ipcMain.handle(MCP_CHANNELS.disconnect, rendererOnly(disconnectAgentApp))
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
        void controller.stop()
        if (ownsFiles) files.clear()
    })
    return { keepWindow: () => controller.status().enabled || controller.busy }
}
