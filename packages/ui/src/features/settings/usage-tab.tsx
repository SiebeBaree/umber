import { useState } from 'react'

import { Tabs } from '../../components/ui/tabs'
import { findModel } from '../create/catalog'
import { ProviderMark } from '../create/catalog/provider-mark'
import { useGallery } from '../gallery/gallery-context'
import { LatestRuns } from '../usage/latest-runs'
import { UsageChart } from '../usage/usage-chart'
import {
    summarizeUsage,
    totalCostLabel,
    type Measure,
    type UsagePeriod,
    type UsageSummary,
} from '../usage/usage-summary'
import { useUsage } from '../usage/use-usage'
import { Column, Note } from './rows'

const MEASURES = [
    { value: 'cost', label: 'Spent' },
    { value: 'count', label: 'Made' },
] as const satisfies readonly { readonly value: Measure; readonly label: string }[]

const PERIODS = [
    { value: '7', label: '7 days' },
    { value: '30', label: '30 days' },
    { value: '365', label: '1 year' },
] as const satisfies readonly { readonly value: UsagePeriod; readonly label: string }[]

/** The mark of whoever made a model, as long as Umber still has that model. */
function MakerMark({ modelId }: { readonly modelId: string }) {
    const model = findModel('image', modelId) ?? findModel('video', modelId)

    return (
        <span className="size-4.25 shrink-0">
            {model === undefined ? null : (
                <ProviderMark className="size-full" provider={model.provider} />
            )}
        </span>
    )
}

const CELL = 'border-b border-line py-2.5 text-end tabular-nums'

interface ModelsProps extends Pick<UsageSummary, 'models'> {
    readonly measure: Measure
}

/** What each model came to, the most first. */
function Models({ measure, models }: ModelsProps) {
    const sorted = models.toSorted(([, a], [, b]) => b[measure] - a[measure])

    return (
        <table className="mt-6 w-full">
            <caption className="sr-only">Usage by model</caption>
            <thead className="text-soft">
                <tr>
                    <th className={`${CELL} text-start font-medium`}>Model</th>
                    <th className={`${CELL} font-medium`}>Made</th>
                    <th className={`${CELL} font-medium`}>Cost</th>
                </tr>
            </thead>
            <tbody>
                {sorted.map(([id, model]) => (
                    <tr key={id}>
                        <th className={`${CELL} text-start font-medium`}>
                            <span className="flex items-center gap-2.75">
                                <MakerMark modelId={id} />
                                {model.name}
                            </span>
                        </th>
                        <td className={CELL}>{model.count}</td>
                        <td className={CELL}>{totalCostLabel(model)}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    )
}

/** How much of a total is missing, because nobody said what it cost. */
function Unpriced({ count, unknown }: Pick<UsageSummary, 'count' | 'unknown'>) {
    return unknown === 0 ? null : (
        <Note>
            {unknown} of {count}{' '}
            {unknown === 1 ? 'has no known price and is' : 'have no known price and are'} not
            counted.
        </Note>
    )
}

export function UsageTab() {
    const { kept } = useGallery()
    const { isFailed, records } = useUsage()
    const [measure, setMeasure] = useState<Measure>('cost')
    const [period, setPeriod] = useState<UsagePeriod>('30')

    if (records === null || records.length === 0) {
        return (
            <Column isWide>
                {isFailed ? <Note>Umber could not read what you made. Restart it.</Note> : null}
                {records === null ? null : (
                    <Note>What you make shows up here, with what it cost.</Note>
                )}
            </Column>
        )
    }

    const summary = summarizeUsage(records, period)

    return (
        <Column isWide>
            <div className="flex items-center gap-2.5">
                <h1 className="text-title font-semibold tabular-nums">
                    {measure === 'cost' ? totalCostLabel(summary) : summary.count}
                </h1>
                <p className="pt-3 text-soft">{measure === 'cost' ? 'spent' : 'made'}</p>
                <Tabs
                    className="ms-auto"
                    label="What to count"
                    onChange={setMeasure}
                    tabs={MEASURES}
                    value={measure}
                />
                <Tabs label="Period" onChange={setPeriod} tabs={PERIODS} value={period} />
            </div>
            <UsageChart buckets={summary.buckets} measure={measure} period={period} />
            {summary.models.length === 0 ? null : (
                <Models measure={measure} models={summary.models} />
            )}
            <LatestRuns kept={kept} records={records} />
            <Unpriced count={summary.count} unknown={summary.unknown} />
        </Column>
    )
}
