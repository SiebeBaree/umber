import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

/** Told about the scales in `styles.css`, whose names it cannot guess. */
const merge = extendTailwindMerge({
    extend: {
        theme: {
            text: ['base', 'small', 'prompt', 'heading', 'title'],
            radius: ['tick', 'control', 'tile', 'sheet', 'bar', 'panel', 'big'],
            shadow: ['low', 'lift', 'raised', 'picture'],
        },
    },
})

/**
 * Composes class names, resolving Tailwind conflicts in favour of the later
 * value, so a caller's `className` can override a component's defaults.
 */
export function cn(...inputs: ClassValue[]): string {
    return merge(clsx(inputs))
}
