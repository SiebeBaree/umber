export interface TerminalLine {
    /** You type, the agent says or runs something, and a result hangs under it. */
    readonly from: 'you' | 'agent' | 'result'
    readonly text: string
}

const SIGN = { you: '>', agent: '●', result: '⎿' } as const

/** A coding agent's session with Umber connected, drawn as the terminal prints it. */
export function Terminal({
    lines,
    className = '',
}: {
    lines: readonly TerminalLine[]
    className?: string
}) {
    return (
        <div
            className={`rounded-2xl bg-night px-5 py-4 text-left font-mono text-[12.5px] leading-relaxed text-accent-ink shadow-[0_24px_50px_-24px_rgb(28_41_90/0.55)] sm:text-[13px] ${className}`}
        >
            {lines.map(({ from, text }) => (
                <p className={`flex gap-2.5 ${from === 'result' ? 'pl-5' : ''}`} key={text}>
                    <span
                        aria-hidden="true"
                        className={from === 'agent' ? 'text-[#7ea2ff]' : 'text-accent-ink/55'}
                    >
                        {SIGN[from]}
                    </span>
                    <span className={from === 'you' ? '' : 'text-accent-ink/80'}>{text}</span>
                </p>
            ))}
        </div>
    )
}
