import { KEY_PROVIDERS } from '@umber/ui/keys'

import { pageMetadata } from '../../lib/metadata'
import { clipDeals, PLANS_CHECKED } from '../../lib/plans'
import { formatPrice, KEYS, priceOf, SELLER_NOTES } from '../../lib/prices'
import { longDate, PAGES } from '../../lib/site'
import { DownloadButton } from '../_components/buttons'
import { FactTable } from '../_components/fact-table'
import { PageFrame, PageSection, TextLink } from '../_components/page-frame'

const { description, path } = PAGES.yourOwnKey

export const metadata = pageMetadata(
    path,
    'An app for AI images and video with your own API keys',
    description,
)

const second = priceOf('seedance-2-5', '720p')
const CLIP = 5 * second.usd
// OpenRouter's fee when you buy credit, from $16 up. Below that it is $0.80.
const OPENROUTER_FEE = 1.055

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

/** The lowest price, or nothing where a key has no such model. */
function lowest(models: number, price: number | null): string | null {
    if (models === 0) {
        return null
    }

    return price === null ? 'Not published' : formatPrice(price)
}

const KEY_ROWS = KEYS.map(({ id, imageFrom, images, name, secondFrom, videos }) => {
    const provider = KEY_PROVIDERS.find((entry) => entry.id === id)

    return {
        id,
        name: provider ? <TextLink href={provider.consoleUrl}>{name}</TextLink> : name,
        facts: [provider?.unlocks ?? null, lowest(images, imageFrom), lowest(videos, secondFrom)],
    }
})

const PLAN_ROWS = clipDeals(CLIP).map(({ clips, monthly, name, yearly, yearlyWinsFrom }) => ({
    id: name,
    name,
    facts: [
        usd.format(monthly),
        usd.format(yearly),
        yearlyWinsFrom === null ? 'Never' : `${yearlyWinsFrom} of its ${clips} clips a month`,
    ],
}))

export default function YourOwnKeyPage() {
    return (
        <PageFrame
            answer={
                <p>
                    Umber is a free desktop app that makes images and video with your own API keys.
                    You pay the maker&apos;s price for each one. There is no subscription, no markup
                    and no Umber account.
                </p>
            }
            title="Use your own API key"
        >
            <PageSection title="Which key to get">
                <p>
                    One is enough. OpenRouter runs the most models and you can sign in from the app.
                    A key from the maker skips its fee, which is 5.5% of the credit you buy and at
                    least $0.80.
                </p>
                <FactTable
                    columns={['Runs', 'Image from', 'Second of video from']}
                    name="Key"
                    rows={KEY_ROWS}
                />
                <p>{SELLER_NOTES.kuaishou}</p>
                <p>{SELLER_NOTES.bytedance}</p>
                <p>
                    <TextLink href={PAGES.prices.path}>What every model costs</TextLink>
                </p>
            </PageSection>

            <PageSection id="plans" title="When a plan is cheaper">
                <p>
                    A Krea or Higgsfield plan paid by the year can be cheaper than your own key, if
                    you use enough of its credits. Paid by the month, your own key is cheaper even
                    when you use them all, except in the first month of Higgsfield Ultra.
                </p>
                <p>
                    Take a 5 second {second.name} clip at 720p. {second.lab} charges{' '}
                    {usd.format(CLIP)} for it, and through OpenRouter it is{' '}
                    {usd.format(CLIP * OPENROUTER_FEE)}. This is what the same clip costs on a plan
                    with every credit used:
                </p>
                <FactTable
                    columns={['Paid by the month', 'Paid by the year', 'The year is cheaper from']}
                    name="Plan"
                    rows={PLAN_ROWS}
                />
                <p className="text-sm text-dim">
                    From the <TextLink href="https://www.krea.ai/pricing">Krea</TextLink> and{' '}
                    <TextLink href="https://higgsfield.ai/pricing.md">Higgsfield</TextLink> price
                    lists on {longDate(PLANS_CHECKED)}. Krea&apos;s December sale is left out.
                </p>
            </PageSection>

            <PageSection title="Where your key goes">
                <p>
                    Umber encrypts it with your operating system&apos;s keychain. Your own keys
                    never touch our server. The app sends a key only to the company that made it,
                    along with your prompt.
                </p>
                <p>
                    <TextLink href={PAGES.privacy.path}>
                        How long each maker keeps your pictures
                    </TextLink>
                </p>
                <DownloadButton size="lg" />
            </PageSection>
        </PageFrame>
    )
}
