/**
 * The public price lists the catalog is checked against, read into one shape.
 * Every seller names its sizes and units differently, so that is settled here.
 */

const OPENROUTER = 'https://openrouter.ai/api/v1'
const LITELLM =
    'https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json'

/** LiteLLM's names for the sellers it quotes first-hand. */
const LITELLM_SELLERS: Readonly<Record<string, readonly unknown[]>> = {
    google: ['gemini', 'vertex_ai-language-models'],
    openai: ['openai'],
    blackForestLabs: ['black_forest_labs'],
    alibaba: ['dashscope'],
    runway: ['runwayml'],
    minimax: ['minimax'],
    xai: ['xai'],
}

/** Seedance's tokens for a second of 16:9. Its 480p size differs per version, so it is left out. */
const VIDEO_TOKENS: Readonly<Record<string, number>> = {
    '720p': 21_600,
    '1080p': 48_600,
    '4K': 194_400,
}

/** One figure off a list, with the name that may say which size it is for. */
interface Quote {
    readonly name: string
    readonly usd: number
}

type VideoPrices = Readonly<Record<string, string>>

interface OpenRouterModel {
    readonly id: string
    readonly pricing_skus?: VideoPrices
}

interface ImagePrice {
    readonly billable: string
    readonly unit: string
    readonly cost_usd: number
    readonly variant?: string
}

type LiteLlmRow = Readonly<Record<string, unknown>>

async function getJson(url: string) {
    const response = await fetch(url)

    // Half a list would report healthy models as gone.
    if (!response.ok) {
        throw new Error(`${url} answered ${response.status}`)
    }

    return response.json()
}

export async function openRouterModels(): Promise<ReadonlyMap<string, OpenRouterModel>> {
    const lists: { readonly data: readonly OpenRouterModel[] }[] = await Promise.all([
        getJson(`${OPENROUTER}/images/models`),
        getJson(`${OPENROUTER}/videos/models`),
    ])

    return new Map(lists.flatMap(({ data }) => data).map((model) => [model.id, model]))
}

/** The image list has no prices, so each model is asked for its own. */
export async function openRouterImagePrices(id: string) {
    const model: { readonly endpoints: readonly { readonly pricing: readonly ImagePrice[] }[] } =
        await getJson(`${OPENROUTER}/images/models/${id}/endpoints`)

    return model.endpoints.flatMap(({ pricing }) => pricing)
}

export function liteLlmPrices(): Promise<Readonly<Record<string, LiteLlmRow>>> {
    return getJson(LITELLM)
}

/** `cents_per_second_output_low_720p` is for 720p, `duration_seconds` does not say. */
function sizeOf(name: string): string | undefined {
    return /(?:^|_)([\d.]+[kp])(?:_|$)/iu.exec(name)?.[1]?.toLowerCase()
}

/** Token rates are left out, since they do not say what an image costs. */
export function imageQuotes(prices: readonly ImagePrice[], resolution: string): readonly Quote[] {
    const units = resolution === '1K' ? ['image', 'megapixel'] : ['image']

    return prices
        .filter(({ billable, unit }) => billable === 'output_image' && units.includes(unit))
        .map(({ cost_usd: usd, variant = '' }) => ({ name: variant, usd }))
}

export function videoQuotes(prices: VideoPrices, resolution: string): readonly Quote[] {
    return Object.entries(prices).map(([name, amount]) => {
        const tokens = name.includes('tokens') ? (VIDEO_TOKENS[resolution] ?? 0) : 1

        return { name, usd: Number(amount) * (name.startsWith('cents_') ? 0.01 : tokens) }
    })
}

/** The last part of an id in bare letters and digits, as no two lists punctuate alike. */
function bare(id: string): string {
    return id
        .slice(id.lastIndexOf('/') + 1)
        .replaceAll(/[^a-z\d]/giu, '')
        .toLowerCase()
}

/** What LiteLLM knows about a model at one seller, under any of the names it goes by. */
export function liteLlmRows(
    prices: Readonly<Record<string, LiteLlmRow>>,
    seller: string,
    ids: readonly string[],
): readonly LiteLlmRow[] {
    const names = new Set(ids.map((id) => bare(id)))

    return Object.entries(prices)
        .filter(([key]) => names.has(bare(key)))
        .map(([, row]) => row)
        .filter((row) => LITELLM_SELLERS[seller]?.includes(row['litellm_provider']) ?? false)
}

/** LiteLLM names no size on the figure for a model's smallest one. */
export function liteLlmQuotes(rows: readonly LiteLlmRow[], smallest: string): readonly Quote[] {
    return rows
        .flatMap((row) => Object.entries(row))
        .filter(([name]) => /^output_cost_per_(?:image|second)(?:_[\d.]+[kp])?$/iu.test(name))
        .map(([name, usd]) => ({
            name: sizeOf(name) === undefined ? smallest : name,
            usd: Number(usd),
        }))
}

/**
 * The figures for one size: those that name it, else those that name none. They
 * cover every quality and input a seller lists, so matching one is enough.
 */
export function figuresFor(resolution: string, quotes: readonly Quote[]): readonly number[] {
    const known = quotes.filter(({ usd }) => usd > 0)
    const named = known.filter(({ name }) => sizeOf(name) === resolution.toLowerCase())
    const fitting = named.length > 0 ? named : known.filter(({ name }) => sizeOf(name) == null)

    return [...new Set(fitting.map(({ usd }) => usd))]
}
