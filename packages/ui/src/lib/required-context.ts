import { createContext, useContext } from 'react'

/** A context that makes no sense without its provider, and the hook that reads it. */
export function requiredContext<Value>(name: string) {
    const Context = createContext<Value | null>(null)

    const useValue = (): Value => {
        const value = useContext(Context)

        if (value === null) {
            throw new Error(`Nothing around this provides ${name}`)
        }

        return value
    }

    return [Context, useValue] as const
}
