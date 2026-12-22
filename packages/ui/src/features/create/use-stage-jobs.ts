import { useMemo } from 'react'

import { useGallery } from '../gallery/gallery-context'
import { NOTHING } from '../gallery/use-creations'
import { useGeneration, type GenerationJob } from '../generate/generation-context'

/**
 * The runs Create's stage shows. Templates shows its own. What has been deleted
 * since is left out, and a run goes with the last of its results.
 */
export function useStageJobs(): readonly GenerationJob[] {
    const { jobs } = useGeneration()
    const { creations } = useGallery()

    return useMemo(() => {
        const { gone } = creations ?? NOTHING

        return jobs
            .filter((job) => job.origin === 'create')
            .flatMap((job) => {
                if (job.status === 'running' || !job.outputs.some(({ id }) => gone.has(id))) {
                    return [job]
                }

                const outputs = job.outputs.filter(({ id }) => !gone.has(id))

                return outputs.length === 0 ? [] : [{ ...job, outputs }]
            })
    }, [creations, jobs])
}
