'use client'

import { useState } from 'react'

/** A command to paste in a terminal, with a button that copies it. */
export function Command({ children }: { children: string }) {
    const [copied, setCopied] = useState(false)
    const copy = async () => {
        await navigator.clipboard.writeText(children)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
    }

    return (
        <div className="recessed flex items-start justify-between gap-4 rounded-2xl py-2 pr-2 pl-4">
            <code className="py-1.5 font-mono text-[13px] leading-relaxed break-words min-w-0">
                {children}
            </code>
            <button
                className="glass-control h-9 shrink-0 rounded-full px-4 text-[13px] font-medium"
                onClick={copy}
                type="button"
            >
                {copied ? 'Copied' : 'Copy'}
            </button>
        </div>
    )
}
