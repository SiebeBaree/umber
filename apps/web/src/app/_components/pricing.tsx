import { KREA_SALE_ENDS, PLANS_CHECKED } from '../../lib/plans'
import { priceOf } from '../../lib/prices'
import { longDate, PAGES } from '../../lib/site'
import { TextLink } from './page-frame'
import { PricingEstimate } from './pricing-estimate'

/*
 * What a month of Umber costs next to the credit subscriptions. The makers'
 * prices come from the app's catalog here, on the server; the estimate itself
 * is interactive.
 */

// Krea lists what 2.1 costs at 1K and Higgsfield what 3 costs. Google asks the
// same for both, which tests/site-prices.test.ts holds the catalog to.
const image = priceOf('nano-banana-3', '1K')
const second = priceOf('seedance-2-5', '720p')

export function Pricing() {
    return (
        <section className="relative py-28 sm:py-40" data-theme="canvas" id="pricing">
            <PricingEstimate
                image={image}
                video={{ name: second.name, lab: second.lab, usd: 5 * second.usd }}
            >
                <h2 className="display text-[clamp(3.6rem,7.6vw,8.25rem)]">Pricing</h2>
                <p className="mt-8 max-w-md text-pretty text-dim sm:text-lg">
                    Umber is free. You pay the makers for what you make, at their prices.
                </p>
            </PricingEstimate>
            <div className="mx-auto mt-8 max-w-[1400px] space-y-3 px-5 sm:px-8">
                <p className="max-w-3xl text-pretty">
                    A plan paid by the year is cheaper once you use most of its credits.{' '}
                    <TextLink href={`${PAGES.yourOwnKey.path}#plans`}>See from when</TextLink>
                </p>
                <p className="max-w-3xl text-[13px] text-dim">
                    Images are Nano Banana at 1K. Krea lists version 2.1 and Higgsfield version 3,
                    and Google asks the same for both. Videos are 5 second {second.name} clips at
                    720p. In the US that model runs through OpenRouter, which adds 5.5%. Plan prices
                    checked on {longDate(PLANS_CHECKED)}, with Krea&apos;s sale that ends on{' '}
                    {longDate(KREA_SALE_ENDS)}.
                </p>
            </div>
        </section>
    )
}
