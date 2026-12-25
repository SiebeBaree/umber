import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import type { UserConfig } from 'vite'

/**
 * electron-vite's defaults already point at `src/main/index.ts`,
 * `src/preload/index.ts` and `src/renderer/index.html`, and emit to `out/`.
 *
 * `externalizeDepsPlugin` keeps anything listed under `dependencies` out of the
 * main and preload bundles. electron-builder ships those runtime dependencies
 * alongside `out/`, including electron-updater.
 */

/**
 * How the renderer is built. `vite.preview.config.ts` uses the same recipe, so the
 * preview in a browser is what Electron ships. The React Compiler memoizes the
 * UI, so its source does not have to.
 */
export const rendererConfig: UserConfig = {
    plugins: [react(), babel({ presets: [reactCompilerPreset()] }), tailwindcss()],
    // 5174 whenever it's free, so a single `pnpm dev` stays predictable —
    // but not strict: parallel worktree sessions each run their own dev
    // server, so a busy port slides to the next open one and Electron
    // follows wherever it lands via `ELECTRON_RENDERER_URL`.
    server: { port: 5174 },
    build: {
        sourcemap: true,
        // electron-vite ships with minification off. The main and preload bundles
        // load from disk and are worth keeping readable in a crash report, but the
        // renderer carries React, so it gets minified like the web build does.
        minify: 'oxc',
    },
}

export default defineConfig({
    main: {
        plugins: [externalizeDepsPlugin()],
        build: { sourcemap: true },
    },
    preload: {
        plugins: [externalizeDepsPlugin()],
        build: { sourcemap: true },
    },
    renderer: rendererConfig,
})
