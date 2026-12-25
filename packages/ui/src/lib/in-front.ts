/**
 * Whether something on the page can be reached right now, or lies behind a
 * dialog. A key press on the window reaches every listener, including those of
 * a screen a dialog covers. Radix marks what it covers as hidden, and that mark
 * is what this reads.
 */
export function isInFront(element: Element | null): boolean {
    return element !== null && element.closest('[aria-hidden="true"], [inert]') === null
}
