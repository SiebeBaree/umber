// @vitest-environment node
import { expect, test } from 'vitest'

import { extensionOf, fileStem } from '../apps/desktop/src/main/library/file-name'

/** What a file in the folder is called. */

const CREATED_AT = new Date(2026, 11, 22, 21, 40).getTime()

test.each([
    ['a white fox asleep in fresh snow', 'a white fox asleep in fresh snow'],
    ['  two\nlines\tand   gaps  ', 'two lines and gaps'],
    ['../../etc/passwd', '.. .. etc passwd'],
    ['C:\\Windows? "yes" <no> | *', 'C Windows yes no'],
    ['ends with dots... ', 'ends with dots'],
    ['invoice\u202Egnp.exe', 'invoice gnp.exe'],
    ['half a pair \uD83E', 'half a pair'],
    [`${'word '.repeat(40)}`, 'word '.repeat(16).trim()],
    ['雪'.repeat(60), '雪'.repeat(26)],
])('%j becomes a name every system takes', (prompt, name) => {
    expect(fileStem(prompt, CREATED_AT)).toBe(`2026-12-22 ${name}`)
})

test('a prompt without a usable character leaves the date', () => {
    expect(fileStem('???', CREATED_AT)).toBe('2026-12-22')
})

// All of these are the same kind of box, and only the brand says what is in it.
test.each([
    ['isom', 'mp4'],
    ['qt  ', 'mov'],
    ['avif', 'avif'],
    ['heic', 'heic'],
])('a file of brand %j is saved as .%s', (brand, extension) => {
    expect(extensionOf(Buffer.from(`\0\0\0\u0018ftyp${brand}`))).toBe(extension)
})
