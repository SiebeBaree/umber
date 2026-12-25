import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import type { SpendQuestion } from '../packages/ui/src/features/mcp/contract'
import { SpendQuestionDialog } from '../packages/ui/src/features/mcp/spend-question-dialog'

const question: SpendQuestion = {
    jobs: ['first'],
    title: 'Claude Code wants to spend $3.30',
    detail: '24 pictures, Nano Banana 3',
    untilUsd: 5,
}
const onAnswer = vi.fn()
let root: Root

beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    vi.useFakeTimers()
    onAnswer.mockClear()
    const container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
})

afterEach(() => {
    act(() => root.unmount())
    document.body.replaceChildren()
    vi.useRealTimers()
})

function ask(asked: SpendQuestion) {
    act(() => root.render(<SpendQuestionDialog onAnswer={onAnswer} question={asked} />))
}

function press(label: string) {
    const button = [...document.querySelectorAll('button')].find(
        (candidate) => candidate.textContent === label,
    )
    act(() => button?.click())
}

test('a yes only counts for a question that was on screen long enough to read', () => {
    ask(question)
    press('Allow once')
    expect(onAnswer).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(600))
    // It grows under the pointer, so the time to read starts over.
    const grown = { ...question, jobs: ['first', 'second'], title: 'Claude Code wants $9.90' }
    ask(grown)
    press('Allow once')
    expect(onAnswer).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(600))
    press('Allow until $5.00 today')
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(grown, 'today')
})

test('Escape is a no, and no button is focused for a key press meant for something else', () => {
    ask(question)
    expect(document.activeElement?.getAttribute('role')).toBe('dialog')
    act(() => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(question, 'no')
})
