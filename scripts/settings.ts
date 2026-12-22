import { defineAddonSettings, type Setting } from '@pulsesync/addon-sdk'
import catalog from './settings.catalog.json' with { type: 'json' }

const items = catalog.sections.flatMap(section => section.items)
const schema = Object.fromEntries(items.map(item => {
    const { name, description, defaultParameter } = item
    const setting: Setting = typeof defaultParameter === 'boolean'
        ? { type: 'boolean', name, description, default: defaultParameter }
        : { type: 'color', name, description, default: defaultParameter }
    return [item.id, setting]
}))
const settings = defineAddonSettings(schema)
const configs = new Map(settings.toConfig().sections[0].items.map(item => [item.id, item]))

// Keep both the initial values and the reset defaults from the old theme.
export const settingsMetadata: typeof settings = Object.create(settings, {
    toConfig: { value: () => ({
        sections: catalog.sections.map(({ title, items }) => ({
            title,
            items: items.map(item => ({ ...configs.get(item.id), value: item.bool ?? item.input })),
        })),
    }) },
})
