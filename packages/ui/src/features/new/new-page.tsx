import { cn } from '../../lib/cn'
import { CENTRE } from '../bar/use-spring-box'
import { useProfile } from '../profile/use-profile'

/** An empty page and one question. The bar that answers it hangs over this. */
export function NewPage({ isAway }: { readonly isAway: boolean }) {
    const { name } = useProfile()

    return (
        <div className="absolute inset-0" inert={isAway}>
            <h1
                className={cn(
                    'absolute inset-x-0 pb-7 text-center text-title font-semibold transition-[opacity,translate] duration-200 ease-settle',
                    isAway && '-translate-y-2 opacity-0 duration-100',
                )}
                style={{ bottom: `${(1 - CENTRE) * 100}%` }}
            >
                What will you create today{name === null ? '' : `, ${name}`}?
            </h1>
        </div>
    )
}
