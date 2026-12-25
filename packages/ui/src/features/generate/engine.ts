import { generateAlibabaImages } from './alibaba'
import { generateBflImages } from './bfl'
import { generateBflVideo } from './bfl-video'
import { generateBytedanceImages, generateBytedanceVideo } from './bytedance'
import { GenerationError } from './errors'
import { generateGoogleImages } from './google'
import { generateHiggsfieldImages, generateHiggsfieldVideo } from './higgsfield'
import { generateIdeogramImages } from './ideogram'
import { generateImagineArtImages } from './imagineart'
import { generateKlingImages, generateKlingVideo } from './kling-three'
import { generateMinimaxImages, generateMinimaxVideo } from './minimax'
import { generateOmniVideo } from './omni'
import { generateOpenAiImages } from './openai'
import { generateOpenRouterImages, generateOpenRouterVideo } from './openrouter'
import { generateRecraftImages } from './recraft'
import type { EngineRequest } from './request'
import { generateRunwayImages, generateRunwayVideo } from './runway'
import { generateAlibabaVideo } from './wan'
import { generateXaiImages, generateXaiVideo } from './xai'

export type { EngineRequest } from './request'

/**
 * Fans a generation request out to the provider whose key pays for it: one
 * table per mode, one entry per integration — and a model whose provider has
 * no entry yet fails with a sentence, not a stack trace. Image runs resolve
 * to one blob per image; video runs to a single clip.
 */

type Generator = (request: EngineRequest) => Promise<Blob[]>

const IMAGE_GENERATORS: Readonly<Record<string, Generator>> = {
    openrouter: generateOpenRouterImages,
    openai: generateOpenAiImages,
    google: generateGoogleImages,
    blackForestLabs: generateBflImages,
    ideogram: generateIdeogramImages,
    recraft: generateRecraftImages,
    runway: generateRunwayImages,
    kuaishou: generateKlingImages,
    bytedance: generateBytedanceImages,
    alibaba: generateAlibabaImages,
    minimax: generateMinimaxImages,
    xai: generateXaiImages,
    imagineart: generateImagineArtImages,
    higgsfield: generateHiggsfieldImages,
}

const VIDEO_GENERATORS: Readonly<Record<string, Generator>> = {
    openrouter: generateOpenRouterVideo,
    google: generateOmniVideo,
    runway: generateRunwayVideo,
    kuaishou: generateKlingVideo,
    bytedance: generateBytedanceVideo,
    alibaba: generateAlibabaVideo,
    blackForestLabs: generateBflVideo,
    minimax: generateMinimaxVideo,
    xai: generateXaiVideo,
    higgsfield: generateHiggsfieldVideo,
}

export function runGeneration(request: EngineRequest): Promise<Blob[]> {
    const table = request.mode === 'video' ? VIDEO_GENERATORS : IMAGE_GENERATORS
    const generate = table[request.providerId]

    if (generate === undefined) {
        return Promise.reject(
            new GenerationError(
                `Umber cannot make ${request.mode === 'video' ? 'video' : 'pictures'} with this key yet. Pick another model.`,
            ),
        )
    }

    return generate(request)
}
