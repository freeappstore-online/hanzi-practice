import {test,expect,type Page} from '@playwright/test'
import {readFileSync} from 'node:fs'

// #7: after one online visit the whole app works with no internet, and Settings says when it is safe to go offline.
async function drawOnCard(page:Page,character:string) {
  const board=page.getByRole('img',{name:/Draw the character/})
  await expect(page.getByTestId('practice-screen')).toHaveAttribute('data-strokes',/^0\/[1-9]/)
  const box=(await board.boundingBox())!,padding=20,scale=(box.width-padding*2)/1024
  const data=JSON.parse(readFileSync(`web/public/characters/${character}.json`,'utf8'))
  for(const points of data.medians){
    const coords=points.map(([x,y]:number[])=>({x:box.x+padding+x*scale,y:box.y+padding+(900-y)*scale}))
    await page.mouse.move(coords[0].x,coords[0].y);await page.mouse.down()
    for(const point of coords.slice(1))await page.mouse.move(point.x,point.y,{steps:3})
    await page.mouse.up()
  }
}

test('after one online visit every screen and a practice card work offline, with no Google Fonts',async({page,context})=>{
  test.setTimeout(120000)
  await page.addInitScript(()=>{Math.random=()=>0})
  const fontRequests:string[]=[]
  page.on('request',r=>{if(/fonts\.(googleapis|gstatic)\.com/.test(r.url()))fontRequests.push(r.url())})
  await page.setViewportSize({width:390,height:844});await page.goto('/profile')
  const offline=page.getByTestId('offline-status')
  await expect(offline).toHaveAttribute('data-state','ready',{timeout:90000})
  await expect(offline).toContainText('Ready to use offline')
  await expect(offline).toContainText('3502 characters')
  await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true)

  await context.setOffline(true);await page.reload()
  await expect(page.getByRole('heading',{name:'Settings',exact:true})).toBeAttached()
  await expect(offline).toHaveAttribute('data-state','ready')
  // The brand fonts come from the app itself.
  // Loading each one offline only works if it was saved with the app.
  expect(await page.evaluate(async()=>[(await document.fonts.load('700 16px Manrope')).length,(await document.fonts.load('700 32px Fraunces')).length])).toEqual([1,1])

  const nav=page.getByRole('navigation',{name:'Main'})
  await nav.getByRole('link',{name:'Lookup'}).click()
  await expect(page).toHaveURL(/\/lookup$/)
  await expect(page.getByRole('heading',{name:/Lookup/}).first()).toBeVisible()
  await nav.getByRole('link',{name:'Progress'}).click()
  await expect(page.getByTestId('character-stats')).toBeVisible()
  await nav.getByRole('link',{name:'Practice'}).click()
  const screen=page.getByTestId('practice-screen')
  await expect(screen).toBeVisible()
  const shown=(await screen.getAttribute('data-character'))!
  await drawOnCard(page,shown)
  await expect(page.getByTestId('practice-screen')).toHaveAttribute('data-drawn','1')

  // A fresh open of another screen while offline still loads from the saved app.
  await page.goto('/progress')
  await expect(page.getByTestId('character-stats')).toBeVisible()
  expect(fontRequests).toEqual([])
})
