import { defineAddon } from '@pulsesync/addon-sdk'
import config from '../addon.config.mjs'
import { startThemeRuntime } from './theme-lifecycle'

export default defineAddon({
    id: config.id,
    name: config.name,
    start: startThemeRuntime,
})
