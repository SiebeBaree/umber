import { LAB_IDS, LABS } from './catalog'

/*
 * The single source of truth for the site's public identity. Every canonical
 * URL, sitemap entry, robots rule, Open Graph tag and llms.txt line derives
 * from these constants.
 */
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://umber.cc'

export const SITE_NAME = 'Umber'

export const SLOGAN = 'Images and video for Claude Code and Codex'

export const SITE_TITLE = `Umber | ${SLOGAN}`

export const SITE_DESCRIPTION =
    'Free, open source app that makes AI images and video for your coding agent, or for you. Use your own API keys, see the price first and pay the maker. No subscription.'

export const GITHUB_URL = 'https://github.com/SiebeBaree/umber'
export const LICENSE_URL = `${GITHUB_URL}/blob/main/LICENSE`

/** The names of the labs whose models the app offers. */
export const PROVIDERS: readonly string[] = LAB_IDS.map((lab) => LABS[lab])

export interface SitePage {
    readonly path: string
    /** Its name in the footer. */
    readonly label: string
    /** What the page answers, for search results and llms.txt. */
    readonly description: string
}

/** Every page next to the homepage. The footer, the sitemap and llms.txt list them from here. */
export const PAGES = {
    claudeCode: {
        path: '/claude-code',
        label: 'Claude Code and Codex',
        description:
            'How to make images and video from Claude Code and Codex with Umber: connect it, ask for a picture and set a spending limit.',
    },
    prices: {
        path: '/prices',
        label: 'Prices',
        description:
            'What every AI image and video model in Umber costs through its API, per image or per second, at each size.',
    },
    yourOwnKey: {
        path: '/your-own-key',
        label: 'Your own key',
        description:
            'Make AI images and video with your own API keys: which key to get, what it costs and when a subscription is cheaper.',
    },
    privacy: {
        path: '/privacy',
        label: 'Privacy and terms',
        description:
            'What Umber stores and where, who gets your prompts, how long the makers keep them and what you may not make.',
    },
} as const satisfies Readonly<Record<string, SitePage>>

/** "A, B and C": British style, so no serial comma. */
export const listOf = (items: readonly string[]) =>
    new Intl.ListFormat('en-GB', { type: 'conjunction' }).format(items)

const LONG_DATE = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' })

/** "22 December 2026", from an ISO date. */
export const longDate = (iso: string) => LONG_DATE.format(new Date(iso))
