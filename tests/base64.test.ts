// @vitest-environment node
import { expect, test } from 'vitest'

import { decodeBase64Blob, encodeBase64 } from '../packages/ui/src/features/generate/base64'

test('a file of any size goes out and comes back as it was', async () => {
    const bytes = Uint8Array.from({ length: 100_000 }, (_, at) => at % 251)
    const text = await encodeBase64(new File([bytes], 'fox.png'))

    expect(text).toBe(Buffer.from(bytes).toString('base64'))
    const back = decodeBase64Blob(text, 'image/png')
    expect(back.type).toBe('image/png')
    expect(new Uint8Array(await back.arrayBuffer())).toEqual(bytes)
})
