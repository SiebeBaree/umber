import { Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { useCallback } from 'react'

import { Button } from '../../components/ui/button'
import { Tooltip } from '../../components/ui/tooltip'
import { useLaunchKit } from './kit-context'

/** Lines the arrow itself up with the wordmark above it, rather than its round button. */
const CLASSES = '-ms-2'

/** One step back: from the boards to the looks, to the screenshots, to Templates. */
export function BackArrow() {
    const { change, kit } = useLaunchKit()

    const back = useCallback(() => {
        change((current) => ({
            ...current,
            step: current.step === 'boards' ? 'directions' : 'screens',
        }))
    }, [change])

    return (
        <Tooltip label="Back">
            {kit.step === 'screens' ? (
                <Button asChild className={CLASSES} size="icon" variant="ghost">
                    <Link aria-label="Back" to="/templates">
                        <ArrowLeft aria-hidden />
                    </Link>
                </Button>
            ) : (
                <Button
                    aria-label="Back"
                    className={CLASSES}
                    onClick={back}
                    size="icon"
                    variant="ghost"
                >
                    <ArrowLeft aria-hidden />
                </Button>
            )}
        </Tooltip>
    )
}
