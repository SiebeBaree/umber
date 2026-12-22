import { describe, expect, test } from 'vitest'

import { fitText, type MeasureText } from '../packages/ui/src/features/launch-kit/fit-text'

/** Where the lines of a headline end, which nobody checks before the boards leave Umber. */

const style = { weight: 700, tracking: 0, leading: 1 }

/** Every letter as wide, which is enough to break and shrink by. */
const measure: MeasureText = (text, size) => text.length * size * 0.55

/** The lines in a box this many letters wide, and as high as they need. */
function wrappedAt(text: string, letters: number) {
    return fitText(text, { width: letters * 55, height: 100_000, size: 100 }, style, measure).lines
}

function everyWrap(text: string) {
    return Array.from(text, (_, place) => wrappedAt(text, place + 1))
}

describe('a headline', () => {
    test('wraps before it shrinks, and evens out its lines', () => {
        const box = { width: 1000, height: 200, size: 100 }

        expect(fitText('See the whole week at once', box, style, measure)).toMatchObject({
            lines: ['See the whole', 'week at once'],
            size: 100,
        })
    })

    test('shrinks when a word is wider than the board', () => {
        const box = { width: 500, height: 200, size: 100 }
        const { lines, size } = fitText('Unmistakable', box, style, measure)

        expect(lines).toEqual(['Unmistakable'])
        expect(size).toBeLessThan(100)
    })

    test('breaks only at its spaces in a language that has them', () => {
        const text = 'Well-being, (now) at example.com/a-b?c for 3·4 한국어 «plus» émigrés 🌊🌊!'

        for (const lines of everyWrap(text)) {
            expect(lines.join(' ')).toBe(text)
        }
    })
})

describe('a headline in a language without spaces', () => {
    test.each([
        '海が渡れるときを知るためのアプリです',
        '知道什么时候可以过海马上开始吧',
        'รู้ว่าเมื่อไหร่ทะเลจะให้คุณข้าม',
    ])('wraps before it shrinks: %s', (text) => {
        const box = { width: 600, height: 300, size: 100 }
        const { lines, size } = fitText(text, box, style, measure)

        expect(size).toBeGreaterThan(90)
        expect(lines.length).toBeGreaterThan(1)
        expect(lines.join('')).toBe(text)
    })

    test('starts no line with a mark or a particle that belongs to the one before', () => {
        const lines = everyWrap(
            '行っちゃった、「スーパー・ムーン」を（また）写真でexample.comに',
        ).flat()

        expect(lines.filter((line) => /^[っゃ、ー・」）をでに]|[「（]$/u.test(line))).toEqual([])
    })

    test('keeps the Latin words, links, numbers and emoji in it whole', () => {
        const whole = ['iPhone', 'https://example.com/a-b?c=1', '3.5', '👨‍👩‍👧']
        const text = `${whole[0]}で撮る写真を${whole[1]}で${whole[2]}倍${whole[3]}楽しく`

        for (const lines of everyWrap(text)) {
            expect(lines.join('')).toBe(text)
            expect(whole.filter((part) => !lines.some((line) => line.includes(part)))).toEqual([])
        }
    })

    test('breaks at a wide space and leaves it out there', () => {
        expect(wrappedAt('今日は　海へ', 6)).toEqual(['今日は　海へ'])
        expect(wrappedAt('今日は　海へ', 4)).toEqual(['今日は', '海へ'])
    })
})
