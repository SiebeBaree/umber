/** Whether the keyboard is on nothing in particular, or on something that is out of reach by now. */
export function isFocusFree(): boolean {
    const { activeElement } = document

    return (
        activeElement === null ||
        activeElement.matches('body, main') ||
        activeElement.closest('[inert]') !== null
    )
}
