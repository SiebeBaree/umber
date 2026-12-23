import { afterEach, expect, test, vi } from 'vitest'

import { runGeneration } from '../packages/ui/src/features/generate/engine'
import { httpFetch } from '../packages/ui/src/lib/http'
import { modelRequest } from './model-request'

vi.mock('../packages/ui/src/lib/http', () => ({ httpFetch: vi.fn() }))

/** What a maker's refusal is told as, by the answers that their docs describe. */

afterEach(() => {
    vi.mocked(httpFetch).mockReset()
})

const REJECTED = 'rejected the API key'
const NOT_ALLOWED = 'does not let this key make this'

test.each<[string, string, number, unknown, string]>([
    [
        'an unpaid bill',
        'seedance-2-6',
        403,
        { error: { code: 'AccountOverdueError' } },
        NOT_ALLOWED,
    ],
    [
        'used up free images',
        'qwen-image-3',
        403,
        { code: 'AllocationQuota.FreeTierOnly' },
        NOT_ALLOWED,
    ],
    ['a model without access', 'ideogram-v4-6', 403, {}, NOT_ALLOWED],
    ['a rule of the organization', 'imagineart-2-0', 403, {}, NOT_ALLOWED],
    // This one says 403 to a key it does not know.
    ['a wrong key', 'flux-2-pro', 403, { detail: 'Not authenticated' }, REJECTED],
    ['a wrong key', 'seedance-2-6', 401, {}, REJECTED],
    ['a wrong key', 'ideogram-v4-6', 401, {}, REJECTED],
    ['a wrong key', 'imagineart-2-0', 401, {}, REJECTED],
])('%s with %s is told as what it is', async (_, modelId, status, body, told) => {
    vi.mocked(httpFetch).mockResolvedValueOnce(Response.json(body, { status }))
    await expect(runGeneration(modelRequest(modelId))).rejects.toThrow(told)
})
