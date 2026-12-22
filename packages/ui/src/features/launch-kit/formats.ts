import { deviceOf, isLandscape, type Device, type Size } from './devices'

/**
 * Every picture a kit turns into: for whom, at which exact size and under which
 * name. Sizes are the ones each store asks for, checked on 22 December 2026:
 * developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications
 * support.google.com/googleplay/android-developer/answer/9866151
 * producthunt.com/launch/preparing-for-launch
 */
interface Target {
    /** A folder in the zip, or the file itself when only the first board goes in. */
    readonly path: string
    readonly size: Size
    /** Which screenshots it takes: all of the first kind listed that the kit has. Without it, every one. */
    readonly devices?: readonly Device[]
    /** The store takes this one lying down too, so it turns with its screenshot. */
    readonly turns?: true
    /** One picture, of the first board. */
    readonly hero?: true
}

export const FORMATS = {
    appStore: {
        name: 'App Store',
        targets: [
            {
                path: 'app-store/iphone-6.9',
                size: { width: 1320, height: 2868 },
                devices: ['phone'],
                turns: true,
            },
            {
                path: 'app-store/ipad-13',
                size: { width: 2064, height: 2752 },
                devices: ['tablet'],
                turns: true,
            },
            {
                path: 'app-store/mac',
                size: { width: 2880, height: 1800 },
                devices: ['desktop'],
            },
            // Apple asks for both from April 2027 on. Until an app has its own
            // screenshots of an iPhone Duo, the ones of an iPhone stand in.
            {
                path: 'app-store/iphone-duo-outside',
                size: { width: 1398, height: 2034 },
                devices: ['duo', 'phone'],
                turns: true,
            },
            {
                path: 'app-store/iphone-duo-inside',
                size: { width: 2007, height: 2853 },
                devices: ['duo', 'phone'],
                turns: true,
            },
        ],
    },
    googlePlay: {
        name: 'Google Play',
        targets: [
            {
                path: 'google-play/feature-graphic',
                size: { width: 1024, height: 500 },
                hero: true,
            },
            {
                path: 'google-play/phone',
                size: { width: 1080, height: 1920 },
                turns: true,
            },
        ],
    },
    social: {
        name: 'Social',
        targets: [
            {
                path: 'social/share-1200x630',
                size: { width: 1200, height: 630 },
                hero: true,
            },
            { path: 'social/post-1080x1350', size: { width: 1080, height: 1350 } },
        ],
    },
    productHunt: {
        name: 'Product Hunt',
        targets: [{ path: 'product-hunt', size: { width: 1270, height: 760 } }],
    },
} as const satisfies Readonly<
    Record<string, { readonly name: string; readonly targets: readonly Target[] }>
>

export type FormatId = keyof typeof FORMATS

export const FORMAT_IDS = Object.keys(FORMATS) as readonly FormatId[]

/** One finished picture. */
export interface Sheet {
    /** Its name in the zip, without the extension. */
    readonly path: string
    readonly size: Size
    /** The boards that stand in one row with it, as places in the kit. */
    readonly row: readonly number[]
    /** Its own place in that row. */
    readonly place: number
    readonly hero: boolean
}

/** The boards a target takes, as places in the kit. */
function rowOf(target: Target, shots: readonly Size[]): readonly number[] {
    const places = shots.map((_, place) => place)
    const kind = target.devices?.find((device) => shots.some((shot) => deviceOf(shot) === device))

    if (target.devices === undefined) {
        return places
    }

    return shots.flatMap((shot, place) => (deviceOf(shot) === kind ? [place] : []))
}

function sheetsOf(target: Target, shots: readonly Size[]): readonly Sheet[] {
    const row = rowOf(target, shots)
    const { height, width } = target.size

    return row.slice(0, target.hero === true ? 1 : row.length).map((board, place) => {
        const shot = shots[board]
        const turned = target.turns === true && shot !== undefined && isLandscape(shot)

        return {
            path:
                target.hero === true
                    ? target.path
                    : `${target.path}/${String(place + 1).padStart(2, '0')}`,
            size: turned ? { width: height, height: width } : target.size,
            row,
            place,
            hero: target.hero === true,
        }
    })
}

/** Everything the zip holds. */
export function everySheet(shots: readonly Size[]): readonly Sheet[] {
    return FORMAT_IDS.flatMap((id) =>
        FORMATS[id].targets.flatMap((target) => sheetsOf(target, shots)),
    )
}

/**
 * What the page shows for a format: its single pictures and then every board
 * once, in the order of the kit. The App Store wants an iPhone board at three
 * sizes, and the first one stands for all of them.
 */
export function shownSheets(format: FormatId, shots: readonly Size[]): readonly Sheet[] {
    const sheets = FORMATS[format].targets.flatMap((target) => sheetsOf(target, shots))
    const boards = shots.flatMap((_, board) => {
        const sheet = sheets.find((one) => !one.hero && one.row[one.place] === board)

        return sheet === undefined ? [] : [sheet]
    })

    return [...sheets.filter((sheet) => sheet.hero), ...boards]
}
