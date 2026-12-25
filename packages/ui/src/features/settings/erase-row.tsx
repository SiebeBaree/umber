import { useState } from 'react'

import { Button } from '../../components/ui/button'
import { pictureCount } from '../../lib/picture-count'
import { useReadGuard } from '../../lib/use-read-guard'
import { onEscape } from '../../lib/use-shortcut'
import { useWhen } from '../../lib/use-when'
import { useGallery } from '../gallery/gallery-context'
import { useHost } from '../host/host-context'
import { useWhere } from '../navigation/where'
import { useNotifications, type Notice } from '../notifications/notifications-context'
import { EraseError, useEraseEverything } from './erase-everything'
import { Row } from './rows'

const NOT_ALL_ERASED: Notice = { title: 'Some of it could not be erased', body: 'Try again.' }

interface QuestionProps {
    readonly isErasing: boolean
    readonly onErase: () => void
    readonly onKeep: () => void
}

/** On the line itself, with how much would go. A second click on the same spot keeps everything. */
function Question({ isErasing, onErase, onKeep }: QuestionProps) {
    const { deleted, kept } = useGallery()
    const { library } = useHost()
    const question = `Erase ${pictureCount(kept.length + deleted.length)}, your folders and keys for good?`
    const wasRead = useReadGuard(question)

    return (
        <Row
            title={
                <>
                    {question}
                    {library === undefined ? null : (
                        <span className="block font-normal">Copies on disk go to the trash.</span>
                    )}
                </>
            }
        >
            <Button
                disabled={isErasing}
                look="danger"
                onClick={() => {
                    if (wasRead()) {
                        onErase()
                    }
                }}
                onKeyDown={onEscape(onKeep)}
            >
                Erase
            </Button>
            <Button
                // Enter and Space land on the harmless one.
                // oxlint-disable-next-line jsx-a11y/no-autofocus
                autoFocus
                disabled={isErasing}
                onClick={onKeep}
                onKeyDown={onEscape(onKeep)}
            >
                Keep them
            </Button>
        </Row>
    )
}

export function EraseRow() {
    const { notify } = useNotifications()
    const { page } = useWhere()
    const eraseEverything = useEraseEverything()
    const [step, setStep] = useState<'rest' | 'asking' | 'erasing'>('rest')
    const rest = () => setStep('rest')

    // Whoever comes back to this page is asked again.
    useWhen(page !== 'settings' && step === 'asking', rest)

    const erase = async () => {
        setStep('erasing')

        try {
            await eraseEverything()
        } catch (error: unknown) {
            notify(error instanceof EraseError ? error.notice : NOT_ALL_ERASED)
        }

        rest()
    }

    return step === 'rest' ? (
        <Row detail="Pictures, folders and keys" title="Erase everything">
            <Button onClick={() => setStep('asking')}>Erase</Button>
        </Row>
    ) : (
        <Question isErasing={step === 'erasing'} onErase={() => void erase()} onKeep={rest} />
    )
}
