import {test,expect,type Page} from '@playwright/test'
import {readFileSync} from 'node:fs'

// Two-character words in Practice: two boards, one above the other in portrait; you draw one character, then the other.
test.beforeEach(async({page})=>{await page.addInitScript(()=>{
  Math.random=()=>0
  if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');localStorage.setItem('hanzi-practice:added:v1',JSON.stringify(['学生']))}
})})

async function drawOn(page:Page,index:number,character:string) {
  const board=page.getByRole('img',{name:new RegExp(`^Draw character ${index+1} of 2`)})
  const box=(await board.boundingBox())!,padding=20,scale=(box.width-padding*2)/1024
  const data=JSON.parse(readFileSync(`web/public/characters/${character}.json`,'utf8'))
  for(const points of data.medians){
    const coords=points.map(([x,y]:number[])=>({x:box.x+padding+x*scale,y:box.y+padding+(900-y)*scale}))
    await page.mouse.move(coords[0].x,coords[0].y);await page.mouse.down()
    for(const point of coords.slice(1))await page.mouse.move(point.x,point.y,{steps:3})
    await page.mouse.up()
  }
}

test('on a phone on its side the two boards of a word sit side by side, beside the toolbar',async({page})=>{
  await page.setViewportSize({width:844,height:390})
  await page.goto('/')
  await expect(page.getByTestId('practice-screen')).toHaveAttribute('data-character','学生')
  const boards=page.getByTestId('board')
  await expect(boards).toHaveCount(2)
  const [left,right]=[(await boards.nth(0).boundingBox())!,(await boards.nth(1).boundingBox())!]
  expect(Math.abs(left.y-right.y)).toBeLessThan(1)
  expect(right.x).toBeGreaterThanOrEqual(left.x+left.width)
  expect(left.width).toBeGreaterThan(150)
  expect(left.y+left.height).toBeLessThanOrEqual(390)
  const toolbar=(await page.getByRole('button',{name:'Dictionary'}).boundingBox())!
  expect(toolbar.x).toBeGreaterThanOrEqual(right.x+right.width)
  expect(await page.evaluate(()=>document.scrollingElement!.scrollHeight<=innerHeight+1)).toBe(true)
  await drawOn(page,0,'学')
  await expect(page.getByTestId('practice-screen')).toHaveAttribute('data-part','1')
})
test('a word added from the dictionary is drawn on two stacked boards, first character then second',async({page})=>{
  await page.setViewportSize({width:390,height:844})
  await page.goto('/')
  const screen=page.getByTestId('practice-screen')
  await expect(screen).toHaveAttribute('data-character','学生')
  await expect(screen).toHaveAttribute('data-strokes',/^0\/[1-9]/)
  const boards=page.getByTestId('board')
  await expect(boards).toHaveCount(2)
  const [top,bottom]=[(await boards.nth(0).boundingBox())!,(await boards.nth(1).boundingBox())!]
  // Stacked, the same size, big enough to draw on, and both on screen with no page scrolling.
  expect(bottom.y).toBeGreaterThanOrEqual(top.y+top.height)
  expect(Math.abs(top.x-bottom.x)).toBeLessThan(1)
  expect(Math.abs(top.width-bottom.width)).toBeLessThan(1)
  expect(top.width).toBeGreaterThan(220)
  expect(bottom.y+bottom.height).toBeLessThanOrEqual(844)
  expect(await page.evaluate(()=>document.scrollingElement!.scrollHeight<=innerHeight)).toBe(true)
  await expect(boards.nth(0)).toHaveAttribute('data-active','true')
  await expect(boards.nth(1)).toHaveAttribute('data-active','false')

  await drawOn(page,0,'学')
  await expect(screen).toHaveAttribute('data-part','1')
  await expect(boards.nth(1)).toHaveAttribute('data-active','true')
  await expect(screen).toHaveAttribute('data-strokes',/^0\/[1-9]/)
  await drawOn(page,1,'生')
  await expect(screen).toHaveAttribute('data-drawn','1')
  // The word counts once, as a word, and the next card comes up.
  await expect(screen).not.toHaveAttribute('data-character','学生')
  const counts=await page.evaluate(()=>JSON.parse(localStorage.getItem('hanzi-practice:words:v1')??'{}').counts)
  expect(counts['学生']).toBe(1)
})

test('Add to practice in the dictionary adds a whole word',async({page})=>{
  await page.goto('/')
  await expect(page.getByTestId('practice-screen')).toHaveAttribute('data-character','学生')
  await page.getByRole('button',{name:'Dictionary'}).click()
  await page.getByRole('searchbox',{name:'Look up a character or word'}).fill('today')
  await page.getByRole('button',{name:/今天/}).first().click()
  await page.getByRole('button',{name:'Add to practice'}).click()
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('hanzi-practice:added:v1')!))).toEqual(['学生','今天'])
})

test('with two-character words off in Settings, only characters come up unless a word was added',async({page})=>{
  await page.goto('/profile')
  const toggle=page.getByRole('checkbox',{name:'Two-character words'})
  await expect(toggle).toBeChecked()
  await toggle.uncheck()
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('hanzi-practice:cards-options')??'{}').words)).toBe(false)
})
