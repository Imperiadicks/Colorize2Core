import { startRuntime } from './runtime'
import type { AddonApi } from '@pulsesync/addon-sdk'

export function startThemeRuntime(api: AddonApi) {
    if (api.signal.aborted) return
    let disposed = false
    let stop: (() => void) | undefined
    let unregister: (() => void) | undefined
    const stopRuntime = () => {
        const release = stop
        stop = undefined
        release?.()
    }
    const update = () => {
        if (disposed || api.signal.aborted || !document.body) return
        const active = getComputedStyle(document.documentElement)
            .getPropertyValue('--colorize-theme-active').trim() === '1'
        if (active && !stop) stop = startRuntime(api.settings, api)
        else if (!active) stopRuntime()
    }
    const observer = new MutationObserver(update)
    const onStylesheetLoad = (event: Event) => {
        if (event.target instanceof HTMLLinkElement) update()
    }
    const cleanup = () => {
        if (disposed) return
        disposed = true
        observer.disconnect()
        document.removeEventListener('DOMContentLoaded', update)
        document.removeEventListener('load', onStylesheetLoad, true)
        api.signal.removeEventListener('abort', cleanup)
        try { stopRuntime() }
        finally { unregister?.() }
    }
    observer.observe(document.head, { childList: true, subtree: true, characterData: true,
        attributes: true, attributeFilter: ['disabled', 'media', 'href', 'rel'] })
    api.signal.addEventListener('abort', cleanup, { once: true })
    document.addEventListener('DOMContentLoaded', update, { once: true })
    document.addEventListener('load', onStylesheetLoad, true)
    try {
        unregister = api.onCleanup(cleanup)
        update()
    } catch (error) {
        cleanup()
        throw error
    }
    return cleanup
}
