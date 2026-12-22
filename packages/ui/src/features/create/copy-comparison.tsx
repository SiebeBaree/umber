import { Check, Copy } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { Button } from '../../components/ui/button'
import { Tooltip } from '../../components/ui/tooltip'
import type { GenerationJob } from '../generate/generation-context'
import { useNotifications } from '../notifications/notifications-context'
import { comparePicture } from './compare-picture'
import { detailOf, pictureOf } from './compared-run'
import { secondsOf } from './use-elapsed'

/** How long the button says that it worked. */
const COPIED_MS = 1800

/** The whole row as one picture on the clipboard. */
export function CopyComparison({ jobs }: { readonly jobs: readonly GenerationJob[] }) {
    const { notify } = useNotifications()
    const [copied, setCopied] = useState(false)

    useEffect(() => {
        if (!copied) {
            return
        }

        const timer = setTimeout(() => setCopied(false), COPIED_MS)

        return () => {
            clearTimeout(timer)
        }
    }, [copied])

    const copy = useCallback(() => {
        const parts = jobs.flatMap((job) => {
            const picture = pictureOf(job)

            return picture === undefined || job.status !== 'done'
                ? []
                : [{ url: picture.url, name: job.modelName, detail: detailOf(job, secondsOf(job)) }]
        })

        const write = async () => {
            try {
                await navigator.clipboard.write([
                    new ClipboardItem({ 'image/png': comparePicture(parts) }),
                ])
                setCopied(true)
            } catch {
                notify('Could not copy the picture', 'Try again with Umber in front.')
            }
        }

        void write()
    }, [jobs, notify])

    return (
        <Tooltip label={copied ? 'Copied' : 'Copy as one picture'}>
            <Button aria-label="Copy as one picture" onClick={copy} size="icon-sm" variant="ghost">
                {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
            </Button>
        </Tooltip>
    )
}
