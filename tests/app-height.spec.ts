import {test,expect} from '@playwright/test'

// The installed app's status bar (name and address) stays on screen, at the window's bottom, with the buttons just above it.
const STANDALONE=`(()=>{const orig=window.matchMedia.bind(window);window.matchMedia=q=>{const m=orig(q);if(!/display-mode:\\s*standalone/.test(q))return m;return new Proxy(m,{get(t,p){if(p==='matches')return true;const v=t[p];return typeof v==='function'?v.bind(t):v}})};Object.defineProperty(navigator,'standalone',{value:true,configurable:true})})()`
test.use({viewport:{width:393,height:793},screen:{width:393,height:852}})

test('installed on a phone whose window is shorter than its screen, the status bar stays at the window bottom',async({page})=>{
  await page.addInitScript(STANDALONE)
  await page.goto('/')
  const bar=page.locator('[data-fas-status-bar]')
  await expect(bar).toBeVisible()
  const box=(await bar.boundingBox())!
  expect(Math.abs(box.y+box.height-793)).toBeLessThanOrEqual(1)
  const buttons=(await page.getByRole('button',{name:'Dictionary'}).boundingBox())!
  expect(buttons.y+buttons.height).toBeLessThanOrEqual(box.y)
})

test('in a browser tab the app keeps to the window',async({page})=>{
  await page.goto('/')
  expect(await page.evaluate(()=>document.getElementById('root')!.getBoundingClientRect().bottom)).toBeLessThanOrEqual(794)
})
