import type { AnalyticsBridge, AnalyticsEvent } from './contract'

type Track = AnalyticsBridge['track']

const nowhere: Track = () => {}

let send = nowhere

/** Called once at mount. Without a shell, as in a browser preview or a test, events go nowhere. */
export function setTracker(next: Track | undefined): void {
    send = next ?? nowhere
}

/** Tells the shell that something happened. It decides if that goes anywhere. */
export function track(event: AnalyticsEvent): void {
    send(event)
}
