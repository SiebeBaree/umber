import { useCallback } from 'react'

import { saveFile } from '../../lib/save-file'
import { zipStored, type ZipFile } from '../gallery/zip'
import { useNotifications } from '../notifications/notifications-context'
import type { BriefStage } from './brief-set'
import type { BarStep } from './template-bar'
import { showsPrompt, type Shot, type ShotCard } from './template-set'
import type { BriefApi } from './use-brief'

export interface BriefStepInput {
    readonly stage: BriefStage
    readonly brief: BriefApi
    readonly busy: boolean
    /** False while the bar lacks what this template cannot start without. */
    readonly complete: boolean
    /** What a new set starts with, which is what Make is priced on. */
    readonly cards: readonly ShotCard[]
    /** The shots on screen. */
    readonly shown: readonly Shot[]
    readonly start: () => void
    readonly make: (ids: readonly string[]) => void
    readonly exportAs: { readonly name: string; readonly files: () => Promise<readonly ZipFile[]> }
}

/** What the button of a brief's bar does right now, for the stages every such template shares. */
export function useBriefStep(input: BriefStepInput): BarStep | null {
    const { brief, busy, cards, complete, exportAs, make, shown, stage, start } = input
    const { files, name } = exportAs
    const { notify } = useNotifications()
    const references = brief.photos.length

    const save = useCallback(async () => {
        try {
            saveFile(await zipStored(await files(), new Date()), name)
        } catch {
            notify('The export did not work', 'Your pictures are still in the gallery.')
        }
    }, [files, name, notify])

    if (stage === 'start') {
        return {
            label: 'Make',
            run: start,
            paid: true,
            disabled: !complete || busy,
            price: { cards, references },
        }
    }

    if (stage === 'prompts') {
        const waiting = shown.filter((shot) => showsPrompt(shot))

        return {
            label: 'Make',
            run: () => {
                make(waiting.map((shot) => shot.id))
            },
            paid: true,
            price: { cards: waiting.map((shot) => shot.card), references },
        }
    }

    return stage === 'done'
        ? {
              label: 'Export',
              run: () => {
                  void save()
              },
          }
        : null
}
