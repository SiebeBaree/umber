import { costLabel } from './cost-label'
import type { Creation } from './records'

/** One for the whole wall: making a formatter takes longer than using it a hundred times. */
const DAY = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })

/** What it cost, how long it took and when it was made. */
function facts(image: Creation): string {
    const { createdAt, generationMs } = image

    return [
        costLabel(image),
        generationMs === undefined ? null : `${(generationMs / 1000).toFixed(1)}s`,
        DAY.format(createdAt),
    ]
        .filter((fact) => fact !== null)
        .join('  ·  ')
}

export function TileMetadata({ image }: { readonly image: Creation }) {
    return (
        <>
            {image.version === undefined ? null : (
                <span className="pointer-events-none absolute right-3 bottom-3 rounded-full bg-surface/70 px-2 py-0.5 text-[10px] font-medium backdrop-blur-md">
                    v{image.version}
                </span>
            )}
            <span className="pointer-events-none absolute bottom-2.5 left-2.5 max-w-[calc(100%-4.5rem)] truncate rounded-full bg-surface/90 px-2.5 py-0.5 text-[11px] font-medium whitespace-pre text-ink/80 tabular-nums opacity-0 shadow-[0_4px_12px_-4px_var(--umber-glass-shadow)] backdrop-blur-md transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100">
                {facts(image)}
            </span>
        </>
    )
}
