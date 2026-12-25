import type { ReactNode } from 'react'

import { requiredContext } from '../../lib/required-context'
import { useLast } from '../../lib/use-last'
import { useLatest } from '../../lib/use-latest'
import { useWhen } from '../../lib/use-when'
import { useGallery } from '../gallery/gallery-context'
import type { Creation } from '../gallery/records'
import { jobsOf, runSlots } from '../gallery/slots'
import { firstsOf } from '../gallery/versions'
import { useGeneration } from '../generate/generation-context'
import { useGo, useWhere, type Where } from '../navigation/where'
import type { Notice } from '../notifications/notifications-context'
import { againChoices, editChoices } from './settings/choices-of'
import type { Choices } from './settings/schema'
import { useStoredSettings } from './settings/use-stored-settings'
import { useComposer, type Composer } from './use-composer'
import { contentsOf, isBlank, NEW, useDrafts, type Draft } from './use-drafts'
import { useSend, type Sending } from './use-send'
import { useReplace, useStarts, type Starts } from './use-starts'

/**
 * What an empty prompt says, and what it is filled with when someone presses send
 * all the same. It never costs anyone a picture they did not ask for.
 */
const EXAMPLE = 'An orange dune under a pale blue sky'
const EXAMPLE_WITH_PICTURES = 'More like this'

/** The pages the big composer is on: New, and a run with all its pictures. */
function composedAt(where: Where): string | null {
    if (where.page === 'run' && where.piece === undefined) {
        return where.run
    }

    return where.page === 'new' ? NEW : null
}

interface CreateApi extends Starts {
    readonly composer: Composer
    readonly sending: Sending
    readonly placeholder: string
    /** What is in the bar of one picture. */
    readonly draftAbout: (creation: Creation) => Draft
    readonly giveBack: GiveBack
    /** Empties every bar for good. */
    readonly forget: () => void
}

const [CreateContext, useCreate] = requiredContext<CreateApi>('the composer')

export { useCreate }

/** The run on show, if there is one: what it was asked for, and whether nothing came of it. */
function useRun(place: string, usual: Choices) {
    const { jobs } = useGeneration()
    const gallery = useGallery()
    const all = [...jobsOf(place, jobs), ...firstsOf(place, gallery)]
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
        isEmpty:
            place !== NEW &&
            gallery.state !== 'reading' &&
            runSlots(place, jobs, gallery).length === 0,
    }
}

type GiveBack = (run: string, place: string) => Notice['action']

/**
 * Brings what a run could not make back to a bar. When there is something else in
 * it by now, that stays, and the notice about the run offers to replace it.
 */
function useGiveBack({ at }: ReturnType<typeof useDrafts>): GiveBack {
    const replace = useReplace()
    const putBack = useLatest((run: string, place: string) =>
        replace(at(place), contentsOf(at(run))),
    )

    return useLatest((run, place) => {
        const bar = at(place)
        const isFree = isBlank(bar)

        if (isFree) {
            bar.change(contentsOf(at(run)))
        }

        return isFree ? undefined : { label: 'Use these words', run: () => putBack(run, place) }
    })
}

/** Sends to a run of its own and goes there. When nothing comes of it, all of it is back on New. */
function useRuns(composer: Composer, giveBack: GiveBack, example: string): Sending {
    const { draft } = composer
    const { place } = draft
    const go = useGo()
    const where = useWhere()
    const isNew = place === NEW

    // Large pictures take a moment, and by then someone can be busy with something else.
    const show = useLatest((run: string, from: string) => {
        if (composedAt(where) === from) {
            go.to({ page: 'run', run })
        }
    })

    const { blocker, send } = useSend(composer, {
        onSent: (run) => {
            draft.sendTo(run, isNew ? { mode: draft.mode, compared: draft.compared } : {})
            show(run, place)
        },
        onNothing: (run) => giveBack(run, NEW),
    })

    return {
        blocker,
        send: () => {
            if (isNew && draft.words.trim() === '') {
                draft.change({ words: example })
            } else {
                send()
            }
        },
    }
}

/**
 * The composer of New and of every run. A run starts with everything it was sent
 * with, so its page is where someone goes on from.
 */
export function CreateProvider({ children }: { readonly children: ReactNode }) {
    const go = useGo()
    const here = composedAt(useWhere())
    const place = useLast(here, NEW)
    const [{ image, video }] = useStoredSettings()
    const drafts = useDrafts()
    const giveBack = useGiveBack(drafts)
    const run = useRun(place, { image, video })
    const composer = useComposer(drafts.at(place, run.usual))
    const placeholder = composer.draft.pictures.length === 0 ? EXAMPLE : EXAMPLE_WITH_PICTURES
    const sending = useRuns(composer, giveBack, placeholder)
    const starts = useStarts(drafts.at(NEW))

    useWhen(run.isEmpty && here === place, () => go.to({ page: 'new' }, { replace: true }))

    const api: CreateApi = {
        ...starts,
        composer,
        sending,
        placeholder,
        draftAbout: (creation) =>
            drafts.at(creation.id, {
                mode: creation.kind,
                choices: editChoices(creation, { image, video }),
            }),
        giveBack,
        forget: drafts.forget,
    }

    return <CreateContext value={api}>{children}</CreateContext>
}
