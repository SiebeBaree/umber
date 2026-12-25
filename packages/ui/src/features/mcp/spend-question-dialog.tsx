import { Button } from '../../components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../components/ui/dialog'
import { useLast } from '../../lib/use-last'
import { useReadGuard } from '../../lib/use-read-guard'
import type { AnsweredQuestion, SpendAnswer, SpendQuestion } from './contract'

interface SpendQuestionDialogProps {
    readonly question: SpendQuestion | null
    readonly onAnswer: (question: AnsweredQuestion, answer: SpendAnswer) => void
}

/**
 * An agent wants to spend more than a dollar, and waits for a yes. It can come up
 * at any moment, over any page, while the person is busy with something else.
 */
export function SpendQuestionDialog({ onAnswer, question }: SpendQuestionDialogProps) {
    const wasRead = useReadGuard(question?.jobs.join())
    // The panel keeps its words while it closes.
    const shown = useLast(question, null)

    const answer = (value: SpendAnswer) => {
        if (question !== null && (value === 'no' || wasRead())) {
            onAnswer(question, value)
        }
    }

    return (
        <Dialog onOpenChange={() => answer('no')} open={question !== null}>
            <DialogContent
                // A click next to it is no answer. Escape is a no.
                onInteractOutside={(event) => event.preventDefault()}
            >
                <DialogTitle className="text-heading font-semibold">{shown?.title}</DialogTitle>
                <DialogDescription className="pt-1.5 text-soft">{shown?.detail}</DialogDescription>
                <div className="flex items-center justify-end gap-2 pt-5">
                    <Button look="quiet" onClick={() => answer('no')}>
                        No
                    </Button>
                    <Button onClick={() => answer('today')}>
                        Allow until ${shown?.untilUsd.toFixed(2)} today
                    </Button>
                    <Button look="accent" onClick={() => answer('once')}>
                        Allow once
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    )
}
