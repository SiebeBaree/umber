import type { MetadataRoute } from 'next'

import { PRICED_MODELS, PRICES_CHECKED } from '../lib/prices'
import { PAGES, SITE_URL } from '../lib/site'

export default function sitemap(): MetadataRoute.Sitemap {
    return [
        {
            url: SITE_URL,
            lastModified: new Date(),
            changeFrequency: 'weekly',
            priority: 1,
            images: [`${SITE_URL}/opengraph-image`, `${SITE_URL}/app/create.webp`],
        },
        ...Object.values(PAGES).map((page) => ({ url: `${SITE_URL}${page.path}` })),
        ...PRICED_MODELS.map(({ model }) => ({
            url: `${SITE_URL}${PAGES.prices.path}/${model.id}`,
            lastModified: PRICES_CHECKED,
        })),
    ]
}
