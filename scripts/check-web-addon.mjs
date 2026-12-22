import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { browserTest } from './browser-test.mjs'
import config from '../addon.config.mjs'
import catalog from './settings.catalog.json' with { type: 'json' }

const themeDir = new URL('../../Colorize-2/dist/5510a44e-9425-465d-8e1a-e929b1da27ec/', import.meta.url)
const coreDir = new URL(`../dist/${config.id}/`, import.meta.url)
const read = (dir, file) => readFile(new URL(file, dir), 'utf8')
const [css, core, theme, metadata, themeFiles] = await Promise.all([
    read(themeDir, 'script.css'), read(coreDir, 'script.js'),
    read(themeDir, 'metadata.json').then(JSON.parse), read(coreDir, 'metadata.json').then(JSON.parse),
    readdir(themeDir),
])
assert.equal(theme.type, 'theme')
assert.equal(theme.script, undefined)
assert.equal(theme.settings, undefined)
assert.equal(themeFiles.some(file => file.endsWith('.js') || file === 'handleEvents.json'), false)
assert.ok(theme.dependencies.includes(metadata.id))
assert.equal(metadata.type, 'web-addon')
assert.deepEqual(metadata.settings.sections.map(section => section.title), catalog.sections.map(section => section.title))
assert.deepEqual(metadata.settings.sections.flatMap(section => section.items.map(item => [item.id, item.value, item.defaultValue])),
    catalog.sections.flatMap(section => section.items.map(item => [item.id, item.bool ?? item.input, item.defaultParameter])))

const html = '<!doctype html><html class="ym-dark-theme"><head></head><body><main class="MainPage_vibe__fixture" style="height:37px"></main></body></html>'
await browserTest('colorize-web-addon-settings', html, async ({ evaluate, send }) => {
    const tree = await send('Page.getFrameTree')
    const { executionContextId } = await send('Page.createIsolatedWorld', {
        frameId: tree.frameTree.frame.id, worldName: 'colorize-core-test',
    })
    const run = async expression => {
        const result = await send('Runtime.evaluate', { contextId: executionContextId, expression, awaitPromise: true, returnByValue: true })
        if (result.exceptionDetails) throw Error(JSON.stringify(result.exceptionDetails))
        return result.result.value
    }
    await run(`(() => {
        window.wait = ms => new Promise(resolve => setTimeout(resolve, ms))
        window.settings = {useCustomColor:{value:true},baseColor:{value:'#cc6688'},FullVibe:true,removeBorder:false}
        window.cleanups = new Set()
        window.subscribers = new Set()
        window.routes = new Set()
        window.errors = []
        addEventListener('error', event => errors.push(event.message))
        addEventListener('unhandledrejection', event => errors.push(String(event.reason)))
        window.__PULSESYNC_WEB_HOST__ = {apiVersion:1,capabilities:['lifecycle-v1','async-start-v1','net-per-addon-v1','typed-settings-v1']}
        const subscribe = (set, fn) => { set.add(fn); return () => set.delete(fn) }
        window.activate = () => {
            window.life = new AbortController()
            window.dispose = definition.activate({signal:life.signal, logger:console,
                onCleanup:fn=>subscribe(cleanups, fn), router:{onChange:fn=>subscribe(routes, fn)},
                settings:{getCurrent:()=>settings, onChange:fn=>subscribe(subscribers, fn)}})
        }
        window.snapshot = () => ({style:!!document.getElementById('colorize-style'),
            subscribers:subscribers.size, routes:routes.size, cleanups:cleanups.size,
            height:document.querySelector('main').style.height})
    })()`)
    await run(core)
    await run('window.definition=__PULSESYNC_ADDON_QUEUE__.pop()(__PULSESYNC_WEB_HOST__);activate()')
    assert.deepEqual(await run('snapshot()'), {style:false, subscribers:0, routes:0, cleanups:1, height:'37px'})
    const enable = () => evaluate(`(() => {const node=document.createElement('style');node.id='theme';node.textContent=${JSON.stringify(css)};document.head.append(node)})()`)
    const disable = () => evaluate("document.getElementById('theme').remove()")
    const wait = () => run('wait(240)')
    const active = {style:true, subscribers:1, routes:1, cleanups:1, height:'88.35vh'}
    const stopped = {style:false, subscribers:0, routes:0, cleanups:0, height:'37px'}
    await enable()
    await wait()
    assert.deepEqual(await run('snapshot()'), active)
    const before = await evaluate("document.getElementById('colorize-style').textContent")
    await run("Object.assign(settings,{baseColor:{value:'#1122ee'},removeBorder:{value:true},staticBackground:true});subscribers.forEach(fn=>fn(settings))")
    await wait()
    assert.notEqual(await evaluate("document.getElementById('colorize-style').textContent"), before)
    assert.ok(await evaluate("document.documentElement.matches('.colorize-borderless.bg-static-mode')"))
    await disable()
    await wait()
    assert.deepEqual(await run('snapshot()'), {...stopped, cleanups:1})
    await enable()
    await wait()
    assert.deepEqual(await run('snapshot()'), active)

    // Exercise the host hook, the returned cleanup and abort independently.
    await run('for(const cleanup of [...cleanups]) cleanup();dispose()')
    assert.deepEqual(await run('snapshot()'), stopped)
    await run('activate()')
    await wait()
    assert.deepEqual(await run('snapshot()'), active)
    await run('life.abort()')
    assert.deepEqual(await run('snapshot()'), stopped)
    await run('dispose();activate()')
    await wait()
    assert.deepEqual(await run('snapshot()'), active)
    await run('dispose()')
    assert.deepEqual(await run('snapshot()'), stopped)
    assert.deepEqual(await run('errors'), [])
    console.log('OK: own settings, CSS-only theme, host cleanup, abort and reactivation.')
})
