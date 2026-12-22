import Link from 'next/link'

import { LAB_IDS, LABS } from '../../lib/catalog'
import {
    formatPrice,
    PRICED_MODELS,
    type PricedModel,
    priceRange,
    type PriceRow,
} from '../../lib/prices'
import { listOf, PAGES } from '../../lib/site'
import { PoweredBy } from './powered-by'
import { ProviderMark } from './provider-mark'

type Kind = PricedModel['model']['kind']

/** The sizes across the top. MiniMax and HeyGen render 768p where the rest have 720p. */
const COLUMNS: Readonly<Record<Kind, readonly (readonly string[])[]>> = {
    image: [['1K'], ['2K'], ['4K'], ['8K']],
    video: [['480p'], ['720p', '768p'], ['1080p'], ['2K'], ['4K']],
}

/** "$0.034", or "$0.006 to $0.21" where quality moves the price. */
export function rangeText({ from, to }: { readonly from: number; readonly to: number }) {
    return from === to ? formatPrice(from) : `${formatPrice(from)} to ${formatPrice(to)}`
}

/**
 * Every priced model of one kind, per lab, with the price of each size. On a
 * phone a model's sizes wrap under its name, each with its own label.
 */
export function PriceIndex({ kind }: { kind: Kind }) {
    const columns = COLUMNS[kind]
    const labs = LAB_IDS.map((lab) => ({
        lab,
        models: PRICED_MODELS.filter(({ model }) => model.kind === kind && model.provider === lab),
    })).filter(({ models }) => models.length > 0)

    return (
        <table className="w-full text-left text-[15px] tabular-nums max-md:block">
            <thead className="text-[13px] text-dim max-md:hidden">
                <tr>
                    <th className="pb-3 font-medium" scope="col">
                        Model
                    </th>
                    {columns.map(([size]) => (
                        <th className="pb-3 pl-4 font-medium" key={size} scope="col">
                            {size}
                        </th>
                    ))}
                    <th className="pb-3 pl-4 font-medium" scope="col">
                        Sold by
                    </th>
                </tr>
            </thead>
            {labs.map(({ lab, models }) => (
                <tbody className="max-md:block" key={lab}>
                    <tr className="max-md:block">
                        <th
                            aria-label={LABS[lab]}
                            className="pt-8 pb-2 font-normal max-md:block"
                            colSpan={columns.length + 2}
                            scope="colgroup"
                        >
                            <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
                                <span className="flex items-center gap-2.5 text-xl font-semibold tracking-[-0.02em]">
                                    <ProviderMark className="size-5" provider={lab} />
                                    {LABS[lab]}
                                </span>
                                <span className="text-[13px] text-dim">
                                    <PoweredBy lab={lab} />
                                </span>
                            </span>
                        </th>
                    </tr>
                    {models.map((priced) => (
                        <ModelRow columns={columns} key={priced.model.id} priced={priced} />
                    ))}
                </tbody>
            ))}
        </table>
    )
}

function ModelRow({
    columns,
    priced: { model, sellers },
}: {
    columns: readonly (readonly string[])[]
    priced: PricedModel
}) {
    return (
        <tr className="border-t border-hair align-baseline max-md:flex max-md:flex-wrap max-md:gap-x-5 max-md:gap-y-1 max-md:py-3">
            <th className="font-medium max-md:w-full md:py-2.5" scope="row">
                <Link
                    className="underline-offset-4 hover:underline"
                    href={`${PAGES.prices.path}/${model.id}`}
                >
                    {model.name}
                </Link>
            </th>
            {columns.map((sizes) => {
                const size = sizes.find((name) => priceRange(sellers[0].rows, name) !== null)
                const range = size && priceRange(sellers[0].rows, size)
                return (
                    <td className="max-md:empty:hidden md:py-2.5 md:pl-4" key={sizes[0]}>
                        {range && (
                            <>
                                <span className="text-dim md:hidden">{size} </span>
                                {rangeText(range)}
                                {size !== sizes[0] && (
                                    <span className="text-dim max-md:hidden"> at {size}</span>
                                )}
                            </>
                        )}
                    </td>
                )
            })}
            <td className="text-[13px] text-dim max-md:w-full md:py-2.5 md:pl-4">
                {listOf(sellers.map((seller) => seller.name))}
            </td>
        </tr>
    )
}

const QUALITIES: Readonly<Record<string, string>> = { xhigh: 'Extra high' }

/** "low" becomes "Low", and "xhigh" the name the app gives it. */
function qualityName(quality: string) {
    return QUALITIES[quality] ?? `${quality.charAt(0).toUpperCase()}${quality.slice(1)}`
}

/**
 * One model's prices at one seller, a column per size. An image has a row per
 * quality. A clip has a row per length, because that is what a run costs.
 */
export function SizeTable({
    rows,
    clips,
}: {
    rows: readonly PriceRow[]
    clips?: readonly number[]
}) {
    const [first] = rows
    if (first === undefined) return null
    const lines = clips
        ? clips.map((seconds) => ({
              name: `${seconds} seconds`,
              prices: first.prices.map(({ size, usd }) => ({ size, usd: usd * seconds })),
          }))
        : rows.map(({ prices, quality }) => ({
              name: quality === null ? 'One image' : qualityName(quality),
              prices,
          }))

    return (
        <div className="overflow-x-auto">
            <table className="w-full text-left text-[15px] tabular-nums sm:text-base">
                <thead className="text-[13px] text-dim">
                    <tr>
                        <th className="pr-4 pb-2 font-medium" scope="col">
                            {clips ? 'Length' : first.quality === null ? '' : 'Quality'}
                        </th>
                        {first.prices.map(({ size }) => (
                            <th className="pr-4 pb-2 font-medium" key={size} scope="col">
                                {size}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {lines.map((line) => (
                        <tr className="border-t border-hair" key={line.name}>
                            <th className="py-2.5 pr-4 font-medium whitespace-nowrap" scope="row">
                                {line.name}
                            </th>
                            {line.prices.map(({ size, usd }) => (
                                <td className="py-2.5 pr-4" key={size}>
                                    {formatPrice(usd)}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    )
}
