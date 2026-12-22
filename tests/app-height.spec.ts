import {test,expect} from '@playwright/test'

// An installed app on iPhone can report a window shorter than the screen; the app still reaches the bottom edge.
const STANDALONE=`(()=>{const orig=window.matchMedia.bind(window);window.matchMedia=q=>{const m=orig(q);if(!/display-mode:\\s*standalone/.test(q))return m;return new Proxy(m,{get(t,p){if(p==='matches')return true;const v=t[p];return typeof v==='function'?v.bind(t):v}})};Object.defineProperty(navigator,'standalone',{value:true,configurable:true})})()`
test.use({viewport:{width:393,height:793},screen:{width:393,height:852}})

test('installed on a phone whose window is shorter than its screen, the status bar sits at the screen bottom',async({page})=>{
  await page.addInitScript(STANDALONE)
  await page.goto('/')
  const bar=page.locator('[data-fas-status-bar]')
  await expect(bar).toBeAttached()
  const box=(await bar.boundingBox())!
  expect(Math.abs(box.y+box.height-852)).toBeLessThanOrEqual(1)
})

test('in a browser tab the app keeps to the window',async({page})=>{
  await page.goto('/')
  expect(await page.evaluate(()=>document.getElementById('root')!.getBoundingClientRect().bottom)).toBeLessThanOrEqual(794)
})
