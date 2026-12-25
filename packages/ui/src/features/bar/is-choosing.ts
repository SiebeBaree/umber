/** Whether someone is busy with a panel of the bar or its question for a key, which no page may take away. */
export function isChoosing(): boolean {
    return document.querySelector('[data-bar] :is([aria-expanded=true], [data-asking])') !== null
}
