import { Link } from '@tanstack/react-router'
import { useCallback, useState, type ChangeEvent, type FormEvent } from 'react'

import { Button } from '../../components/ui/button'
import { TextInput } from '../../components/ui/text-input'
import { formatCost } from '../create/pricing'
import { useLaunchKit } from './kit-context'
import { ANY_SCENE } from './scene'

/** The one thing in a kit that costs money, so its price stands next to it. */
export function SceneForm() {
    const { scene } = useLaunchKit()
    const [idea, setIdea] = useState('')

    const change = useCallback((event: ChangeEvent<HTMLInputElement>) => {
        setIdea(event.target.value)
    }, [])
    const make = useCallback(
        (event: FormEvent) => {
            event.preventDefault()
            void scene.make(idea)
        },
        [idea, scene],
    )

    if (scene.price === undefined) {
        return (
            <Button asChild variant="glass">
                <Link to="/settings">Connect a key to make a scene</Link>
            </Button>
        )
    }

    return (
        <form className="flex flex-col gap-2.5" onSubmit={make}>
            <TextInput
                aria-label="Scene"
                className="h-9 rounded-full"
                disabled={scene.making}
                onChange={change}
                placeholder={ANY_SCENE}
                value={idea}
            />
            <div className="flex items-center justify-end gap-2.5">
                <span className="text-[13px] font-medium text-muted tabular-nums">
                    {formatCost(scene.price)}
                </span>
                <Button disabled={scene.making} type="submit" variant="glass">
                    {scene.making ? 'Making the scene' : 'Make a scene'}
                </Button>
            </div>
        </form>
    )
}
