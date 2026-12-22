import Link from 'next/link'
import type { ReactNode } from 'react'

import { Footer } from './footer'
import { ThemeShift } from './theme-shift'

/** The frame of every page next to the homepage: a big title, the short answer and the footer. */
export function PageFrame({
    title,
    answer,
    children,
}: {
    title: string
    answer: ReactNode
    children: ReactNode
}) {
    return (
        <div className="flex flex-1 flex-col overflow-x-clip">
            <ThemeShift />
            <main className="flex-1">
                <div
                    className="mx-auto max-w-[1400px] px-5 pt-32 sm:px-8 sm:pt-44"
                    data-theme="canvas"
                >
                    <h1 className="display max-w-[15ch] text-[clamp(2.75rem,7.6vw,7rem)] text-balance">
                        {title}
                    </h1>
                    <div className="mt-8 max-w-2xl text-lg text-pretty sm:text-xl">{answer}</div>
                    {children}
                </div>
            </main>
            <Footer />
        </div>
    )
}

/** One part of a page: its heading on the left on wide screens, the rest beside it. */
export function PageSection({
    title,
    id,
    children,
}: {
    title: string
    id?: string
    children: ReactNode
}) {
    return (
        <section
            className="mt-16 grid scroll-mt-28 gap-x-12 gap-y-6 border-t border-hair pt-8 sm:mt-24 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]"
            id={id}
        >
            <h2 className="text-3xl font-semibold tracking-[-0.025em] text-balance lg:text-4xl">
                {title}
            </h2>
            <div className="min-w-0 space-y-5 text-pretty sm:text-lg">{children}</div>
        </section>
    )
}

/** A link in running text. Only pages go through the router: /download answers with a file. */
export function TextLink({ href, children }: { href: string; children: ReactNode }) {
    const Tag = href.startsWith('/') && href !== '/download' ? Link : 'a'

    return (
        <Tag
            className="font-medium text-accent-strong underline decoration-current/35 underline-offset-4 transition-colors hover:decoration-current"
            href={href}
            {...(href.startsWith('http') ? { rel: 'noopener noreferrer', target: '_blank' } : {})}
        >
            {children}
        </Tag>
    )
}
