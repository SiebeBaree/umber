import { keysThatRun } from '../../settings/key-owner'
import { findModel } from '../catalog'
import { MOST_COMPARED } from '../comparison'
import { formatCost } from '../pricing'
import type { Composer } from '../use-composer'
import type { PickerRow } from './groups'

/** "10 Feb". The date is a day on a calendar, not a moment, so no time zone may shift it. */
function dayOf(isoDate: string): string {
    return new Date(isoDate).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        timeZone: 'UTC',
    })
}

/** The end of the line: the price of one run, or the day the model stops. */
export function asideOf({ model, offer }: PickerRow, composer: Composer): string {
    if (model.retirement !== undefined) {
        return `Ends ${dayOf(model.retirement.on)}`
    }

    const cost = composer.priceOf(offer)

    return cost === null ? 'Varies' : formatCost(cost)
}

/** What a row cannot say in its own line: why it is dimmed, or what comes with it. */
export function noteOf({ locked, model }: PickerRow, composer: Composer, full: boolean) {
    if (!composer.fits(model)) {
        return `${model.name} takes no pictures`
    }

    if (full) {
        return `Compare up to ${MOST_COMPARED} models`
    }

    const next = model.retirement && findModel(composer.mode, model.retirement.replacedBy)
    const notes = [
        locked ? `Needs ${keysThatRun(model)}.` : undefined,
        model.restriction,
        next && `${next.name} replaces it.`,
    ].filter((note) => note !== undefined)

    return notes.length === 0 ? null : notes.join(' ')
}
