import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    type Dispatch,
    type ReactNode,
    type SetStateAction,
} from 'react'

import { EMPTY_KIT, type Board, type Kit } from './kit'
import { usePictures } from './use-pictures'
import { useScene, type SceneApi } from './use-scene'

/**
 * The launch kit of this session, held above the router so it is still there
 * after a look at the gallery. It is never written to disk.
 */
interface LaunchKitApi {
    readonly kit: Kit
    /** Applies one of the changes in `kit.ts`. */
    readonly change: Dispatch<SetStateAction<Kit>>
    readonly addPictures: (files: readonly File[]) => Promise<void>
    readonly scene: SceneApi
    /** Forgets the kit. For Erase all data. */
    readonly reset: () => void
}

const LaunchKitContext = createContext<LaunchKitApi | null>(null)

/** Frees the files of screenshots that left the kit. */
function useReleaseUrls(boards: readonly Board[]) {
    const held = useRef<readonly Board[]>([])

    useEffect(() => {
        const kept = new Set(boards.map((board) => board.url))

        for (const { url } of held.current) {
            if (!kept.has(url)) {
                URL.revokeObjectURL(url)
            }
        }

        held.current = boards
    }, [boards])
}

export function LaunchKitProvider({ children }: { readonly children: ReactNode }) {
    const [kit, change] = useState(EMPTY_KIT)
    const addPictures = usePictures(kit, change)
    const scene = useScene(kit, change)

    useReleaseUrls(kit.boards)

    const reset = useCallback(() => {
        change(EMPTY_KIT)
    }, [])

    const value = useMemo<LaunchKitApi>(
        () => ({ kit, change, addPictures, scene, reset }),
        [kit, addPictures, scene, reset],
    )

    return <LaunchKitContext.Provider value={value}>{children}</LaunchKitContext.Provider>
}

export function useLaunchKit(): LaunchKitApi {
    const api = useContext(LaunchKitContext)

    if (api === null) {
        throw new Error('useLaunchKit must be used inside a LaunchKitProvider')
    }

    return api
}
