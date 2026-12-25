import { pageMetadata } from '../../lib/metadata'
import { formatPrice, priceOf } from '../../lib/prices'
import { GITHUB_URL, PAGES } from '../../lib/site'
import { DownloadButton } from '../_components/buttons'
import { Command } from '../_components/command'
import { PageFrame, PageSection, TextLink } from '../_components/page-frame'
import { Terminal } from '../_components/terminal'

const { description, path } = PAGES.claudeCode

export const metadata = pageMetadata(
    path,
    'How to make images and video from Claude Code and Codex',
    description,
)

const ENDPOINT = 'http://127.0.0.1:19432/mcp'

const picture = priceOf('nano-banana-3', '2K')
const video = priceOf('gemini-omni-flash', '720p')
const total = formatPrice(Number((4 * picture.usd).toFixed(2)))

const SESSION = [
    { from: 'you', text: 'Make a hero and three section pictures for this page' },
    {
        from: 'agent',
        text: `Four images with ${picture.name} at 2K cost ${total}. Shall I make them?`,
    },
    { from: 'you', text: 'Yes' },
    { from: 'agent', text: 'umber  generate_image' },
    { from: 'result', text: 'public/images/hero.png' },
    { from: 'result', text: 'public/images/section-1.png and two more' },
] as const

export default function ClaudeCodePage() {
    return (
        <PageFrame
            answer={
                <p>
                    Umber is a free desktop app with a local MCP server. Your agent asks it for a
                    picture, Umber makes it with your own API key and the file lands in your
                    project. It works with Claude Code, Codex, Cursor and any other app that takes
                    an MCP server.
                </p>
            }
            title="Images and video from Claude Code and Codex"
        >
            <PageSection title="Connect it">
                <ol className="list-decimal space-y-2 pl-6">
                    <li>
                        <TextLink href="/download">Download Umber</TextLink>, open it and connect
                        one key. <TextLink href={PAGES.yourOwnKey.path}>Which key to get</TextLink>
                    </li>
                    <li>
                        Open Settings, then Agents. Turn on{' '}
                        <strong>Let agents on this computer use Umber</strong>.
                    </li>
                    <li>Press Connect next to Claude Code or Codex, then start a new session.</li>
                </ol>
                <p>You can also add it yourself. For Claude Code:</p>
                <Command>{`claude mcp add --transport http --scope user umber ${ENDPOINT}`}</Command>
                <p>For Codex:</p>
                <Command>{`codex mcp add umber --url ${ENDPOINT}`}</Command>
            </PageSection>

            <PageSection title="Ask for a picture">
                <p>
                    Ask the way you ask for code. Your agent looks up the models and their prices,
                    picks one and saves the result where you want it.
                </p>
                <Terminal className="max-w-2xl" lines={SESSION} />
                <p>
                    It can also start from a picture you have, or make one prompt with up to four
                    models so you can choose. For a whole site, give it the{' '}
                    <TextLink href={`${GITHUB_URL}/tree/main/skills/website-pictures`}>
                        website pictures skill
                    </TextLink>
                    .
                </p>
            </PageSection>

            <PageSection title="Set a limit">
                <p>
                    A new install lets agents spend $5 a day. You change that in Settings. When an
                    agent wants to spend more than $1 at once, Umber asks you first.
                </p>
                <p>
                    Agents can only make images until you turn on video, because a clip costs more.
                    A 5 second {video.name} clip at 720p is {formatPrice(5 * video.usd)}.
                </p>
            </PageSection>

            <PageSection title="Good to know">
                <p>
                    Umber has to be open. It listens on your own computer only, and it never gives
                    your agent a key. Everything your agent makes is in your gallery too.
                </p>
                <p>
                    <TextLink href={`${GITHUB_URL}/blob/main/docs/MCP.md`}>
                        Every tool and setting
                    </TextLink>
                </p>
                <DownloadButton size="lg" />
            </PageSection>
        </PageFrame>
    )
}
