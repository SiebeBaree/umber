import { PROVIDERS, type ProviderId } from '../create/catalog'

/**
 * Everything the app knows about connecting a provider: the model catalog says
 * what each vendor's models can *do*, this file says what Umber has to *ask the
 * user for* before it may call them. That is one API key, and for a few vendors
 * something besides it.
 */

interface FieldBase {
    readonly id: string
    readonly label: string
    /** One line for anything the label cannot carry alone. */
    readonly hint?: string
}

interface Option {
    readonly value: string
    readonly label: string
}

/** Something a provider wants to know besides the key. */
export type CredentialField =
    /** A plain identifier, like an account or group id. */
    | (FieldBase & { readonly kind: 'text'; readonly placeholder: string })
    /** A small closed choice, like which regional endpoint a key belongs to. */
    | (FieldBase & { readonly kind: 'choice'; readonly options: readonly [Option, ...Option[]] })

/**
 * One thing to do in the provider's console before the key will work. Some
 * vendors need more than "create a key", like verification, prepaid billing or
 * activating a model, and hiding those would just move the failure to the first
 * generation.
 */
interface SetupStep {
    readonly title: string
    /** One line on what to do there, or why the step exists. */
    readonly detail: string
}

export interface KeyProvider {
    readonly id: ProviderId
    readonly name: string
    /** What connecting this provider switches on, in model names the user knows. */
    readonly unlocks: string
    /** Where the keys come from, opened in the system browser. */
    readonly consoleUrl: string
    /**
     * Everything to do there before pasting, in order. For a provider without its
     * own list that is creating a key.
     */
    readonly setup?: readonly [SetupStep, ...SetupStep[]]
    readonly more?: readonly CredentialField[]
    /** What else to know before pasting. */
    readonly note?: string
    /** Credit this provider gives away, and the page that says how to get it. */
    readonly freeCredit?: { readonly words: string; readonly url: string }
    /**
     * How this provider's keys begin, where that says it is a key. It keeps one
     * that was pasted where the words go from being sent as a prompt.
     */
    readonly keyStarts?: readonly string[]
}

/** What the key itself is called among the credentials. */
export const API_KEY = 'apiKey'

export const KEY_PROVIDERS: readonly KeyProvider[] = [
    {
        id: 'openrouter',
        name: PROVIDERS.openrouter.name,
        unlocks: 'Most models with one key',
        consoleUrl: 'https://openrouter.ai/settings/keys',
        setup: [
            {
                title: 'Add credit',
                detail: 'Your credit pays for every model you run through OpenRouter.',
            },
            {
                title: 'Create an API key',
                detail: 'Copy the key as soon as it appears. OpenRouter shows it only once.',
            },
        ],
        keyStarts: ['sk-or-'],
    },
    {
        id: 'google',
        name: PROVIDERS.google.name,
        unlocks: 'Nano Banana and Omni Flash',
        consoleUrl: 'https://aistudio.google.com/apikey',
        setup: [
            {
                title: 'Create an API key',
                detail: 'A new key can take a minute to start working.',
            },
            {
                title: 'Turn on billing',
                detail: 'Without it Google makes no pictures or video.',
            },
        ],
        keyStarts: ['AQ.', 'AIza'],
    },
    {
        id: 'openai',
        name: PROVIDERS.openai.name,
        unlocks: 'GPT Image',
        consoleUrl: 'https://platform.openai.com/api-keys',
        setup: [
            {
                title: 'Create an API key',
                detail: 'Copy the key as soon as it appears. OpenAI shows it only once.',
            },
            {
                title: 'Verify your organisation',
                detail: 'GPT Image stays hidden without it. It takes a few minutes and a photo ID.',
            },
            {
                title: 'Add billing credit',
                detail: 'API usage is prepaid. $5 goes a long way.',
            },
        ],
        freeCredit: {
            words: 'With ChatGPT Pro or Business you can claim free API credit every month. It pays for GPT Image too.',
            url: 'https://developers.openai.com/api/docs/guides/chatgpt-api-credits',
        },
        keyStarts: ['sk-proj-', 'sk-svcacct-'],
    },
    {
        id: 'blackForestLabs',
        name: PROVIDERS.blackForestLabs.name,
        unlocks: 'FLUX pictures, FLUX.3 Video and FLUX 3.1 Video',
        consoleUrl: 'https://dashboard.bfl.ai',
        setup: [
            {
                title: 'Create an API key',
                detail: 'Copy the key as soon as it appears. BFL shows it only once.',
            },
            {
                title: 'Add credits',
                detail: 'API usage is prepaid. Credits are bought in the same dashboard.',
            },
        ],
    },
    {
        id: 'ideogram',
        name: PROVIDERS.ideogram.name,
        unlocks: 'Ideogram 4.6, 4.5, 4.0 and V3',
        consoleUrl: 'https://ideogram.ai/manage-api',
    },
    {
        id: 'recraft',
        name: PROVIDERS.recraft.name,
        unlocks: 'Recraft pictures',
        consoleUrl: 'https://app.recraft.ai/profile/api',
        setup: [
            {
                title: 'Buy API units',
                detail: 'Recraft only issues a key once the account has a positive API unit balance.',
            },
            {
                title: 'Create an API key',
                detail: 'Keys live under the API tab of your Recraft profile.',
            },
        ],
    },
    {
        id: 'runway',
        name: PROVIDERS.runway.name,
        unlocks: 'Gen-4.5, Kling, Hailuo, PixVerse and Ideogram',
        setup: [
            {
                title: 'Create an API key',
                detail: 'Keys live in the developer portal, separate from the Runway app.',
            },
            {
                title: 'Buy API credits',
                detail: 'API credits are prepaid and separate from a Runway app subscription.',
            },
        ],
        consoleUrl: 'https://dev.runwayml.com',
        keyStarts: ['key_'],
    },
    {
        id: 'kuaishou',
        name: PROVIDERS.kuaishou.name,
        unlocks: 'Kling video and Kling Image',
        consoleUrl: 'https://kling.ai/dev',
        setup: [
            {
                title: 'Create an API key',
                detail: 'Kling API 2.0 uses a single API key, shown only once when created.',
            },
            {
                title: 'Buy a resource package',
                detail: 'Calls fail until the account holds an image or video package. There is a trial package.',
            },
        ],
        // Connections made before API 2.0 stored an access/secret key pair;
        // those keep working for the older models, but Kling 3.0 and newer need a key.
        note: 'Kling 3.0 and newer only answer to an API key, not the older access/secret key pair.',
    },
    {
        id: 'bytedance',
        name: PROVIDERS.bytedance.name,
        unlocks: 'Seedream pictures and Seedance video',

        consoleUrl: 'https://console.byteplus.com/ark',
        setup: [
            {
                title: 'Create an API key',
                detail: 'Keys are made in the ModelArk console.',
            },
            {
                title: 'Activate the models',
                detail: 'ModelArk gates each model separately. Activate Seedream and Seedance before generating.',
            },
        ],
        note: 'Seedance 2.x also needs a balance over $30 or a Seedance resource pack.',
    },
    {
        id: 'alibaba',
        name: PROVIDERS.alibaba.name,
        unlocks: 'Qwen Image and Wan video',
        consoleUrl: 'https://modelstudio.console.alibabacloud.com',
        setup: [
            {
                title: 'Activate Model Studio',
                detail: 'The service has to be activated once on the account before any key works.',
            },
            {
                title: 'Create an API key',
                detail: 'Keys belong to the region they were made in, so Umber asks for that too.',
            },
        ],
        more: [
            {
                kind: 'text',
                id: 'workspaceId',
                label: 'Workspace ID',
                placeholder: 'Your Model Studio workspace ID',
                hint: 'Required for Wan 3.0 and Wan 2.7 Image. Find it in the Model Studio console.',
            },
            {
                kind: 'choice',
                id: 'region',
                label: 'Key region',
                options: [
                    { value: 'international', label: 'International' },
                    { value: 'china', label: 'Mainland China' },
                ],
                hint: 'Model Studio keys are region-locked, so pick where yours was created.',
            },
        ],
    },
    {
        id: 'minimax',
        name: PROVIDERS.minimax.name,
        unlocks: 'MiniMax H3 pictures and video',
        consoleUrl: 'https://platform.minimax.io/user-center/basic-information/interface-key',
        setup: [
            {
                title: 'Create an API key',
                detail: 'Keys live under Account Management in the MiniMax platform.',
            },
            {
                title: 'Top up your balance',
                detail: 'API usage is prepaid and separate from the Hailuo consumer apps.',
            },
        ],
    },
    {
        id: 'xai',
        name: PROVIDERS.xai.name,
        unlocks: 'Grok Imagine pictures and video',
        consoleUrl: 'https://console.x.ai',
        setup: [
            {
                title: 'Create an API key',
                detail: 'Keys are made in the xAI console, separate from a Grok subscription.',
            },
            {
                title: 'Add billing credit',
                detail: 'API usage is prepaid. A few dollars covers plenty of runs.',
            },
        ],
        keyStarts: ['xai-'],
    },
    {
        id: 'imagineart',
        name: PROVIDERS.imagineart.name,
        unlocks: 'ImagineArt 2.0 pictures',
        consoleUrl: 'https://platform.imagine.art',
        setup: [
            {
                title: 'Create an API key',
                detail: 'Keys are made on the ImagineArt platform and shown only once.',
            },
            {
                title: 'Add credits',
                detail: 'API usage is prepaid in credits. An ImagineArt 2.0 picture costs 15 of them.',
            },
        ],
    },
    {
        id: 'higgsfield',
        name: PROVIDERS.higgsfield.name,
        unlocks: 'Soul pictures and Cinema Studio video',
        consoleUrl: 'https://console.higgsfield.ai',
        setup: [
            {
                title: 'Create an API key',
                detail: 'It comes in two parts, a key ID and a secret. Copy both.',
            },
            {
                title: 'Add funds',
                detail: 'API usage is prepaid from a balance in the console. What you add expires after a year.',
            },
        ],
        more: [
            {
                kind: 'text',
                id: 'keyId',
                label: 'Key ID',
                placeholder: 'Your key ID',
                hint: 'The secret goes in the field above.',
            },
        ],
    },
]

/** What a seller is called, by the id a run was stored with. */
export function sellerName(via: string): string | undefined {
    return KEY_PROVIDERS.find(({ id }) => id === via)?.name
}

export function findKeyProvider(id: ProviderId): KeyProvider {
    const provider = KEY_PROVIDERS.find((candidate) => candidate.id === id)

    if (provider === undefined) {
        // Unreachable while `KEY_PROVIDERS` covers the union above.
        throw new Error(`Unknown key provider: ${id}`)
    }

    return provider
}

/**
 * The credentials someone just entered, on their way to the vault. Nothing else
 * keeps them.
 */
export interface NewConnection {
    readonly providerId: ProviderId
    readonly credentials: Readonly<Record<string, string>>
}
