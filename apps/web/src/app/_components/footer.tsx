import Link from 'next/link'

import { GITHUB_URL, LICENSE_URL, PAGES } from '../../lib/site'
import { Wordmark } from './logo'

const ELSEWHERE = [
    { href: GITHUB_URL, label: 'GitHub' },
    { href: `${GITHUB_URL}/releases`, label: 'Releases' },
    { href: `${GITHUB_URL}/issues`, label: 'Issues' },
    { href: LICENSE_URL, label: 'MIT License' },
]

const LINK = 'text-dim transition-colors hover:text-current'

/** Every page's end: the links, over a wordmark set as wide as the page. */
export function Footer() {
    return (
        <footer className="relative mt-28 overflow-hidden sm:mt-40">
            <div className="mx-auto max-w-[1400px] border-t border-hair px-5 pt-6 text-sm sm:px-8">
                <nav className="flex flex-wrap justify-center gap-x-6 gap-y-3 sm:justify-between">
                    <span className="flex flex-wrap justify-center gap-x-6 gap-y-3">
                        {Object.values(PAGES).map((page) => (
                            <Link className={LINK} href={page.path} key={page.path}>
                                {page.label}
                            </Link>
                        ))}
                    </span>
                    <span className="flex flex-wrap justify-center gap-x-6 gap-y-3">
                        {ELSEWHERE.map((link) => (
                            <a
                                className={LINK}
                                href={link.href}
                                key={link.label}
                                rel="noopener noreferrer"
                                target="_blank"
                            >
                                {link.label}
                            </a>
                        ))}
                    </span>
                </nav>
            </div>
            <Wordmark className="mx-auto mt-10 -mb-[2.2vw] block w-full max-w-[1600px] px-3" />
        </footer>
    )
}
