import { runnerImport } from 'vite'

import type * as Catalog from '../packages/ui/src/features/create/catalog'
import {
    figuresFor,
    imageQuotes,
    liteLlmPrices,
    liteLlmQuotes,
    liteLlmRows,
    openRouterImagePrices,
    openRouterModels,
    videoQuotes,
} from './price-lists.ts'

/**
 * Compares the model catalog with OpenRouter's lists and LiteLLM's price file,
 * and prints what moved as the text of a GitHub issue. Prints nothing when all
 * is well. Run it with `node scripts/price-check.ts`.
 *
 * It only points at differences. A list can be wrong or show a launch discount,
 * so the maker's own page decides. A model that is only sold by the token, like
 * those of OpenAI, has no price per picture on any list and is not compared.
 */

const TOLERANCE = 0.02

// Vite reads the catalog's extensionless imports, which Node alone does not.
const catalogUrl = new URL('../packages/ui/src/features/create/catalog/index.ts', import.meta.url)
const [{ module: catalog }, listed, prices] = await Promise.all([
    runnerImport<typeof Catalog>(catalogUrl.pathname),
    openRouterModels(),
    liteLlmPrices(),
])

const gone: string[] = []
const ending: string[] = []
const moved: string[] = []

type Rows = ReturnType<typeof liteLlmRows>

/** The seller's own figures, by size. LiteLLM covers whoever is not OpenRouter. */
async function quotesOf({ listingId = '', model, via }: Catalog.Offer, rows: Rows) {
    if (via !== 'openrouter') {
        const quotes = liteLlmQuotes(rows, model.resolutions[0])
        return () => quotes
    }

    if (model.kind === 'video') {
        const skus = listed.get(listingId)?.pricing_skus ?? {}
        return (resolution: string) => videoQuotes(skus, resolution)
    }

    const imagePrices = await openRouterImagePrices(listingId)
    return (resolution: string) => imageQuotes(imagePrices, resolution)
}

/** Every price we have for a model. One with qualities has a price for each. */
function pricesOf(model: Catalog.Model) {
    if (model.kind === 'video') {
        return [{ quality: '', price: model.pricePerSecond }]
    }

    const { pricePerImage, quality: rule } = model

    return rule === undefined
        ? [{ quality: '', price: pricePerImage }]
        : rule.options.map((quality) => ({
              quality,
              price: rule.pricePerImage[quality] ?? pricePerImage,
          }))
}

async function comparePrices(offer: Catalog.Offer, rows: Rows) {
    const { model, via } = offer
    const quotes = await quotesOf(offer, rows)
    const sold = pricesOf(model).flatMap((each) =>
        model.resolutions.map((resolution) => ({ ...each, resolution })),
    )

    for (const { price, quality, resolution } of sold) {
        const theirs = figuresFor(resolution, quotes(resolution))

        if (price !== null && theirs.length > 0) {
            const context = { resolution, ratio: '1:1', quality, references: 0 } as const
            const ours = catalog.priceAt(price, context, model.resolutions[0])

            if (!theirs.some((usd) => Math.abs(usd - ours) <= ours * TOLERANCE)) {
                const name = quality === '' ? model.name : `${model.name} ${quality}`
                const figures = theirs.map((usd) => `$${usd}`).join(' or ')
                moved.push(
                    `- ${name} at ${resolution} through ${via}: $${ours} here, ${figures} there`,
                )
            }
        }
    }
}

async function checkOffer(offer: Catalog.Offer, ids: readonly string[]) {
    const { listingId = '', model, via } = offer

    if (via === 'openrouter' && !listed.has(listingId)) {
        gone.push(`- ${model.name}, \`${listingId}\``)
        return
    }

    const rows = liteLlmRows(prices, via, ids)
    const date = rows
        .map((row) => String(row['deprecation_date']))
        .find((day) => /^\d{4}-\d{2}-\d{2}$/u.test(day))
    if (date !== undefined && date !== model.retirement?.on) {
        ending.push(`- ${model.name} on ${date}`)
    }

    await comparePrices(offer, rows)
}

await Promise.all(
    [...catalog.IMAGE_MODELS, ...catalog.VIDEO_MODELS].flatMap((model) => {
        const offers = catalog.offersOf(model)
        const ids = [model.id, ...offers.flatMap(({ listingId }) => listingId ?? [])]

        return offers.map((offer) => checkOffer(offer, ids))
    }),
)

const report = [
    { title: 'Gone from OpenRouter', lines: gone },
    { title: 'End date missing from the catalog', lines: ending },
    { title: 'Price differs by more than 2%', lines: moved },
]
    .filter(({ lines }) => lines.length > 0)
    .map(({ title, lines }) => `**${title}**\n\n${lines.toSorted().join('\n')}`)

if (report.length > 0) {
    console.log([...report, "Check the maker's own page before changing the catalog."].join('\n\n'))
}
