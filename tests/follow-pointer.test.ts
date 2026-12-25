import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { followPointer } from '../packages/ui/src/features/gallery/follow-pointer'

/** A press that moves is a drag and not a click, however it ends. */

const move = vi.fn<(event: PointerEvent) => void>()
const end = vi.fn<(isDropped: boolean) => void>()
const onClick = vi.fn<() => void>()

/** The pointer, and the click a browser sends when it goes up. */
const point = (type: 'pointermove' | 'pointerup', clientX = 0) =>
    document.body.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX }))
const letGo = () => {
    point('pointerup')
    document.body.click()
}

beforeEach(() => {
    vi.clearAllMocks()
    document.body.addEventListener('click', onClick)
    followPointer({ clientX: 0, clientY: 0 }, () => ({ move, end }))
})

afterEach(() => {
    document.body.removeEventListener('click', onClick)
})

test('a hand that is not quite still clicks', () => {
    point('pointermove', 3)
    letGo()

    expect(move).not.toHaveBeenCalled()
    expect(onClick).toHaveBeenCalledTimes(1)
})

test('what is dragged is dropped where the pointer goes up', () => {
    point('pointermove', 20)
    letGo()

    expect(end.mock.calls).toEqual([[true]])
    expect(onClick).not.toHaveBeenCalled()
})

test('Escape calls it off, and letting go after that opens nothing', () => {
    point('pointermove', 20)
    document.body.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Escape' }))
    point('pointermove', 40)
    letGo()

    expect(end.mock.calls).toEqual([[false]])
    expect(move).toHaveBeenCalledTimes(1)
    expect(onClick).not.toHaveBeenCalled()
})
