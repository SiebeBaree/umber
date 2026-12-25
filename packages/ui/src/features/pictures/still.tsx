import { cn } from '../../lib/cn'
import type { Creation } from '../gallery/records'
import { useThumb } from './thumbs'

/** The small copy of a creation, for wherever it only has to be recognised. */
export function Still({
    className,
    creation,
}: {
    readonly creation: Creation
    readonly className?: string
}) {
    const thumb = useThumb(creation)

    return thumb === undefined ? (
        <span className={cn('unmade block', className)} />
    ) : (
        <img alt="" className={cn('edged-still block', className)} draggable={false} src={thumb} />
    )
}
