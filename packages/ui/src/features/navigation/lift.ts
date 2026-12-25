import { motionValue } from 'motion/react'

/**
 * How far the sheet is below its place, in pixels: 0 while it is up. There is one
 * sheet, and a picture that flies while the sheet moves has to know about it to
 * keep its own course, so this is shared without passing it around.
 */
export const sheetLift = motionValue(0)
