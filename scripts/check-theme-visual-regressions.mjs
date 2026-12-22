import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { browserTest } from './browser-test.mjs'

const css = await readFile(new URL('../../Colorize-2/dist/5510a44e-9425-465d-8e1a-e929b1da27ec/script.css', import.meta.url), 'utf8')
const html = `<!doctype html><html class="ym-dark-theme colorize-new-wave-page"><head><style>${css}</style><style>
:root{--color-light-1:#ae8ddb;--color-light-10:#eedfff;--color-light-10-1:rgba(238,223,255,.1);--color-light-10-2:rgba(238,223,255,.2);--color-dark-5:#483260;--color-dark-6-8:rgba(50,30,70,.8);--ym-background-color-secondary-enabled-blur:#ae8ddb;--ym-surface-color-primary-enabled-list:#755f91;--ym-layout-border-radius:12px}
body{margin:0}.CommonLayout_root__fixture{display:grid;grid-template-columns:72px 1fr;gap:12px;padding:8px}
.Content_main__fixture{height:100%;box-sizing:border-box}
.TrackModal_root__fixture{position:absolute;top:50px;left:120px}.TrackModalLyrics_lyrics__fixture{position:relative}
.MsLY_qiKofQrwKAr98EC:after{content:'';position:absolute;inset:30px 0 0;background:linear-gradient(transparent,purple)}
.MainPage_betaSlot_newVibe__fixture{position:absolute;display:flex;bottom:0;gap:4px}
.MainPage_beta__fixture{height:26px;margin-bottom:12px;padding:0 10px}
</style></head><body>
<div class="CommonLayout_root__fixture"><aside data-test-id="NAVBAR" class="DefaultLayout_navbar_application_linux__fixture"></aside>
<div class="Content_rootOld__newVibe"><main class="Content_main__fixture"><div class="VibePage_root__fixture">
<div class="bg-layer"><div class="bg-cover bg-cover-visible" style="background-image:linear-gradient(red,blue)"></div></div>
<div class="MainPage_betaSlot_newVibe__fixture"><button class="MainPage_beta__fixture PulseSync_waveWasapiButton">WASAPI</button><button class="MainPage_beta__fixture" data-test-id="RELEASE_NOTES_BUTTON">Beta</button></div></div></main></div></div>
<div class="TrackModal_root__fixture"><div role="menu" class="s7_MO4NdsYs7nPQALD8W"><button role="menuitem" id="item">Track</button><button role="menuitem" aria-haspopup="menu" id="submenu" style="background:purple">Playlist</button></div>
<div class="TrackModalControls_root__fixture"><button class="PlayButton_root__fixture">Play</button><button class="LikeButton_root__fixture" data-test-id="LIKE_BUTTON">Like</button><button class="TrackModalControls_menuButton__fixture">Menu</button></div>
<div class="TrackModalLyrics_lyrics__fixture MsLY_qiKofQrwKAr98EC">Lyrics<br>Lyrics<br>Lyrics</div>
<button disabled><svg id="disabled" class="ShuffleButton_shuffleIcon_disabled__fixture"></svg></button><button><svg id="off" class="ShuffleButton_shuffleIcon_off__fixture"></svg></button></div><div class="BaseNotification_root__fixture">Liked</div></body></html>`

await browserTest('colorize-theme-visual-regressions', html, async ({ evaluate, send }) => {
    for (const [width, height] of [[1280,720],[820,1000],[480,800]]) {
        await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor:1, mobile:false })
        const state = await evaluate(`(()=>{
            const aside=document.querySelector('aside'),main=document.querySelector('main'),cover=document.querySelector('.bg-cover');
            const a=getComputedStyle(aside),b=getComputedStyle(main),c=getComputedStyle(cover);
            return {bottom:aside.getBoundingClientRect().bottom-main.getBoundingClientRect().bottom,
                radius:[a.borderRadius,b.borderRadius],border:[a.borderTop,b.borderTop],shadow:[a.boxShadow,b.boxShadow],
                size:c.backgroundSize,transform:c.transform,
                menu:[...document.querySelectorAll('[role=menuitem]')].map(e=>[getComputedStyle(e).color,getComputedStyle(e).backgroundColor]),
                buttons:[...document.querySelectorAll('[class*="TrackModalControls_root"] button')].map(e=>getComputedStyle(e).backgroundColor),
                fade:getComputedStyle(document.querySelector('.TrackModalLyrics_lyrics__fixture')).maskImage,
                overlay:getComputedStyle(document.querySelector('.TrackModalLyrics_lyrics__fixture'),'::after').backgroundImage}
        })()`)
        assert.ok(Math.abs(state.bottom)<1, JSON.stringify(state))
        assert.equal(state.radius[0],state.radius[1])
        assert.equal(state.border[0],state.border[1])
        assert.equal(state.shadow[0],state.shadow[1])
        assert.equal(state.size,'cover')
        assert.notEqual(state.transform,'none')
        assert.deepEqual(state.menu[0],state.menu[1])
        assert.equal(new Set(state.buttons).size,1)
        assert.match(state.fade,/linear-gradient/)
        assert.equal(state.overlay,'none')
        const badges = await evaluate(`(()=>{
            const beta=document.querySelector('[data-test-id="RELEASE_NOTES_BUTTON"]'),right=beta.getBoundingClientRect().right;
            const dev=document.createElement('div');dev.className='DevPanel_root__fixture';dev.innerHTML='<button>dev</button>';document.body.append(dev);
            const b=beta.getBoundingClientRect(),d=dev.getBoundingClientRect();const result={shift:right-b.right,dy:Math.abs((b.top+b.bottom-d.top-d.bottom)/2),gap:d.left-b.right,background:[getComputedStyle(beta).backgroundColor,getComputedStyle(dev.firstChild).backgroundColor]};
            dev.remove();result.restored=Math.abs(beta.getBoundingClientRect().right-right);return result
        })()`)
        assert.ok(badges.shift>0 && badges.dy<1 && badges.gap>=0 && badges.restored<1,JSON.stringify(badges))
        assert.equal(badges.background[0],badges.background[1])
    }
    await evaluate("document.documentElement.classList.add('bg-static-mode','colorize-borderless')")
    assert.deepEqual(await evaluate(`[...document.querySelectorAll('aside,main')].map(e=>[getComputedStyle(e).borderTopWidth,getComputedStyle(e).boxShadow])`),[['0px','none'],['0px','none']])
    assert.equal(await evaluate("getComputedStyle(document.querySelector('.bg-cover')).animationName"),'none')
    assert.deepEqual(await evaluate(`['disabled','off'].map(id=>getComputedStyle(document.getElementById(id)).color)`),['rgb(72, 50, 96)','rgb(72, 50, 96)'])
    const surfaces = await evaluate(`[...document.querySelectorAll('.s7_MO4NdsYs7nPQALD8W,.BaseNotification_root__fixture')].map(e=>[getComputedStyle(e).backgroundColor,getComputedStyle(e).backdropFilter])`)
    assert.deepEqual(surfaces[0],surfaces[1])
    assert.match(surfaces[0][0],/0\.65/)
    console.log('OK: aligned borders, menu, buttons, transparent lyric fade and portrait landscape cover.')
})
