import { KEY_PROVIDERS } from '@umber/ui/keys'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { pageMetadata } from '../../../lib/metadata'
import {
    clipLengths,
    formatPrice,
    PRICED_MODELS,
    type PricedModel,
    priceRange,
    PRICES_CHECKED,
    type Seller,
    SELLER_NOTES,
} from '../../../lib/prices'
import { listOf, longDate, PAGES } from '../../../lib/site'
import { DownloadButton } from '../../_components/buttons'
import { PageFrame, PageSection, TextLink } from '../../_components/page-frame'
import { PoweredBy } from '../../_components/powered-by'
import { rangeText, SizeTable } from '../../_components/price-tables'

type Props = PageProps<'/prices/[model]'>

// Only models with a price have a page. One the maker switched off is a 404.
export const dynamicParams = false

export function generateStaticParams() {
    return PRICED_MODELS.map(({ model }) => ({ model: model.id }))
}

async function find(params: Props['params']): Promise<PricedModel> {
    const { model: id } = await params

    return PRICED_MODELS.find(({ model }) => model.id === id) ?? notFound()
}

/** "One image costs $0.034 at 1K and $0.05 at 2K, paid to Google." */
function answerFor({ sellers: [first] }: PricedModel) {
    const { model, name, rows } = first
    const [length = 1] = model.kind === 'video' ? clipLengths(model) : []
    const prices = model.resolutions.flatMap((size) => {
        const range = priceRange(rows, size)

        return range === null
            ? []
            : [`${rangeText({ from: range.from * length, to: range.to * length })} at ${size}`]
    })
    const what = model.kind === 'video' ? `A ${length} second clip` : 'One image'
    const why = rows.length > 1 ? ', depending on quality' : ''

    return `${what} costs ${listOf(prices)}${why}, paid to ${name}.`
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const priced = await find(params)
    const { id, name } = priced.model

    return pageMetadata(`${PAGES.prices.path}/${id}`, `${name} API price`, answerFor(priced))
}

/** "$0.034 at 1K", or "$0.07 a second at 720p": its smallest size, to compare with. */
function startsAt({ model, sellers: [first] }: PricedModel) {
    const [size] = model.resolutions
    const range = priceRange(first.rows, size)

    return range && `${rangeText(range)}${model.kind === 'video' ? ' a second' : ''} at ${size}`
}

/** The same sizes at the same prices, so there is nothing to print twice. */
const samePrices = (a: Seller, b: Seller) => JSON.stringify(a.rows) === JSON.stringify(b.rows)

function SellerSection({ first, seller }: { first: Seller; seller: Seller }) {
    const { model, name, rows, via } = seller
    const consolePage = KEY_PROVIDERS.find((provider) => provider.id === via)?.console
    const extra =
        model.kind === 'video' && model.inputImagePrice?.each ? model.inputImagePrice : null

    return (
        <PageSection title={`With a key from ${name}`}>
            {seller !== first && samePrices(first, seller) ? (
                <p>The same prices as {first.name}.</p>
            ) : (
                <SizeTable
                    rows={rows}
                    {...(model.kind === 'video' ? { clips: clipLengths(model) } : {})}
                />
            )}
            {extra && (
                <p>
                    A picture you add costs {formatPrice(extra.each)} more
                    {extra.free > 0 ? `, after the first ${extra.free}` : ''}.
                </p>
            )}
            {SELLER_NOTES[via] && <p>{SELLER_NOTES[via]}</p>}
            {consolePage && (
                <p>
                    <TextLink href={consolePage.url}>Get the key</TextLink>
                </p>
            )}
        </PageSection>
    )
}

export default async function ModelPricePage({ params }: Props) {
    const priced = await find(params)
    const { model, sellers } = priced
    const siblings = PRICED_MODELS.filter(
        (other) =>
            other.model.provider === model.provider &&
            other.model.kind === model.kind &&
            other !== priced,
    )
    const { restriction, retirement } = model
    const next = PRICED_MODELS.find((other) => other.model.id === retirement?.replacedBy)?.model

    return (
        <PageFrame
            answer={
                <div className="space-y-4">
                    <p>{answerFor(priced)}</p>
                    {restriction && <p>{restriction}</p>}
                    {retirement && (
                        <p>
                            It runs until {longDate(retirement.on)}.
                            {next && (
                                <>
                                    {' '}
                                    Use{' '}
                                    <TextLink href={`${PAGES.prices.path}/${next.id}`}>
                                        {next.name}
                                    </TextLink>{' '}
                                    after that.
                                </>
                            )}
                        </p>
                    )}
                    <p className="text-sm text-dim">
                        Checked on {longDate(PRICES_CHECKED)}. <PoweredBy lab={model.provider} />
                    </p>
                </div>
            }
            title={`${model.name} price`}
        >
            {sellers.map((seller) => (
                <SellerSection first={sellers[0]} key={seller.via} seller={seller} />
            ))}
            <PageSection title="Use it in Umber">
                <p>
                    Umber is a free desktop app that runs {model.name} on your own key. It shows
                    this price before every run and adds nothing to it.
                </p>
                <DownloadButton size="lg" />
            </PageSection>
            <PageSection title="Compare">
                <ul className="grid gap-x-10 sm:grid-cols-2">
                    {siblings.map((other) => (
                        <li
                            className="flex items-baseline justify-between gap-4 border-b border-hair py-2.5 text-base"
                            key={other.model.id}
                        >
                            <TextLink href={`${PAGES.prices.path}/${other.model.id}`}>
                                {other.model.name}
                            </TextLink>
                            <span className="text-right text-sm text-dim">{startsAt(other)}</span>
                        </li>
                    ))}
                </ul>
                <p>
                    <TextLink href={PAGES.prices.path}>Every model and its price</TextLink>
                </p>
            </PageSection>
        </PageFrame>
    )
}
