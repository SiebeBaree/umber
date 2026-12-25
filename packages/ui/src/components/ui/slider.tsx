import type { CSSProperties } from 'react'

interface SliderProps {
    readonly label: string
    /** Everything it can stand at, in order. */
    readonly steps: readonly number[]
    readonly value: number
    readonly onChange: (value: number) => void
}

/** A length on a line. It stands only where there is a step. */
export function Slider({ label, onChange, steps, value }: SliderProps) {
    const last = steps.length - 1
    const at = Math.max(0, steps.indexOf(value))

    return (
        <input
            aria-label={label}
            // Where it stands in the row of steps means nothing to whoever hears it.
            aria-valuetext={`${value}`}
            className="drag-line h-8.5 w-28 text-accent"
            max={last}
            min={0}
            onChange={({ target }) => onChange(steps[target.valueAsNumber] ?? value)}
            step={1}
            style={{ '--at': at / Math.max(1, last) } as CSSProperties}
            type="range"
            value={at}
        />
    )
}
