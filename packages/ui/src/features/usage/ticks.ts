/** The most lines that are drawn behind the bars. */
const MOST = 3.2

/**
 * Round amounts for the lines behind the bars, the last of them at or over the
 * highest bar. `least` is the smallest step that means something: a cent, or one
 * picture.
 */
export function ticksUpTo(top: number, least: number): readonly number[] {
    const magnitude = 10 ** Math.floor(Math.log10(Math.max(top / MOST, least)))
    const step = [1, 2, 5, 10].find((size) => top / (size * magnitude) <= MOST) ?? 10

    return Array.from(
        { length: Math.max(1, Math.ceil(top / (step * magnitude))) },
        (_, index) => (index + 1) * step * magnitude,
    )
}
