import { useState } from 'react'

/** The latest value there was, for whatever goes on showing something on its way out. */
export function useLast<Value>(value: Value | null, first: Value): Value {
    const [last, setLast] = useState(value ?? first)

    if (value !== null && value !== last) {
        setLast(value)
    }

    return value ?? last
}
