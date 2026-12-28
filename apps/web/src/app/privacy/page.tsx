import type { ReactNode } from 'react'

import { pageMetadata } from '../../lib/metadata'
import { GITHUB_URL, LICENSE_URL, longDate, PAGES } from '../../lib/site'
import { FactTable } from '../_components/fact-table'
import { PageFrame, PageSection, TextLink } from '../_components/page-frame'
import { PoweredBy } from '../_components/powered-by'

const { description, path } = PAGES.privacy

export const metadata = pageMetadata(path, 'Privacy and terms', description)

/** The day the text of this page last changed. */
const CHANGED = '2026-12-28'

/** The day this page and the makers' terms it quotes were last read side by side. */
const CHECKED = '2026-12-22'

interface MakerTerms {
    readonly maker: string
    readonly keeps: string
    readonly trains: string
    readonly source: string
}

/** From each maker's own terms for API use, not for its website or its chat app. */
const MAKERS: readonly MakerTerms[] = [
    {
        maker: 'OpenAI',
        keeps: 'Up to 30 days, longer if the law or safety requires it',
        trains: 'No',
        source: 'https://developers.openai.com/api/docs/guides/your-data',
    },
    {
        maker: 'Google, with billing on',
        keeps: '55 days, to check for abuse',
        trains: 'No',
        source: 'https://aistudio.google.com/docs/usage-policies',
    },
    {
        maker: 'Black Forest Labs',
        keeps: 'Gives no period',
        trains: 'Its terms allow it',
        source: 'https://bfl.ai/legal/developer-terms-of-service',
    },
    {
        maker: 'Runway',
        keeps: 'Gives no period',
        trains: 'Its terms allow it',
        source: 'https://runway.com/terms-of-use',
    },
    {
        maker: 'MiniMax',
        keeps: 'Gives no period',
        trains: 'It may use them to improve its services',
        source: 'https://platform.minimax.io/protocol/terms-of-service',
    },
]

/** The rules each maker holds your account to. */
const RULES = [
    { name: 'OpenAI', href: 'https://openai.com/policies/usage-policies/' },
    { name: 'Google', href: 'https://policies.google.com/terms/generative-ai/use-policy' },
    { name: 'Black Forest Labs', href: 'https://bfl.ai/legal/usage-policy' },
    { name: 'Runway', href: 'https://runway.com/safety/usage-policy' },
    { name: 'Ideogram', href: 'https://ideogram.ai/legal/usage-policy/' },
    { name: 'MiniMax', href: 'https://platform.minimax.io/protocol/terms-of-service' },
]

function List({ children }: { children: ReactNode }) {
    return <ul className="list-disc space-y-3 pl-6">{children}</ul>
}

export default function PrivacyPage() {
    return (
        <PageFrame
            answer={
                <>
                    <p>
                        Umber has no accounts. What you make stays on your computer and your own
                        keys never touch our server. The maker of a model gets the prompts and
                        pictures you send it, and keeps them by its own rules.
                    </p>
                    <p className="mt-4 text-sm text-dim">Last changed on {longDate(CHANGED)}.</p>
                </>
            }
            title="Privacy and terms"
        >
            <PageSection title="On your computer">
                <List>
                    <li>
                        Your pictures and clips are in a folder you choose. It starts as Umber in
                        your Pictures folder. A hidden folder next to them has the prompt and
                        settings of each one.
                    </li>
                    <li>Your keys are encrypted with your operating system&apos;s keychain.</li>
                    <li>
                        Your gallery and settings are in the app&apos;s own data. So are photos you
                        added to a template in an older version.
                    </li>
                </List>
                <p>
                    You can erase all of it in Settings. The files in your folder then go to the
                    trash.
                </p>
                <p>The app asks GitHub if there is a new version.</p>
            </PageSection>

            <PageSection title="What the app tells us">
                <p>
                    The app counts how it is used with PostHog, on servers in the EU. That is the
                    pages you open, the shortcuts you press, the models and sizes you pick, what a
                    run cost and if it failed, what you save, copy, like or delete, which makers you
                    have a key of, which agents you connect, and your version and operating system.
                    It goes under a random ID. PostHog gets your IP address, as any host does.
                </p>
                <p>
                    Your prompts, pictures, keys and file names are never in it. You can turn it off
                    in Settings, under General. That deletes the ID from your computer too.
                </p>
            </PageSection>

            <PageSection title="Who gets what">
                <List>
                    <li>
                        With a maker&apos;s own key, your prompt and the pictures you add go
                        straight from your computer to that maker.
                    </li>
                    <li>
                        With OpenRouter they go to OpenRouter, which passes them to the maker or to
                        a company that runs its model. That can be outside the EU. In{' '}
                        <TextLink href="https://openrouter.ai/settings/privacy">
                            its privacy settings
                        </TextLink>{' '}
                        you decide if companies that train on them may get them.
                    </li>
                    <li>
                        With a Runway key they go to Runway, also when the model is from Kling,
                        PixVerse or Ideogram.
                    </li>
                    <li>
                        An agent you connect sees the prompts it writes and the files it gets back.
                        It never gets a key.
                    </li>
                </List>
            </PageSection>

            <PageSection id="makers" title="What the makers keep">
                <FactTable
                    columns={['Keeps your prompts and pictures', 'Trains on them']}
                    name="Maker"
                    rows={MAKERS.map(({ keeps, maker, source, trains }) => ({
                        id: maker,
                        name: <TextLink href={source}>{maker}</TextLink>,
                        facts: [keeps, trains],
                    }))}
                />
                <p>
                    We read these on {longDate(CHECKED)}. They can change, and the other makers have
                    their own. Read them before you send a photo you want to keep private.
                </p>
            </PageSection>

            <PageSection title="On this website">
                <p>
                    We count visits with PostHog, on servers in the EU. It records the pages you
                    open, what you click, your browser and your country. A cookie lets it see that
                    two visits come from the same browser. Vercel hosts the site and gets your IP
                    address, as any host does. We show no ads and sell no data.
                </p>
            </PageSection>

            <PageSection id="rules" title="What you may not make">
                <List>
                    <li>Anything sexual with someone who is under 18 or looks under 18.</li>
                    <li>
                        Pictures or clips of a real person without their permission. Nude or sexual
                        ones are never allowed without it, and neither are ones that make people
                        believe something false about them.
                    </li>
                    <li>
                        Anything the maker of the model forbids. Its rules apply to your account:{' '}
                        {RULES.map(({ href, name }, index) => (
                            <span key={name}>
                                {index > 0 && (index === RULES.length - 1 ? ' and ' : ', ')}
                                <TextLink href={href}>{name}</TextLink>
                            </span>
                        ))}
                        .
                    </li>
                </List>
                <p>
                    Umber leaves every maker&apos;s safety filter on. Do not try to get around one.
                </p>
            </PageSection>

            <PageSection title="Terms">
                <List>
                    <li>
                        Umber is free under the <TextLink href={LICENSE_URL}>MIT license</TextLink>.
                        It comes as it is, without a warranty.
                    </li>
                    <li>
                        Each key is an account between you and whoever sold it. Their terms count
                        for what you make with it, and so does their minimum age. For Google that is
                        18.
                    </li>
                    <li>
                        The price in Umber is an estimate. The bill from whoever sold you the key is
                        the one that counts.
                    </li>
                    <li>
                        We claim no rights to what you make. The maker&apos;s terms say what you may
                        use it for.
                    </li>
                    <li>Umber is not part of any of the companies whose models it runs.</li>
                </List>
                <p className="flex flex-wrap gap-x-6 gap-y-2 text-base">
                    <PoweredBy lab="runway" />
                    <PoweredBy lab="ideogram" />
                </p>
                <p>
                    Questions, or something to report?{' '}
                    <TextLink href={`${GITHUB_URL}/issues`}>Open an issue on GitHub</TextLink>. For
                    a security problem,{' '}
                    <TextLink href={`${GITHUB_URL}/security/advisories/new`}>
                        report it in private
                    </TextLink>
                    .
                </p>
            </PageSection>
        </PageFrame>
    )
}
