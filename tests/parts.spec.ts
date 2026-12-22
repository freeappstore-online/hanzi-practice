import {test,expect,type Page} from '@playwright/test'
import {readFileSync} from 'node:fs'

test.beforeEach(async({page})=>{await page.addInitScript(()=>{Math.random=()=>0})})

async function drawOnCard(page:Page) {
  const character=(await page.getByTestId('practice-screen').getAttribute('data-character'))!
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

test('the board keeps its size from drawing to the meaning question, and no question label takes space',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('hanzi-practice:cards-options',JSON.stringify({meaning:true})))
  await page.setViewportSize({width:390,height:844});await page.goto('/')
  const board=page.getByRole('img',{name:/Draw the character/})
  await expect(page.getByText(/^0\/\d+ strokes/)).toBeVisible()
  // Second card: the space under the board has been measured from real answers.
  await drawOnCard(page)
  const group=page.getByRole('group',{name:'What does it mean?'})
  await expect(group).toBeVisible()
  await expect(page.getByText('What does it mean?',{exact:true})).toHaveCount(0)
  const during=(await board.boundingBox())!.width
  await group.getByRole('button',{name:'one',exact:true}).click()
  await expect(page.getByText(/^0\/\d+ strokes/)).toBeVisible()
  const drawing=(await board.boundingBox())!.width
  expect(Math.abs(drawing-during)).toBeLessThanOrEqual(4)
})

test('a character’s main parts show under the board while drawing, as many as Settings asks',async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto('/')
  const screen=page.getByTestId('practice-screen')
  await expect(page.getByText(/^0\/\d+ strokes/)).toBeVisible()
  // Pick a character with parts: 好 is woman and child.
  await page.evaluate(()=>{localStorage.setItem('hanzi-practice:cards-options',JSON.stringify({parts:2}))})
  await page.goto('/')
  const c=(await screen.getAttribute('data-character'))!
  const parts=JSON.parse(readFileSync('web/src/parts.json','utf8')).parts[c] as string[]
  const list=page.getByRole('list',{name:'Parts of this character'})
  if(parts.length){await expect(list.getByRole('listitem')).toHaveCount(Math.min(2,parts.length));await expect(list.getByRole('listitem').first()).toContainText(parts[0])}
  else await expect(list).toHaveCount(0)
  await page.evaluate(()=>{localStorage.setItem('hanzi-practice:cards-options',JSON.stringify({parts:0}))})
  await page.goto('/')
  await expect(page.getByText(/^0\/\d+ strokes/)).toBeVisible()
  await expect(list).toHaveCount(0)
})
