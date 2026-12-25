import { cn } from '../../lib/cn'

interface SwitchProps {
    readonly label: string
    readonly checked: boolean
    readonly disabled?: boolean
    readonly onChange: (checked: boolean) => void
}

export function Switch({ checked, disabled = false, label, onChange }: SwitchProps) {
    return (
        <button
            aria-checked={checked}
            aria-label={label}
            className={cn(
                'flex h-6.5 w-11 shrink-0 rounded-full p-0.75 transition-colors duration-200 disabled:opacity-45',
                checked ? 'bg-accent' : 'bg-fill-strong',
            )}
            disabled={disabled}
            onClick={() => onChange(!checked)}
            role="switch"
            type="button"
        >
            <span
                className={cn(
                    'size-5 rounded-full bg-white shadow-low transition-transform duration-350 ease-spring',
                    checked && 'translate-x-4.5',
                )}
            />
        </button>
    )
}
