/** Vite serves an image import as the URL of the file it ends up as. */
declare module '*.webp' {
    const url: string
    export default url
}
