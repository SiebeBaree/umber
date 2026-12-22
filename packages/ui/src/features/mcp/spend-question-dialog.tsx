import { useCallback, useEffect, useRef } from 'react'

import { Button } from '../../components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../components/ui/dialog'
import type { AnsweredQuestion, SpendAnswer, SpendQuestion } from './contract'

/**
 * An agent wants to spend more than a dollar, and waits for a yes. It can come up
 * at any moment, over any page, while the person is busy with something else.
 */

/** How long a question has to be on screen before a yes counts. */
const TIME_TO_READ = 500

/** A question that appeared or grew under the pointer was not read yet, so a yes is dropped. */
function useReadGuard(question: SpendQuestion | null) {
    const changedAt = useRef(0)
    const shown = question?.jobs.join()

    useEffect(() => {
        changedAt.current = Date.now()
    }, [shown])

    return useCallback(() => Date.now() - changedAt.current >= TIME_TO_READ, [])
}

/** Focus goes to the panel itself: a Space or Enter meant for a prompt must not answer. */
function focusPanel(event: Event) {
    event.preventDefault()

    if (event.currentTarget instanceof HTMLElement) {
        event.currentTarget.focus()
    }
}

/** A click next to the dialog is no answer. Escape is a no. */
function stayOpen(event: Event) {
    event.preventDefault()
}

export interface SpendQuestionDialogProps {
    readonly question: SpendQuestion | null
    readonly onAnswer: (question: AnsweredQuestion, answer: SpendAnswer) => void
}

export function SpendQuestionDialog({ onAnswer, question }: SpendQuestionDialogProps) {
    const wasRead = useReadGuard(question)

    // The panel keeps its words through the exit animation. Written during render,
    // which is safe because the same input always produces the same value.
    const lastShown = useRef(question)

    if (question !== null) {
        lastShown.current = question
    }

    const answer = useCallback(
        (value: SpendAnswer) => {
            if (question !== null && (value === 'no' || wasRead())) {
                onAnswer(question, value)
            }
        },
        [onAnswer, question, wasRead],
    )
    const allowOnce = useCallback(() => answer('once'), [answer])
    const allowToday = useCallback(() => answer('today'), [answer])
    const refuse = useCallback(() => answer('no'), [answer])

    return (
        <Dialog onOpenChange={refuse} open={question !== null}>
            <DialogContent
                className="outline-none"
                onInteractOutside={stayOpen}
                onOpenAutoFocus={focusPanel}
                showClose={false}
            >
                <DialogTitle className="pe-0">{lastShown.current?.title}</DialogTitle>
                <DialogDescription>{lastShown.current?.detail}</DialogDescription>

                <div className="mt-6 flex justify-end gap-2">
                    <Button onClick={refuse} size="sm" variant="ghost">
                        No
                    </Button>
                    <Button onClick={allowToday} size="sm" variant="glass">
                        Allow until ${lastShown.current?.untilUsd.toFixed(2)} today
                    </Button>
                    <Button onClick={allowOnce} size="sm">
                        Allow once
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    )
}
