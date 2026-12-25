import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { fitAssets, placed, plural, toAsset, type AssetSlot, type ComposerAsset } from './asset-fit'
import type { Model } from './catalog'
import { roomFor, type AssetRoom, type ComposerSource } from './source'

/**
 * The files attached to the current prompt, each in a slot: plain reference
 * images, and for video models the start and end frames. The slots are what
 * the provider integrations key on, so what a tile is labelled here is exactly
 * what the API will be told it is. The fitting rules live in `asset-fit`.
 */

export type { AssetSlot, ComposerAsset } from './asset-fit'

export interface ComposerAssets {
    readonly assets: readonly ComposerAsset[]
    readonly capabilities: AssetRoom
    /** One short line about what the last change did to the set, if anything. */
    readonly notice: string | null
    /** Adds a line there about something else the pictures changed. */
    readonly say: (notice: string) => void
    readonly add: (files: readonly File[], slot: AssetSlot) => void
    /** Replaces the whole set, for a draft that brings its own pictures. */
    readonly load: (files: readonly File[]) => void
    readonly remove: (id: string) => void
}

/** How long a notice stays before clearing itself, in milliseconds. */
const NOTICE_MS = 6000

/** A notice is a moment, not a state; it clears itself. */
function useNotice() {
    const [notice, setNotice] = useState<string | null>(null)

    useEffect(() => {
        if (notice === null) {
            return
        }

        const timer = setTimeout(() => {
            setNotice(null)
        }, NOTICE_MS)

        return () => {
            clearTimeout(timer)
        }
    }, [notice])

    const say = useCallback((line: string) => {
        setNotice((current) => {
            if (current === null) return line

            return current.includes(line) ? current : `${current} ${line}`
        })
    }, [])

    return { notice, setNotice, say }
}

/**
 * The attached list and the one door into changing it. `commit` keeps a ref in
 * step with the state — so `add` can read the current list synchronously —
 * and revokes the object URLs of whatever just left the set.
 */
function useAssetList() {
    const [assets, setAssets] = useState<readonly ComposerAsset[]>([])
    const assetsRef = useRef<readonly ComposerAsset[]>(assets)

    const commit = useCallback((next: readonly ComposerAsset[]) => {
        for (const asset of assetsRef.current) {
            if (!next.some((kept) => kept.id === asset.id)) {
                URL.revokeObjectURL(asset.previewUrl)
            }
        }

        assetsRef.current = next
        setAssets(next)
    }, [])

    useEffect(
        () => () => {
            for (const asset of assetsRef.current) {
                URL.revokeObjectURL(asset.previewUrl)
            }
        },
        [],
    )

    const remove = useCallback(
        (id: string) => {
            commit(assetsRef.current.filter((asset) => asset.id !== id))
        },
        [assetsRef, commit],
    )

    const load = useCallback(
        (files: readonly File[]) => {
            commit(files.map((file) => toAsset(file, 'reference')))
        },
        [commit],
    )

    return { assets, assetsRef, commit, load, remove }
}

type AssetList = ReturnType<typeof useAssetList>

/**
 * Switching models refits what is already attached, and a loaded set is fitted
 * the same way, telling the user about anything the model made us let go of.
 */
function useModelRefit(
    model: Model,
    room: AssetRoom,
    { assets, commit }: AssetList,
    setNotice: (notice: string) => void,
) {
    useEffect(() => {
        const fit = fitAssets(assets, room, model.name)

        if (fit.kept !== assets) {
            commit(fit.kept)
        }

        if (fit.notice !== null) {
            setNotice(fit.notice)
        }
    }, [model.name, room, assets, commit, setNotice])
}

export function useComposerAssets(
    model: Model,
    source: ComposerSource | undefined,
): ComposerAssets {
    const capabilities = useMemo(() => roomFor(model, source), [model, source])
    const { notice, say, setNotice } = useNotice()
    const list = useAssetList()
    const { assets, assetsRef, commit, load, remove } = list

    useModelRefit(model, capabilities, list, setNotice)

    const add = useCallback(
        (picked: readonly File[], slot: AssetSlot) => {
            const accepted = picked.filter((file) => capabilities.types.includes(file.type))
            const notices: string[] = []

            if (accepted.length < picked.length) {
                const gone = picked.length - accepted.length
                notices.push(`Skipped ${gone} ${plural(gone)} ${model.name} doesn't take.`)
            }

            const placement = placed(assetsRef.current, accepted, slot, capabilities, model.name)

            if (placement.next !== null) {
                commit(placement.next)
            }

            if (placement.notice !== null) {
                notices.push(placement.notice)
            }

            if (notices.length > 0) {
                setNotice(notices.join(' '))
            }
        },
        [assetsRef, capabilities, commit, model.name, setNotice],
    )

    return { assets, capabilities, notice, say, add, load, remove }
}
