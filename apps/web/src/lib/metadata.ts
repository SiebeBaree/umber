import type { Metadata } from 'next'

import { SITE_NAME } from './site'

// Next merges a page's head over the layout's one whole key at a time, so the
// share image has to be named again here.
const images = '/opengraph-image'

/** The head of one page next to the homepage. The rest comes from the root layout. */
export function pageMetadata(path: string, title: string, description: string): Metadata {
    return {
        title: `${title} | ${SITE_NAME}`,
        description,
        alternates: { canonical: path },
        openGraph: {
            type: 'article',
            url: path,
            siteName: SITE_NAME,
            title,
            description,
            locale: 'en_US',
            images,
        },
        twitter: { card: 'summary_large_image', title, description, images },
    }
}
