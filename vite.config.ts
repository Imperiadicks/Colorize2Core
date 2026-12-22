import { defineConfig } from 'vite'
import { addonPlugin } from '@pulsesync/addon-sdk/vite'
import addonConfig from './addon.config.mjs'
import { settingsMetadata } from './scripts/settings.ts'

export default defineConfig(({ mode }) => ({
    plugins: [addonPlugin({
        manifest: addonConfig,
        settings: settingsMetadata,
        entry: 'src/main.ts',
        staticDir: 'addon',
        minify: mode === 'development' ? false : 'esbuild',
    })],
}))
