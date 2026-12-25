import { IMAGE_MODELS, VIDEO_MODELS } from '@umber/ui/catalog'
import { describe, expect, test } from 'vitest'

import { clipDeals, planFor, SUBSCRIPTIONS } from '../apps/web/src/lib/plans'
import { formatPrice, priceOf, priceRange, priceRows } from '../apps/web/src/lib/prices'

/**
 * The website compares Umber with two subscriptions and prints a price per
 * model. These hold the sums behind both, because a wrong one is a false claim.
 */

/** Which plan a subscription needs for a month, and whether that plan holds it. */
function plansFor(images: number, videos: number) {
    return SUBSCRIPTIONS.map((subscription) => {
        const { fits, plan } = planFor(subscription, { images, videos })

        return `${subscription.name} ${plan.name}${fits ? '' : ' is too small'}`
    })
}

describe('plans', () => {
    test('a month needs the cheapest plan that covers it', () => {
        expect(plansFor(20, 0)).toEqual(['Krea Basic', 'Higgsfield Starter'])
        // Higgsfield's Starter has credits left, but it cannot run Seedance.
        expect(plansFor(20, 2)).toEqual(['Krea Basic', 'Higgsfield Plus'])
        expect(plansFor(1_000, 100)).toEqual([
            'Krea Max 2 is too small',
            'Higgsfield Ultra is too small',
        ])
    })

    test('a yearly plan wins from the first clip that costs more with your own key', () => {
        const deals = clipDeals(1.15)

        for (const { clips, yearlyWinsFrom } of deals) {
            expect(yearlyWinsFrom).toBeLessThanOrEqual(clips)
        }
        // $5.25 a month against 4 clips for $4.60 and 5 for $5.75.
        expect(deals[0]).toMatchObject({ name: 'Krea Basic', clips: 5, yearlyWinsFrom: 5 })
        expect(clipDeals(0.5)[0]).toMatchObject({ name: 'Krea Basic', yearlyWinsFrom: null })
    })

    // What /your-own-key says in words above its table. OpenRouter adds 5.5%.
    // The page names the one first month that is cheaper, Higgsfield Ultra at $79.
    test('a plan paid by the month never beats your own key, even through OpenRouter', () => {
        const clip = 5 * priceOf('seedance-2-5', '720p').usd * 1.055

        for (const { monthly } of clipDeals(clip)) {
            expect(monthly).toBeGreaterThan(clip)
        }
    })

    // Krea's sales take up to 70% off a year. The table has to hold when none is on.
    test("Krea's year is only cheaper with most of the plan used", () => {
        const krea = clipDeals(5 * priceOf('seedance-2-5', '720p').usd).filter(({ name }) =>
            name.startsWith('Krea'),
        )

        for (const { clips, yearlyWinsFrom } of krea) {
            expect((yearlyWinsFrom ?? 0) / clips).toBeGreaterThan(0.75)
        }
    })

    // Krea lists what 2.1 costs and Higgsfield what 3 costs. The block compares
    // both with one price from Google.
    test('Nano Banana 2.1 and 3 cost the same at 1K', () => {
        expect(priceOf('nano-banana-2-1', '1K').usd).toBe(priceOf('nano-banana-3', '1K').usd)
    })
})

describe('prices', () => {
    test('a model with quality settings has a row for each and a range per size', () => {
        const model = IMAGE_MODELS.find(({ quality }) => quality !== undefined)
        const rows = model ? priceRows(model) : []
        const range = priceRange(rows, '1K')

        // "Auto" has no price of its own, because the maker picks one of the rest.
        expect(rows.map(({ quality }) => quality)).toEqual(
            model?.quality?.options.filter((quality) => quality !== 'auto'),
        )
        expect(range?.from).toBeLessThan(range?.to ?? 0)
        expect(priceRange(rows, '480p')).toBeNull()
    })

    test('a video model is priced per second', () => {
        const model = VIDEO_MODELS.find(({ id }) => id === 'seedance-2-5')

        const range = model ? priceRange(priceRows(model), '720p') : null

        expect(range?.from).toBeCloseTo(0.23, 2)
        expect(range?.to).toBe(range?.from)
    })

    test('prices under a cent keep their fourth decimal', () => {
        expect([0.0059, 0.0336, 0.05, 1.155].map((usd) => formatPrice(usd))).toEqual([
            '$0.0059',
            '$0.034',
            '$0.05',
            '$1.155',
        ])
    })

    test('a model the site names has to exist', () => {
        expect(() => priceOf('sora-2', '720p')).toThrow('sora-2')
    })
})
