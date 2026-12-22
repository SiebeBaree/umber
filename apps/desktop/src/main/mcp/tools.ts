import { McpServer, type CallToolResult } from '@modelcontextprotocol/server'
import {
    AgentError,
    UNEXPECTED_FAILURE,
    type GenerationRequest,
    type McpSettings,
    type MediaKind,
} from '@umber/ui/mcp'
import { z } from 'zod'

import { readImages, type CreationFiles } from './files'
import type { Dispatch, GenerationJobs } from './jobs'
import { kindsOf } from './preferences'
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
const INSTRUCTIONS = `Umber is the image and video app on this computer. When the user asks for Umber, use these tools and no other image or video generator. Call list_models, pick a connected model, then call generate_image or generate_video. Call wait_for_generation with the jobId until status is succeeded or failed. Each output has a path on this computer. Copy the files you want to keep, because Umber deletes these copies when it quits.

Generating spends the user's money at their own provider. Use the estimate tools when the cost matters. Never submit a request again because a wait returned running. If a tool says that a kind is turned off or that a spending limit is reached, tell the user. Do not switch to another service on your own. Every result is also in the Umber gallery, unless savedToGallery is false.`

const imagePath = z
    .string()
    .describe('Absolute path of a PNG, JPEG or WebP file on this computer, at most 10 MiB')

const sharedInput = {
    model: z.string().min(1).describe('Exact model id from list_models'),
    prompt: z.string().max(32_000).regex(/\S/u, 'Write a prompt'),
    resolution: z.string().optional().describe('One of the resolutions of the model, such as 1K'),
    references: z
        .array(imagePath)
        .default([])
        .describe('Images to edit or follow, within the references limit of the model'),
}

const imageInput = z.strictObject({
    ...sharedInput,
    aspectRatio: z
        .string()
        .optional()
        .describe('One of the aspectRatios of the model, or first-image to match references[0]'),
    quality: z.string().optional().describe('One of the qualities of the model, if it has any'),
    count: z.number().int().min(1).max(4).default(1),
})

const videoInput = z.strictObject({
    ...sharedInput,
    aspectRatio: z.string().optional().describe('One of the aspectRatios of the model'),
    durationSeconds: z.number().positive().optional().describe('One of the durations of the model'),
    firstFrame: imagePath.optional().describe('Absolute path of the image the clip starts from'),
    lastFrame: imagePath
        .optional()
        .describe('Absolute path of the image the clip ends on. Needs firstFrame.'),
})

async function imageRequest(input: z.output<typeof imageInput>): Promise<GenerationRequest> {
    return { ...input, kind: 'image', references: await readImages(input.references) }
}

async function videoRequest({
    firstFrame,
    lastFrame,
    references,
    ...input
}: z.output<typeof videoInput>): Promise<GenerationRequest> {
    // The frames are read with the references, so one size limit covers them all.
    const frames = [firstFrame, lastFrame].filter((path) => path !== undefined)
    const images = await readImages([...frames, ...references])
    return {
        ...input,
        kind: 'video',
        firstFrame: firstFrame === undefined ? undefined : images[0],
        lastFrame: lastFrame === undefined ? undefined : images[frames.length - 1],
        references: images.slice(frames.length),
    }
}

/** Turns a tool's value into JSON text, and its failure into a message the agent can act on. */
function answering<Input>(work: (input: Input) => Promise<unknown>) {
    return async (input: Input): Promise<CallToolResult> => {
        try {
            return { content: [{ type: 'text', text: JSON.stringify(await work(input)) }] }
        } catch (error: unknown) {
            const text = error instanceof AgentError ? error.message : UNEXPECTED_FAILURE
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
    const requireAllowed = (kind: MediaKind) => {
        if (!kindsOf(settings().access).includes(kind))
            throw new AgentError(
                `The user has ${kind}s turned off for agents. Ask them to allow ${kind}s under MCP in Umber Settings.`,
            )
    }
    return {
        models: async (kind: MediaKind) => {
            requireAllowed(kind)
            return await dispatch('models', kind)
        },
        estimate: async (kind: MediaKind, load: () => Promise<GenerationRequest>) => {
            requireAllowed(kind)
            const estimate = await dispatch('estimate', await load())
            return { ...estimate, limits: ledger.remaining(settings().limits) }
        },
        generate: async (kind: MediaKind, load: () => Promise<GenerationRequest>) => {
            requireAllowed(kind)
            return jobs.submit(await load())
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

function registerGeneration(server: McpServer, { estimate, generate }: Actions): void {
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
        'generate_image',
        {
            title: 'Generate an Umber image',
            description:
                "Generate or edit images with Umber, paid through the user's own provider key. Returns a jobId at once. Pass it to wait_for_generation to get the files.",
            inputSchema: imageInput,
            annotations: SPENDS_MONEY,
        },
        answering((input) => generate('image', () => imageRequest(input))),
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
    server.registerTool(
        'generate_video',
        {
            title: 'Generate an Umber video',
            description:
                "Generate one video clip with Umber from a prompt, frames or reference images, paid through the user's own provider key. Returns a jobId at once. Pass it to wait_for_generation, which can take several calls because clips take minutes.",
            inputSchema: videoInput,
            annotations: SPENDS_MONEY,
        },
        answering((input) => generate('video', () => videoRequest(input))),
    )
}

function registerReading(server: McpServer, { creation, models, wait }: Actions): void {
    server.registerTool(
        'list_models',
        {
            title: 'List Umber models',
            description:
                'List the image or video models in Umber. The connected ones can be used now, and come with their exact ids and the values each setting accepts. For a notConnected model, the user first adds a key for its provider in Umber Settings.',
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
                'Wait up to 45 seconds for an Umber job. If status is still running, call this again with the same jobId. Once it succeeded, each output has the path of its file. Check failures, because fewer outputs than requested can arrive.',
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
    registerGeneration(server, available)
    return server
}
