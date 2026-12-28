import { useGallery } from '../gallery/gallery-context'
import { jobsOf, runSlots } from '../gallery/slots'
import { firstsOf } from '../gallery/versions'
import { useGeneration } from '../generate/generation-context'
import { againChoices } from './settings/choices-of'
import type { Choices } from './settings/schema'
import { NEW } from './use-drafts'

/** The run on show, if there is one: what it was asked for, and what came of it by now. */
export function useRun(place: string, usual: Choices) {
    const { jobs } = useGeneration()
    const gallery = useGallery()
    const here = jobsOf(place, jobs)
    const made = firstsOf(place, gallery)
    const all = [...here, ...made]
    const [asked] = all
    const [, ...compared] = new Set(all.map(({ modelId }) => modelId))

    return {
        // For one from before Umber started, or of an agent. What was sent from here is known in full.
        usual: asked && {
            words: asked.prompt,
            mode: asked.kind,
            choices: againChoices(asked, usual),
            compared,
        },
        running: here.filter((job) => job.status === 'running'),
        hasMade: made.length > 0,
        isEmpty:
            place !== NEW &&
            gallery.state !== 'reading' &&
            runSlots(place, jobs, gallery).length === 0,
    }
}
