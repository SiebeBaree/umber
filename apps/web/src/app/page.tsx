import { countOf } from '../lib/catalog'
import { formatPrice, KEYS, priceOf } from '../lib/prices'
import { getLatestRelease, type Release } from '../lib/release'
import { GITHUB_URL, LICENSE_URL, listOf, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from '../lib/site'
import { Develop } from './_components/develop'
import { FaqItem } from './_components/faq-item'
import { Finale } from './_components/finale'
import { Hero } from './_components/hero'
import { ModelsIndex } from './_components/models-index'
import { Pricing } from './_components/pricing'
import { Reel } from './_components/reel'
import { ReleaseLine } from './_components/release-line'
import { Templates } from './_components/templates'
import { Terminal } from './_components/terminal'
import { ThemeShift } from './_components/theme-shift'

// The prices the copy names, from the catalog.
const picture = { small: priceOf('nano-banana-3', '1K'), large: priceOf('nano-banana-3', '2K') }
const clip = priceOf('gemini-omni-flash', '720p')

const cents = (usd: number) => Math.round(usd * 100)

/** What an agent's session looks like, with the price it really comes to. */
const SESSION = [
    { from: 'you', text: 'Make a hero and three section pictures for this page' },
    {
        from: 'agent',
        text: `umber  4 images, ${picture.large.name}, ${formatPrice(Number((4 * picture.large.usd).toFixed(2)))}`,
    },
    { from: 'result', text: 'Saved to public/images' },
] as const

// One list feeds both the FAQ section and its structured data, so what
// Google reads always matches what the page shows.
const FAQ_ITEMS = [
    {
        q: 'Is Umber really free?',
        a: 'Yes. The app is free and open source under the MIT license. You pay the maker of the model for each picture or clip, and Umber adds nothing on top.',
    },
    {
        q: 'Is that cheaper than a subscription?',
        a: 'Next to a plan you pay by the month, usually yes. A yearly plan from Krea or Higgsfield can be cheaper if you use most of its credits every month.',
    },
    {
        q: 'How do Claude Code and Codex use it?',
        a: 'Press Connect in Settings, then ask your agent for a picture. A new install lets agents spend $5 a day until you change that, and Umber asks you first when a job costs more than $1.',
    },
    {
        q: 'Which keys can I use?',
        a: `${listOf(KEYS.map((key) => key.name))}. One is enough to start.`,
    },
    {
        q: 'Can you see my keys, prompts or images?',
        a: "No. Your own keys never touch our server. Umber encrypts them with your operating system's keychain. Your prompts go straight to the maker with your own key, and through OpenRouter when you connect that. What you make is saved in a folder you choose.",
    },
    {
        q: 'How do templates work?',
        a: 'Pick your profile, app, website or product and add your photos. Umber writes the prompts and makes a set in the right sizes. The app template uses your real screenshots and costs nothing.',
    },
    {
        q: 'What does it run on?',
        a: 'macOS on Apple Silicon, Windows and Linux.',
    },
]

const images = countOf('image')
const video = countOf('video')

// What the app does, in the words a search engine indexes.
const FEATURES = [
    'Images and video from Claude Code, Codex and Cursor, over a local MCP server',
    `AI image generation with ${images.models} models from ${images.labs} labs`,
    `AI video generation with ${video.models} models from ${video.labs} labs`,
    'Your own API keys, with no subscription or markup',
    'The price of every generation shown before it runs',
    'Templates for profile photos, app store pictures, websites and products',
    'Everything saved in a folder you choose, with its prompt and settings',
]

const jsonLd = (release: Release | null) => ({
    '@context': 'https://schema.org',
    '@graph': [
        {
            '@type': 'WebSite',
            '@id': `${SITE_URL}/#website`,
            url: SITE_URL,
            name: SITE_NAME,
            description: SITE_DESCRIPTION,
            inLanguage: 'en',
            publisher: { '@id': `${SITE_URL}/#author` },
        },
        {
            '@type': 'Person',
            '@id': `${SITE_URL}/#author`,
            name: 'Siebe Baree',
            url: GITHUB_URL,
        },
        {
            '@type': 'SoftwareApplication',
            '@id': `${SITE_URL}/#app`,
            name: SITE_NAME,
            url: SITE_URL,
            description: SITE_DESCRIPTION,
            applicationCategory: 'MultimediaApplication',
            applicationSubCategory: 'AI image and video generator',
            operatingSystem: 'macOS, Windows, Linux',
            image: `${SITE_URL}/opengraph-image`,
            screenshot: `${SITE_URL}/app/create.webp`,
            featureList: FEATURES,
            // Only claimed when a real release backs it up.
            ...(release ? { softwareVersion: release.version } : {}),
            downloadUrl: `${SITE_URL}/download`,
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
            isAccessibleForFree: true,
            license: LICENSE_URL,
            sameAs: [GITHUB_URL],
            author: { '@id': `${SITE_URL}/#author` },
        },
        {
            '@type': 'FAQPage',
            '@id': `${SITE_URL}/#faq`,
            mainEntity: FAQ_ITEMS.map((item) => ({
                '@type': 'Question',
                name: item.q,
                acceptedAnswer: { '@type': 'Answer', text: item.a },
            })),
        },
    ],
})

export default async function Home() {
    const release = await getLatestRelease()
    const releaseLine = <ReleaseLine release={release} />

    return (
        <div className="flex flex-1 flex-col overflow-x-clip" id="top">
            <script
                // Static JSON-LD built from constants.
                dangerouslySetInnerHTML={{
                    __html: JSON.stringify(jsonLd(release)).replaceAll('<', '\\u003c'),
                }}
                type="application/ld+json"
            />
            <ThemeShift />

            <main className="flex-1">
                <Hero
                    price={`The app is free. A ${picture.large.name} picture costs ${cents(picture.small.usd)} to ${cents(picture.large.usd)} cents, paid to ${picture.large.lab}.`}
                    releaseLine={releaseLine}
                    session={<Terminal lines={SESSION} />}
                />
                <Develop />
                <Reel
                    intro={`Kling, Seedance, Wan and Omni, in the same composer as your images. A 5 second ${clip.name} clip costs ${formatPrice(5 * clip.usd)}.`}
                />
                <Templates />
                <Pricing />
                <ModelsIndex />

                <section
                    className="relative scroll-mt-16 pt-8 pb-28 sm:pb-40"
                    data-theme="canvas"
                    id="faq"
                >
                    <div className="mx-auto grid max-w-[1400px] gap-10 px-5 sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
                        <h2 className="display text-[clamp(3.6rem,7.6vw,8.25rem)]">Questions</h2>
                        <div className="border-t border-hair">
                            {FAQ_ITEMS.map((item) => (
                                <FaqItem a={item.a} key={item.q} q={item.q} />
                            ))}
                        </div>
                    </div>
                </section>

                <Finale releaseLine={releaseLine} />
            </main>
        </div>
    )
}
