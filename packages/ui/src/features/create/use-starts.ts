import type { Creation } from '../gallery/records'
import { useGo } from '../navigation/where'
import { PASSING_MS, undoWith, useNotifications } from '../notifications/notifications-context'
import { pictureOf } from '../pictures/files'
import { toAsset } from './asset-fit'
import { againChoices } from './settings/choices-of'
import { contentsOf, isBlank, NEW, type Contents, type Draft } from './use-drafts'

/** Every way to New with something in the bar already. */
export interface Starts {
    /** Takes pictures along to what is there. */
    readonly take: (pictures: readonly Creation[]) => void
    /** Starts over with these words. */
    readonly startWith: (words: string) => void
    /** Starts over with everything a creation was made with. */
    readonly reuse: (creation: Creation) => void
}

/** Puts something else in the bar of New or of a picture, and shows it. What was there can be brought back. */
export function useReplace() {
    const { notify } = useNotifications()
    const go = useGo()

    return (bar: Draft, next: Partial<Contents>) => {
        const before = contentsOf(bar)

        bar.change(next)
        go.to(bar.place === NEW ? { page: 'new' } : { page: 'gallery', piece: bar.place })

        if (!isBlank(before)) {
            notify({
                title: 'Replaced what was in the bar',
                action: undoWith(() => bar.change(before)),
                lifetime: PASSING_MS,
            })
        }
    }
}

/** `fresh` is what is in the bar of New. */
export function useStarts(fresh: Draft): Starts {
    const { notify } = useNotifications()
    const go = useGo()
    const replace = useReplace()

    const take = async (taken: readonly Creation[]) => {
        try {
            const files = await Promise.all(taken.map((each) => pictureOf(each)))
            const added = files.map((file) => toAsset(file, 'reference'))

            fresh.change(({ pictures }) => ({ pictures: [...pictures, ...added] }))
            go.to({ page: 'new' })
        } catch {
            notify({ title: 'Umber could not open this picture', body: 'Try again.' })
        }
    }

    return {
        take: (taken) => void take(taken),
        startWith: (words) => replace(fresh, { words, pictures: [] }),
        reuse: (creation) =>
            replace(fresh, {
                words: creation.prompt,
                pictures: [],
                mode: creation.kind,
                choices: againChoices(creation, fresh.choices),
                compared: [],
            }),
    }
}
