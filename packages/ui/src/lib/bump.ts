/** How a button answers when something went into it, `delay` milliseconds from now. */
export function bump(element: HTMLElement, delay = 0): void {
    element.animate([{ scale: 1 }, { scale: 1.14 }, { scale: 1 }], {
        delay,
        duration: 320,
        easing: 'ease-out',
    })
}
