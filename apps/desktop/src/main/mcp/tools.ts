import { McpServer, type CallToolResult, type ServerContext } from '@modelcontextprotocol/server'
import { AgentError, type GenerationRequest, type McpSettings, type MediaKind } from '@umber/ui/mcp'
import { z } from 'zod'

import { agentName } from './agent-name'
import type { CreationFiles } from './files'
import {
    compareInput,
    compareRequests,
    imageInput,
    imageRequest,
    newImageInput,
    newVideoInput,
    videoInput,
    videoRequest,
} from './inputs'
import type { GenerationJobs, Submission } from './jobs'
import type { Dispatch } from './make'
import { kindsOf, requireAllowed } from './preferences'
import type { SpendLedger } from './spend'

export interface ToolsOptions {
    readonly version: string
    readonly dispatch: Dispatch
    readonly jobs: GenerationJobs
    readonly ledger: SpendLedger
    readonly files: CreationFiles
    /** Read per call, so a settings change applies to the very next one. */
    readonly settings: () => McpSettings
}

/** Codex shows its model the first 512 characters, so those have to stand on their own. */
const INSTRUCTIONS = `Umber is the image and video app on this computer. When the user asks for Umber, use these tools and no other image or video generator. Call list_models, pick a connected model, then call generate_image or generate_video. Call wait_for_generation with the jobId until status is succeeded or failed. Pass saveTo to put the files in the user's project. Without it, copy the files you want to keep, because Umber deletes its own copies when it quits.

Generating spends the user's money at their own provider. Use the estimate tools when the cost matters. Jobs that cannot run yet stay queued. When the jobs you have open cost more than $1 together, Umber asks the user first, and they stay queued until the user answers in Umber. Never submit a request again because a wait returned queued or running. If a tool says that a kind is turned off, that a spending limit is reached or that the user said no, tell the user. Do not switch to another service on your own. Every result is also in the Umber gallery, unless savedToGallery is false.`

/** Turns a tool's value into JSON text, and its failure into a message the agent can act on. */
function answering<Input>(work: (input: Input, context: ServerContext) => Promise<unknown>) {
    return async (input: Input, context: ServerContext): Promise<CallToolResult> => {
        try {
            return {
                content: [{ type: 'text', text: JSON.stringify(await work(input, context)) }],
            }
        } catch (error: unknown) {
            const text =
                error instanceof AgentError
                    ? error.message
                    : 'Umber could not complete this request.'
            return { isError: true, content: [{ type: 'text', text }] }
        }
    }
}

const READ_ONLY = { readOnlyHint: true, openWorldHint: false }
const SPENDS_MONEY = {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: true,
}

/** What the tools do once their arguments are valid, behind the user's access setting. */
function actions({ dispatch, files, jobs, ledger, settings }: ToolsOptions) {
    return {
        models: async (kind: MediaKind) => {
            requireAllowed(settings(), kind)
            return await dispatch('models', kind)
        },
        estimate: async (kind: MediaKind, load: () => Promise<GenerationRequest>) => {
            requireAllowed(settings(), kind)
            const estimate = await dispatch('estimate', await load())
            return { ...estimate, limits: ledger.remaining(settings().limits) }
        },
        generate: async (
            from: Omit<Submission, 'requests'>,
            load: () => Promise<Submission['requests']>,
        ) => {
            requireAllowed(settings(), from.kind)
            return jobs.submit({ ...from, requests: await load() })
        },
        wait: (jobId: string) => jobs.wait(jobId),
        creation: async (id: string) => {
            const { details, file } = await dispatch('creation', {
                id,
                kinds: kindsOf(settings().access),
            })
            return { ...details, ...(await files.save(file)) }
        },
    }
}

type Actions = ReturnType<typeof actions>

function registerEstimates(server: McpServer, { estimate }: Actions): void {
    server.registerTool(
        'estimate_image',
        {
            title: 'Estimate an Umber image',
            description:
                "Get the estimated cost in USD of an image request in Umber, and what is left of the user's spending limits. Checks the settings too. Free, contacts no provider.",
            inputSchema: imageInput,
            annotations: READ_ONLY,
        },
        answering((input) => estimate('image', () => imageRequest(input))),
    )
    server.registerTool(
        'estimate_video',
        {
            title: 'Estimate an Umber video',
            description:
                "Get the estimated cost in USD of a video request in Umber, and what is left of the user's spending limits. Checks the settings too. Free, contacts no provider.",
            inputSchema: videoInput,
            annotations: READ_ONLY,
        },
        answering((input) => estimate('video', () => videoRequest(input))),
    )
}

function registerGeneration(server: McpServer, { generate }: Actions): void {
    const agentOf = ({ http }: ServerContext) =>
        agentName(server.server.getClientVersion(), http?.req?.headers.get('user-agent'))
    server.registerTool(
        'generate_image',
        {
            title: 'Generate an Umber image',
            description:
                "Generate or edit images with Umber, paid through the user's own provider key. Returns a jobId at once. Pass it to wait_for_generation to get the files.",
            inputSchema: newImageInput,
            annotations: SPENDS_MONEY,
        },
        answering(({ saveTo, ...input }, context) =>
            generate({ agent: agentOf(context), kind: 'image', saveTo }, async () => [
                await imageRequest(input),
            ]),
        ),
    )
    server.registerTool(
        'generate_video',
        {
            title: 'Generate an Umber video',
            description:
                "Generate one video clip with Umber from a prompt, frames or reference images, paid through the user's own provider key. Returns a jobId at once. Pass it to wait_for_generation, which can take several calls because clips take minutes.",
            inputSchema: newVideoInput,
            annotations: SPENDS_MONEY,
        },
        answering(({ saveTo, ...input }, context) =>
            generate({ agent: agentOf(context), kind: 'video', saveTo }, async () => [
                await videoRequest(input),
            ]),
        ),
    )
    server.registerTool(
        'compare',
        {
            title: 'Compare Umber image models',
            description:
                "Make one image of the same prompt with two to four image models, so the user can pick the model they like. Umber shows the images side by side. This is one job with one total price, paid through the user's own provider keys. Returns a jobId at once. Pass it to wait_for_generation, which gives one entry in results per model.",
            inputSchema: compareInput,
            annotations: SPENDS_MONEY,
        },
        answering((input, context) =>
            generate({ agent: agentOf(context), kind: 'image' }, () => compareRequests(input)),
        ),
    )
}

function registerReading(server: McpServer, { creation, models, wait }: Actions): void {
    server.registerTool(
        'list_models',
        {
            title: 'List Umber models',
            description:
                'List the image or video models in Umber. The connected ones can be used now, and come with their exact ids, the values each setting accepts and defaultPrice, which is the estimated cost in USD of one image or one second of video with the defaults. bestFor says what a model is recommended for. For a notConnected model, the user first adds a key for its provider in Umber Settings.',
            inputSchema: z.strictObject({ kind: z.enum(['image', 'video']) }),
            annotations: READ_ONLY,
        },
        answering(({ kind }) => models(kind)),
    )
    server.registerTool(
        'wait_for_generation',
        {
            title: 'Wait for an Umber generation',
            description:
                'Wait up to 45 seconds for an Umber job. If status is still queued or running, call this again with the same jobId. A note on a queued job says what it is waiting for. Once it succeeded, each output has the path of its file. Check failures, because fewer outputs than requested can arrive.',
            inputSchema: z.strictObject({ jobId: z.string().min(1) }),
            annotations: READ_ONLY,
        },
        answering(({ jobId }) => wait(jobId)),
    )
    server.registerTool(
        'get_creation',
        {
            title: 'Get an Umber creation',
            description:
                'Get the details of an image or clip in the Umber gallery by its output id, with a fresh copy of the file at path.',
            inputSchema: z.strictObject({ id: z.string().min(1) }),
            annotations: READ_ONLY,
        },
        answering(({ id }) => creation(id)),
    )
}

/**
 * Umber's tools. Both kinds stay listed when one is turned off, because an
 * agent that finds no video tool reaches for another service, while an agent
 * that is told why can ask the user.
 */
export function createTools(options: ToolsOptions): McpServer {
    const server = new McpServer(
        { name: 'umber', title: 'Umber', version: options.version },
        { instructions: INSTRUCTIONS },
    )
    const available = actions(options)
    registerReading(server, available)
    registerEstimates(server, available)
    registerGeneration(server, available)
    return server
}
