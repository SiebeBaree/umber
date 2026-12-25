import { expect, test } from 'vitest'

import { GAP, justify } from '../packages/ui/src/features/gallery/justify'

/** The wall: rows from side to side, with every picture whole. */

const WIDTH = 1200
const RATIOS = [1.5, 0.66, 1, 1.78, 0.56, 1.5, 1, 1, 1.5, 0.75, 1.33]

test('every full row ends at the edge, with pictures of one height and in their own shape', () => {
    const { boxes, height } = justify(RATIOS, WIDTH)
    const rows = Map.groupBy(boxes, ({ y }) => y)
    const full = [...rows.values()].slice(0, -1)

    expect(boxes).toHaveLength(RATIOS.length)
    expect(full.length).toBeGreaterThan(0)

    for (const row of full) {
        const last = row.at(-1)
        expect((last?.x ?? 0) + (last?.width ?? 0)).toBeCloseTo(WIDTH)
        expect(new Set(row.map((box) => box.height.toFixed(3))).size).toBe(1)
    }

    boxes.forEach((box, at) => expect(box.width / box.height).toBeCloseTo(RATIOS[at] ?? 0))
    const end = boxes.at(-1)
    expect(height).toBeCloseTo((end?.y ?? 0) + (end?.height ?? 0))
})

test('a last row with a single picture is not blown up to fill it', () => {
    const { boxes } = justify(
        Array.from({ length: 8 }, () => 1),
        WIDTH,
    )
    const [first, last] = [boxes[0], boxes.at(-1)]

    expect(last?.y).toBeCloseTo((first?.height ?? 0) + GAP)
    expect(last?.height).toBeLessThan(WIDTH / 4)
})

test('an empty wall has no height', () => {
    expect(justify([], WIDTH)).toEqual({ boxes: [], height: 0 })
})
