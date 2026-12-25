import { useState } from 'react'

import { cn } from '../../lib/cn'
import { useGallery } from '../gallery/gallery-context'
import { Still } from '../pictures/still'
import { ticksUpTo } from './ticks'
import {
    bucketKey,
    totalCostLabel,
    type Measure,
    type UsageBucket,
    type UsagePeriod,
} from './usage-summary'

/** How many pictures of a day show with its amount. */
const SHOWN = 4

/** More bars than this are narrower than the words over and under them. */
const WIDE_BARS = 13

function amountLabel(amount: number, step: number, measure: Measure): string {
    return measure === 'count' ? `${amount}` : `$${step < 1 ? amount.toFixed(2) : amount}`
}

function bucketLabel(bucket: UsageBucket, measure: Measure): string {
    return measure === 'count' ? `${bucket.count}` : totalCostLabel(bucket)
}

function dateLabel(date: number, period: UsagePeriod): string {
    return new Date(date).toLocaleDateString(undefined, {
        month: 'short',
        ...(period === '365' ? {} : { day: 'numeric' }),
    })
}

interface TipProps {
    readonly bucket: UsageBucket
    readonly measure: Measure
    readonly period: UsagePeriod
    /** Where it stands: 0 is the first bar, 1 the last one. */
    readonly along: number
    /** The height of its bar, as a part of the chart. */
    readonly height: number
}

/** What a bar stands for, and the pictures that were made then. */
function Tip({ along, bucket, height, measure, period }: TipProps) {
    const { kept } = useGallery()
    const made = kept
        .filter(({ createdAt }) => bucketKey(createdAt, period) === bucket.key)
        .slice(0, SHOWN)

    return (
        <div
            className="pointer-events-none absolute z-10 w-max rounded-tile bg-white px-2.5 py-2 whitespace-nowrap shadow-lift"
            style={{
                bottom: `calc(${height * 100}% + 8px)`,
                left: `${along * 100}%`,
                // Its own edge meets the edge of the chart, so it never sticks out.
                translate: `${-along * 100}%`,
            }}
        >
            <b className="font-semibold">
                {bucket.count === 0 ? 'Nothing' : bucketLabel(bucket, measure)}
            </b>{' '}
            <span className="text-soft">{dateLabel(bucket.date, period)}</span>
            {made.length === 0 ? null : (
                <div className="flex gap-1 pt-1.5">
                    {made.map((creation) => (
                        <Still
                            className="h-8 w-11 rounded-tick object-cover"
                            creation={creation}
                            key={creation.id}
                        />
                    ))}
                </div>
            )}
        </div>
    )
}

interface ScaleProps {
    readonly ticks: readonly number[]
    readonly full: number
    readonly measure: Measure
}

/** The lines behind the bars, with what they stand for. */
function Scale({ full, measure, ticks }: ScaleProps) {
    const [step = 1] = ticks

    return ticks.map((tick) => (
        <div
            className="absolute inset-x-0 h-px bg-line"
            key={tick}
            style={{ bottom: `${(tick / full) * 100}%` }}
        >
            <span className="absolute end-full -top-2.25 pe-2.5 text-small text-soft">
                {amountLabel(tick, step, measure)}
            </span>
        </div>
    ))
}

interface BarProps {
    /** As a part of the chart. */
    readonly height: number
    /** Words over it, for the highest one. */
    readonly label: string | null
    /** Its words would stick out of the chart, so they end where it does. */
    readonly isAtEnd: boolean
    /** The pointer is on another one. */
    readonly isDim: boolean
    readonly onPoint: () => void
}

function Bar({ height, isAtEnd, isDim, label, onPoint }: BarProps) {
    return (
        <div
            className="flex h-full flex-1 flex-col items-center justify-end"
            onPointerEnter={onPoint}
        >
            {label === null ? null : (
                <span
                    className={cn(
                        'flex w-0 justify-center text-small font-semibold whitespace-nowrap',
                        isAtEnd && 'w-full justify-end',
                    )}
                >
                    {label}
                </span>
            )}
            <div
                className={cn(
                    'w-[calc(100%-4px)] max-w-6 shrink-0 rounded-t-mark bg-accent transition-opacity duration-100',
                    isDim && 'opacity-45',
                    height > 0 && 'min-h-0.75',
                )}
                style={{ height: `${height * 100}%` }}
            />
        </div>
    )
}

/** A label under every bar as long as they fit, and otherwise one a week. */
function Dates({ buckets, period }: Pick<UsageChartProps, 'buckets' | 'period'>) {
    const every = buckets.length > WIDE_BARS ? 7 : 1

    return (
        <div aria-hidden className="flex h-5.5 text-small text-soft">
            {buckets.map(({ date, key }, index) => (
                <span
                    className={cn(
                        'flex w-0 flex-1 justify-center whitespace-nowrap',
                        // The last bar is narrower than its label.
                        every > 1 && 'last:justify-end',
                    )}
                    key={key}
                >
                    {index % every === (buckets.length - 1) % every ? dateLabel(date, period) : ''}
                </span>
            ))}
        </div>
    )
}

interface UsageChartProps {
    readonly buckets: readonly UsageBucket[]
    readonly measure: Measure
    readonly period: UsagePeriod
}

/** A bar for every day or month. The table under it says the same in words. */
export function UsageChart({ buckets, measure, period }: UsageChartProps) {
    const [over, setOver] = useState<number | null>(null)
    const amounts = buckets.map((bucket) => bucket[measure])
    const top = Math.max(...amounts)
    const peak = amounts.indexOf(top)
    const ticks = ticksUpTo(top, measure === 'cost' ? 0.01 : 1)
    const full = ticks.at(-1) ?? 1
    const pointed = over === null ? undefined : buckets[over]

    return (
        <figure
            aria-label={
                measure === 'cost' ? 'Money spent over time' : 'Pictures and videos over time'
            }
            className="mt-10 ps-11"
        >
            <div className="relative h-37.5" onPointerLeave={() => setOver(null)}>
                <Scale full={full} measure={measure} ticks={ticks} />
                <div className="absolute inset-0 flex items-end border-b border-ink/20">
                    {buckets.map((bucket, at) => (
                        <Bar
                            height={bucket[measure] / full}
                            isAtEnd={buckets.length > WIDE_BARS && at === buckets.length - 1}
                            isDim={over !== null && over !== at}
                            key={bucket.key}
                            label={
                                at === peak && over === null ? bucketLabel(bucket, measure) : null
                            }
                            onPoint={() => setOver(at)}
                        />
                    ))}
                </div>
                {pointed === undefined || over === null ? null : (
                    <Tip
                        along={(over + 0.5) / buckets.length}
                        bucket={pointed}
                        height={pointed[measure] / full}
                        measure={measure}
                        period={period}
                    />
                )}
            </div>
            <Dates buckets={buckets} period={period} />
        </figure>
    )
}
