import { pageMetadata } from '../../lib/metadata'
import { formatPrice, KEYS, PRICES_CHECKED } from '../../lib/prices'
import { longDate, PAGES } from '../../lib/site'
import { PageFrame, PageSection, TextLink } from '../_components/page-frame'
import { PriceIndex } from '../_components/price-tables'

const { description, path } = PAGES.prices

export const metadata = pageMetadata(path, 'AI image and video API prices', description)

/** The lowest price of one kind, over every key. */
const cheapest = (prices: readonly (number | null)[]) =>
    formatPrice(Math.min(...prices.filter((price) => price !== null)))

export default function PricesPage() {
    return (
        <PageFrame
            answer={
                <p>
                    Images start at {cheapest(KEYS.map((key) => key.imageFrom))} and video at{' '}
                    {cheapest(KEYS.map((key) => key.secondFrom))} a second. You pay whoever sold you
                    the key, and Umber adds nothing. Checked on {longDate(PRICES_CHECKED)}.
                </p>
            }
            title="What every model costs"
        >
            <PageSection id="images" title="One image">
                <p>
                    For a square image from text, at the first seller in the row. Where a model has
                    quality settings, you see the lowest to the highest.
                </p>
                <PriceIndex kind="image" />
            </PageSection>
            <PageSection id="video" title="One second of video">
                <p>For a wide clip from text. A 5 second clip costs five times this.</p>
                <PriceIndex kind="video" />
            </PageSection>
            <PageSection title="Your bill">
                <p>
                    Whoever sold you the key sends the bill, and a prompt can cost a fraction of a
                    cent on top. Umber shows the price before you send. Higgsfield publishes none,
                    so its models are not in these lists and you see the price after the run.
                </p>
                <p>
                    <TextLink href={PAGES.yourOwnKey.path}>
                        Which key to get, and when a subscription is cheaper
                    </TextLink>
                </p>
            </PageSection>
        </PageFrame>
    )
}
