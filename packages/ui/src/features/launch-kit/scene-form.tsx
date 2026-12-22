import { useCallback, useState, type ChangeEvent, type FormEvent } from 'react'

import { Button } from '../../components/ui/button'
import { TextInput } from '../../components/ui/text-input'
import { formatCost } from '../create/pricing'
import { useKeyGate } from '../templates/connect-key'
import { useLaunchKit } from './kit-context'
import { ANY_SCENE } from './scene'

/** The one thing in a kit that costs money, so its price stands next to it. */
export function SceneForm() {
    const { making, make, model, price } = useLaunchKit().scene
    const { dialog, withKey } = useKeyGate(model)
    const [idea, setIdea] = useState('')

    const change = useCallback((event: ChangeEvent<HTMLInputElement>) => {
        setIdea(event.target.value)
    }, [])
    const submit = useCallback(
        (event: FormEvent) => {
            event.preventDefault()
            withKey(() => {
                void make(idea)
            })
        },
        [idea, make, withKey],
    )

    return (
        <>
            <form className="flex flex-col gap-2.5" onSubmit={submit}>
                <TextInput
                    aria-label="Scene"
                    className="h-9 rounded-full"
                    onChange={change}
                    placeholder={ANY_SCENE}
                    readOnly={making}
                    value={idea}
                />
                <div className="flex items-center justify-end gap-2.5">
                    <span className="text-[13px] font-medium text-muted tabular-nums">
                        {formatCost(price)}
                    </span>
                    {/* As wide as the longer label, so the price stays put. */}
                    <Button className="min-w-38" disabled={making} type="submit" variant="glass">
                        {making ? 'Making the scene' : 'Make a scene'}
                    </Button>
                </div>
            </form>
            {/* Beside the form, not in it: a dialog's own form would submit this one too. */}
            {dialog}
        </>
    )
}
