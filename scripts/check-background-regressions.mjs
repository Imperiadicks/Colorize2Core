import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { browserTest } from './browser-test.mjs'
import config from '../addon.config.mjs'

const js = await readFile(new URL(`../dist/${config.id}/script.js`, import.meta.url), 'utf8')
const css = await readFile(new URL('../../Colorize-2/dist/5510a44e-9425-465d-8e1a-e929b1da27ec/script.css', import.meta.url), 'utf8')
const html = `<!doctype html><html class="ym-dark-theme"><head><style>${css}</style></head>
<body><main class="VibePage_root__fixture"></main>
<script>
window.values={useCustomColor:true,baseColor:'#aa5577',enableBackgroundImage:true,autoVibeButtonContrast:false}
window.fixtureSettings={getCurrent:()=>values,onChange:()=>()=>{}}
window.listeners=new Set()
window.track=name=>({id:name,coverUri:location.origin+'/cover/'+name+'/%%'})
window.fixturePlayer={getSnapshot:()=>({track:track('D')}),onTrackChange:fn=>{listeners.add(fn);return()=>listeners.delete(fn)}}
window.play=name=>listeners.forEach(fn=>fn(name===null?null:track(name)))
window.imageRefs=[];window.layerRefs=[];window.inserted=[]
const NativeImage=Image
window.Image=class extends NativeImage { constructor(...args){super(...args);imageRefs.push(new WeakRef(this))} }
window.retainedImages=0
const add=Set.prototype.add,del=Set.prototype.delete,clear=Set.prototype.clear
Set.prototype.add=function(value){if(value instanceof NativeImage&&!this.has(value))retainedImages++;return add.call(this,value)}
Set.prototype.delete=function(value){const removed=del.call(this,value);if(removed&&value instanceof NativeImage)retainedImages--;return removed}
Set.prototype.clear=function(){for(const value of this)if(value instanceof NativeImage)retainedImages--;return clear.call(this)}
new MutationObserver(records=>{for(const r of records)for(const n of r.addedNodes)if(n.matches?.('.bg-layer')){
    layerRefs.push(new WeakRef(n));inserted.push(n.querySelector('.bg-cover').style.backgroundImage)
}}).observe(document.body,{subtree:true,childList:true})
window.wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
window.current=()=>document.querySelector('.bg-layer:not(.bg-layer-removing) .bg-cover')?.style.backgroundImage||''
window.memory=()=>({images:imageRefs.filter(ref=>ref.deref()).length,detached:layerRefs.filter(ref=>ref.deref()&&!ref.deref().isConnected).length,retainedImages})
</script><script>${js}</script></body></html>`

await browserTest('colorize-background-regressions', html, async ({ evaluate, send }) => {
    const wait = ms => evaluate(`wait(${ms})`)
    const current = () => evaluate('current()')
    assert.match(await current(), /\/D\/1000x1000/)
    await evaluate("play('B')")
    await wait(350)
    await evaluate("play('D')")
    await wait(1200)
    assert.match(await current(), /\/D\/1000x1000/)
    assert.equal(await evaluate("inserted.some(url=>url.includes('/B/'))"), false)
    await evaluate("play('small')")
    await wait(500)
    assert.match(await current(), /\/small\/400x400/)
    await evaluate("play('missing')")
    await wait(700)
    assert.equal(await current(), '')
    await evaluate("play('E')")
    await wait(350)
    assert.match(await current(), /\/E\/1000x1000/)
    await evaluate('play(null)')
    await wait(800)
    assert.equal(await current(), '')
    await evaluate(`(async()=>{for(let i=0;i<24;i++){play('stress'+i);await wait(180)}})()`)
    await wait(1100)
    assert.match(await current(), /\/stress23\/1000x1000/)
    await send('HeapProfiler.collectGarbage')
    await wait(100)
    await send('HeapProfiler.collectGarbage')
    const memory = await evaluate('memory()')
    await evaluate('stopFixtureCore()')
    await wait(100)
    await send('HeapProfiler.collectGarbage')
    const after = await evaluate('memory()')
    console.log({memory, after})
    assert.equal(memory.retainedImages, 0, 'Runtime must release every settled image from its collections')
    assert.ok(memory.detached <= 1, JSON.stringify(memory))
    assert.equal(await evaluate('listeners.size'), 0)
    assert.equal(await evaluate("document.querySelectorAll('.bg-layer').length"), 0)
    console.log({ memory, passed: 'late response, fallback, missing cover, 24 changes, cleanup' })
}, async (req, res) => {
    const match = req.url.match(/^\/cover\/([^/]+)\/(400x400|1000x1000)$/)
    if (!match) return false
    const [, name, size] = match
    if (name === 'B' && size === '1000x1000') await new Promise(resolve => setTimeout(resolve, 1000))
    if (name === 'missing' || name === 'small' && size === '1000x1000') {
        res.writeHead(404).end()
        return true
    }
    res.setHeader('Content-Type', 'image/svg+xml')
    res.end('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="blue"/></svg>')
    return true
})
