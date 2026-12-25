import arcticFox from './arctic-fox.webp'
import greenhouse from './greenhouse.webp'
import koiClouds from './koi-clouds.webp'
import origamiCrane from './origami-crane.webp'

export interface Example {
    readonly picture: string
    readonly prompt: string
}

/** Made with Umber. One for each pick, so a first look round also tries the models worth trying. */
export const EXAMPLES: readonly Example[] = [
    {
        picture: koiClouds,
        prompt: 'An orange koi fish swimming through soft white clouds, seen from above',
    },
    {
        picture: greenhouse,
        prompt: 'A small glass greenhouse on a frozen lake at blue hour, warm light inside',
    },
    {
        picture: arcticFox,
        prompt: 'An arctic fox asleep in falling snow, curled up with frost on its fur',
    },
    {
        picture: origamiCrane,
        prompt: 'A pale blue origami crane on a white table, soft side light and a long shadow',
    },
]
