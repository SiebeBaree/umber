/*
 * The two subscriptions people weigh Umber against, from their own pages:
 *
 * - https://www.krea.ai/pricing for plans, from the question "How much does each
 *   Krea plan cost?". That answer leaves out sales, which come and go every few
 *   weeks. The cards above it and pricing.md show the sale of the day.
 * - https://www.krea.ai/pricing.md for Nano Banana 2.1 at 1K (803 images on Pro)
 *   and for a 5 second Seedance 2.5 clip at 720p (856 units).
 * - https://higgsfield.ai/pricing.md for plans,
 *   https://higgsfield.ai/blog/nano-banana-3-on-higgsfield for Nano Banana 3 at
 *   1K and https://higgsfield.ai/blog/best-affordable-ai-video-generators for
 *   the same clip.
 *
 * Both change prices often. Check all of them again before you change the date.
 */
export const PLANS_CHECKED = '2026-12-22'

export interface Month {
    readonly images: number
    readonly videos: number
}

export interface Plan {
    readonly name: string
    /** USD a month, paid by the month. Higgsfield asks less for the first one. */
    readonly monthly: number
    /** USD a month, paid for a year at once. */
    readonly yearly: number
    /** What it holds each month. The rest is gone after that. */
    readonly allowance: number
    /** False where the plan cannot run the video model at all. */
    readonly video: boolean
}

export interface Subscription {
    readonly name: string
    readonly unit: 'credits' | 'units'
    /** What one image and one clip take out of the allowance. */
    readonly cost: { readonly image: number; readonly video: number }
    /** Cheapest first. */
    readonly plans: readonly [Plan, ...Plan[]]
    readonly privacy: string
}

export const SUBSCRIPTIONS: readonly Subscription[] = [
    {
        name: 'Krea',
        unit: 'units',
        cost: { image: 20_000 / 803, video: 856 },
        plans: [
            { name: 'Basic', monthly: 9, yearly: 5.25, allowance: 5_000, video: true },
            { name: 'Pro', monthly: 35, yearly: 21, allowance: 20_000, video: true },
            { name: 'Max', monthly: 70, yearly: 42, allowance: 40_000, video: true },
            { name: 'Max 2', monthly: 105, yearly: 63, allowance: 60_000, video: true },
        ],
        privacy: 'Images kept in their cloud',
    },
    {
        name: 'Higgsfield',
        unit: 'credits',
        cost: { image: 1.25, video: 35 },
        plans: [
            { name: 'Starter', monthly: 19, yearly: 19, allowance: 270, video: false },
            { name: 'Plus', monthly: 59, yearly: 30, allowance: 1_200, video: true },
            { name: 'Ultra', monthly: 129, yearly: 45, allowance: 3_000, video: true },
        ],
        privacy: 'May train on your work',
    },
]

/** The cheapest plan that covers `month`, or the biggest when none does. */
export function planFor({ cost, plans }: Subscription, month: Month) {
    const used = month.images * cost.image + month.videos * cost.video
    const fit = plans.find((plan) => used <= plan.allowance && (plan.video || month.videos === 0))

    return { plan: fit ?? plans.at(-1) ?? plans[0], used, fits: fit !== undefined }
}

/** One plan spent on clips alone, next to buying the same clips with your own key. */
export interface ClipDeal {
    readonly name: string
    readonly clips: number
    /** USD per clip with every credit used. */
    readonly monthly: number
    readonly yearly: number
    /** From this many clips a month the yearly plan is cheaper, null when it never is. */
    readonly yearlyWinsFrom: number | null
}

/** Every plan that runs the clip, against what the clip costs with your own key. */
export function clipDeals(clipPrice: number): readonly ClipDeal[] {
    return SUBSCRIPTIONS.flatMap(({ cost, name, plans }) =>
        plans
            .filter((plan) => plan.video)
            .map((plan) => {
                const clips = Math.floor(plan.allowance / cost.video)
                const winsFrom = Math.floor(plan.yearly / clipPrice) + 1

                return {
                    name: `${name} ${plan.name}`,
                    clips,
                    monthly: (plan.monthly * cost.video) / plan.allowance,
                    yearly: (plan.yearly * cost.video) / plan.allowance,
                    yearlyWinsFrom: winsFrom <= clips ? winsFrom : null,
                }
            }),
    )
}
