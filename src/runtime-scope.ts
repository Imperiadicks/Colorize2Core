export function createRuntimeScope() {
    let disposed = false
    const timeouts = new Set<number>()
    const intervals = new Set<number>()
    const frames = new Set<number>()
    const observers = new Set<MutationObserver>()
    const images = new Set<HTMLImageElement>()
    const cleanups = new Set<() => void>()
    const styles = new Map<HTMLElement, Map<string, [string, string]>>()
    const scope = {
        get disposed() { return disposed },
        cleanup(fn: unknown) {
            if (typeof fn !== 'function') return () => {}
            const release = () => { if (cleanups.delete(release)) fn() }
            if (disposed) fn()
            else cleanups.add(release)
            return release
        },
        listen(target: EventTarget, type: string, listener: EventListener, options?: boolean | AddEventListenerOptions) {
            target.addEventListener(type, listener, options)
            return scope.cleanup(() => target.removeEventListener(type, listener, options))
        },
        restoreStyle(node: HTMLElement, ...properties: string[]) {
            const saved = styles.get(node)
            if (!saved) return
            for (const key of properties.length ? properties : Array.from(saved.keys())) {
                const original = saved.get(key)
                if (!original) continue
                const [value, priority] = original
                if (value) node.style.setProperty(key, value, priority)
                else node.style.removeProperty(key)
                saved.delete(key)
            }
            if (!saved.size) styles.delete(node)
        },
        pruneDetachedStyles() {
            for (const node of styles.keys()) if (!node.isConnected) scope.restoreStyle(node)
        },
        rememberStyle(node: HTMLElement, ...properties: string[]) {
            let saved = styles.get(node)
            if (!saved) { saved = new Map(); styles.set(node, saved) }
            for (const property of properties) if (!saved.has(property)) {
                saved.set(property, [node.style.getPropertyValue(property), node.style.getPropertyPriority(property)])
            }
        },
        setTimeout(fn: (...args: any[]) => void, delay = 0, ...args: any[]) {
            if (disposed) return 0
            const id = window.setTimeout(() => { timeouts.delete(id); if (!disposed) fn(...args) }, delay)
            timeouts.add(id)
            return id
        },
        clearTimeout(id: number) { window.clearTimeout(id); timeouts.delete(id) },
        setInterval(fn: () => void, delay: number) {
            if (disposed) return 0
            const id = window.setInterval(() => { if (!disposed) fn() }, delay)
            intervals.add(id)
            return id
        },
        requestAnimationFrame(fn: FrameRequestCallback) {
            if (disposed) return 0
            const id = window.requestAnimationFrame(time => { frames.delete(id); if (!disposed) fn(time) })
            frames.add(id)
            return id
        },
        cancelAnimationFrame(id: number) { window.cancelAnimationFrame(id); frames.delete(id) },
        MutationObserver: class extends MutationObserver {
            constructor(callback: MutationCallback) {
                super((records, observer) => { if (!disposed) callback(records, observer) })
                observers.add(this)
            }
        },
        Image: class extends Image {
            constructor(width?: number, height?: number) { super(width, height); images.add(this) }
        },
        releaseImage(image: HTMLImageElement) {
            images.delete(image)
            image.onload = image.onerror = null
            if (image.hasAttribute('src')) image.src = ''
        },
        dispose() {
            if (disposed) return
            disposed = true
            observers.forEach(observer => observer.disconnect())
            timeouts.forEach(id => window.clearTimeout(id))
            intervals.forEach(id => window.clearInterval(id))
            frames.forEach(id => window.cancelAnimationFrame(id))
            images.forEach(image => scope.releaseImage(image))
            for (const cleanup of Array.from(cleanups).reverse()) {
                try { cleanup() } catch (error) { console.error('[Colorize 2] cleanup:', error) }
            }
            for (const [node, properties] of styles) for (const [key, [value, priority]] of properties) {
                if (value) node.style.setProperty(key, value, priority)
                else node.style.removeProperty(key)
            }
            styles.clear(); observers.clear(); timeouts.clear(); intervals.clear(); frames.clear(); images.clear()
        },
    }
    return scope
}
