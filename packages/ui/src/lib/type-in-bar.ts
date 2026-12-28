/** Puts a letter in the field of the bar, as if it was typed there. A bar that is out of sight takes none. */
export function typeInBar(letter: string): void {
    const field = document.querySelector<HTMLTextAreaElement>('[data-bar] textarea')

    if (field === null || field.closest('[inert]') !== null) {
        return
    }

    field.focus()
    field.setRangeText(letter, field.selectionStart, field.selectionEnd, 'end')
    field.dispatchEvent(new InputEvent('input', { bubbles: true, data: letter }))
}
