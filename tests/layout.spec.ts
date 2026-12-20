import {test,expect} from '@playwright/test'
import {readFileSync} from 'node:fs'

// #4, #5, #6: one slim top bar, nothing at the bottom, and the practice card fits the screen.
for(const size of [{width:390,height:844},{width:360,height:640},{width:1280,height:800}]){
  test(`practice fits one screen under a slim top bar at ${size.width}x${size.height}`,async({page})=>{
    await page.setViewportSize(size);await page.goto('/')
    const header=page.locator('header').first()
    const nav=header.getByRole('navigation',{name:'Main'})
    await expect(nav.getByRole('link')).toHaveText(['Lookup','Practice','Progress'])
    await expect(nav.getByRole('link',{name:'Practice'})).toHaveAttribute('aria-current','page')
    await expect(header.getByRole('link',{name:'Settings',exact:true})).toBeVisible()
    await expect(header).not.toContainText('Hanzi')
    await expect(page.locator('[data-fas-bottom-nav]')).toHaveCount(0)
    // The heading is for screen readers only: it takes no room on screen.
    expect((await page.getByRole('heading',{name:'Practice'}).boundingBox())!.height).toBeLessThanOrEqual(1)
    await expect(page.getByRole('button',{name:'Card options'})).toBeVisible()
    await expect(page.getByRole('img',{name:/Draw the character/})).toBeVisible()
    expect((await header.boundingBox())!.height).toBeLessThanOrEqual(64)
    // No vertical or sideways scrolling on the Practice screen.
    expect(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1&&document.documentElement.scrollWidth<=innerWidth)).toBe(true)
    await page.screenshot({path:`/tmp/hanzi-layout-${size.width}x${size.height}.png`})
  })
}
test('packs and about open from Settings and the top bar stays put while content scrolls',async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto('/practice')
  await expect(page).toHaveURL(/\/$/)
  await page.getByRole('link',{name:'Settings',exact:true}).click()
  await page.getByRole('link',{name:/^About/}).click()
  await expect(page.getByRole('heading',{name:'About',exact:true})).toBeVisible()
  await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight))
  expect((await page.locator('header').first().boundingBox())!.y).toBe(0)
  await page.getByRole('link',{name:'Settings',exact:true}).click()
  await page.getByRole('link',{name:/^Packs/}).click()
  await expect(page).toHaveURL(/\/packs$/)
  await expect(page.getByRole('heading',{name:'Packs',exact:true})).toBeVisible()
})

// #9, #10, #11: answers follow Settings > Appearance, and the screen never scrolls vertically, at any answer size or count.
async function drawOnCard(page:import('@playwright/test').Page,character:string) {
  const board=page.getByRole('img',{name:/Draw the character/})
  await expect(page.getByText(/^0\/\d+ strokes/)).toBeVisible()
  const box=(await board.boundingBox())!,padding=20,scale=(box.width-padding*2)/1024
  const data=JSON.parse(readFileSync(`web/public/characters/${character}.json`,'utf8'))
  for(const points of data.medians){
    const coords=points.map(([x,y]:number[])=>({x:box.x+padding+x*scale,y:box.y+padding+(900-y)*scale}))
    await page.mouse.move(coords[0].x,coords[0].y);await page.mouse.down()
    for(const point of coords.slice(1))await page.mouse.move(point.x,point.y,{steps:3})
    await page.mouse.up()
  }
}
const noVerticalScroll=(page:import('@playwright/test').Page)=>page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1&&document.body.scrollHeight<=innerHeight+1)
for(const size of [{width:390,height:844},{width:360,height:640},{width:1280,height:800}]){
  for(const answerCount of [2,3,4]){
    test(`${answerCount} extra-large answers fit without scrolling at ${size.width}x${size.height}`,async({page})=>{
      await page.addInitScript(count=>{
        localStorage.setItem('hanzi-practice:appearance',JSON.stringify({answerSize:'xl',answerCount:count}))
        localStorage.setItem('hanzi-practice:cards-options',JSON.stringify({outline:true,meaning:true,pinyin:false}))
      },answerCount)
      await page.setViewportSize(size);await page.goto('/')
      expect(await noVerticalScroll(page)).toBe(true)
      await drawOnCard(page,'一')
      const group=page.getByRole('group',{name:'What does it mean?'})
      await expect(group).toBeVisible()
      await expect(group.getByRole('button')).toHaveCount(answerCount)
      await expect(group.getByRole('button',{name:'one',exact:true})).toBeVisible()
      expect(await noVerticalScroll(page)).toBe(true)
      const bottom=await group.evaluate(el=>el.getBoundingClientRect().bottom)
      expect(bottom).toBeLessThanOrEqual(size.height)
      await expect(page.getByRole('button',{name:'Card options'})).toBeInViewport({ratio:1})
      await page.screenshot({path:`/tmp/hanzi-answers-${answerCount}-${size.width}x${size.height}.png`})
    })
  }
}
test('answer size and count are set in Settings and the card options float without pushing the page',async({page})=>{
  await page.setViewportSize({width:360,height:640});await page.goto('/')
  await page.getByRole('link',{name:'Settings',exact:true}).click()
  const appearance=page.getByRole('region',{name:'Appearance'})
  await appearance.getByRole('group',{name:'Number of answers'}).getByText('3',{exact:true}).click()
  await appearance.getByRole('group',{name:'Answer text size'}).getByText('Large',{exact:true}).click()
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('hanzi-practice:appearance')!))).toEqual({answerSize:'l',answerCount:3})
  await page.getByRole('link',{name:'Practice',exact:true}).click()
  await page.getByRole('button',{name:'Card options'}).click()
  await expect(page.getByText('Then pick the meaning (3 choices)')).toBeVisible()
  expect(await noVerticalScroll(page)).toBe(true)
})
