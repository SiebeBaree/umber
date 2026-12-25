import { countOf, MODELS } from '../../lib/catalog'
import { formatPrice, KEYS, priceOf, PRICES_CHECKED } from '../../lib/prices'
import {
    GITHUB_URL,
    LICENSE_URL,
    listOf,
    longDate,
    PAGES,
    PROVIDERS,
    SITE_DESCRIPTION,
    SITE_URL,
} from '../../lib/site'

/*
 * llms.txt (llmstxt.org): a plain-markdown summary served for AI crawlers
 * and assistants, so answers about Umber come from these facts instead of
 * guesses. Built from the same constants as the rest of the site.
 */
const image = countOf('image')
const video = countOf('video')
const small = priceOf('nano-banana-3', '1K')
const large = priceOf('nano-banana-3', '2K')

const BODY = `# Umber

> ${SITE_DESCRIPTION}

Umber is a desktop app that makes AI images and video. Claude Code, Codex,
Cursor and other coding agents use it through a local MCP server, and people
use it by hand. There is no Umber account. Your own keys never touch our
server: prompts go straight to the maker with your own key, and through
OpenRouter when you connect that.

Key facts:

- Price: free. Open source under the MIT license. The only money spent goes
  to whoever sold you the key, and Umber adds no markup. One ${large.name}
  image costs ${formatPrice(small.usd)} at 1K and ${formatPrice(large.usd)} at 2K.
- Subscriptions: next to a plan paid by the month, your own key is usually
  cheaper. A yearly plan from Krea or Higgsfield can be cheaper if you use most
  of its credits.
- Models: ${MODELS.length} in total, ${image.models} for images and
  ${video.models} for video, from ${listOf(PROVIDERS)}.
- Keys: ${listOf(KEYS.map((key) => key.name))}. One is enough to start.
- Agents: an agent can look up models and prices, make images and video,
  compare one prompt on up to four models and save files into a project. A new
  install lets agents spend $5 a day until you change that, and Umber asks
  before a job over $1. Agents never get a key.
- Templates: matching sets of pictures for a profile, an app, a website or a
  product.
- Cost preview: the price of every generation is shown before it runs.
- Storage: images and video are saved in a folder you choose, with the prompt,
  model and settings behind each one. API keys are encrypted with the operating
  system's keychain.
- Platforms: macOS on Apple Silicon, Windows and Linux.

## Pages

- [Website](${SITE_URL}): overview, model list and download
${Object.values(PAGES)
    .map((page) => `- [${page.label}](${SITE_URL}${page.path}): ${page.description}`)
    .join('\n')}
- [Download](${SITE_URL}/download): redirects to the newest installer for the
  visitor's platform. Add \`?os=mac\`, \`?os=windows\` or \`?os=linux\` to pick one.
- [GitHub repository](${GITHUB_URL}): source code, issues and releases
- [MCP guide](${GITHUB_URL}/blob/main/docs/MCP.md): every tool, limit and setting for agents
- [MIT License](${LICENSE_URL})

Prices checked on ${longDate(PRICES_CHECKED)}.
`

export const dynamic = 'force-static'

export function GET() {
    return new Response(BODY, {
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    })
}
