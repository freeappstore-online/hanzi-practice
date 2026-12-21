import {test,expect,type Page} from '@playwright/test'
import {readFileSync} from 'node:fs'

// Hints fade each time a character is drawn right in a row, and come back when the setting is off.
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

const run=(page:Page,c:string)=>page.evaluate(ch=>JSON.parse(localStorage.getItem('hanzi-practice:card-stats:v1')??'{}')[ch]?.run??0,c)

test('a character drawn right three times in a row has fainter hints, and one more right drawing fades them further',async({page})=>{
  await page.addInitScript(()=>{if(!localStorage.getItem('hanzi-practice:card-stats:v1'))localStorage.setItem('hanzi-practice:card-stats:v1',JSON.stringify({'一':{correct:3,wrong:0,lastSeen:1,run:3}}))})
  await page.goto('/')
  const screen=page.getByTestId('practice-screen')
  await expect(screen).toHaveAttribute('data-character','一')
  await expect(screen).toHaveAttribute('data-hint-fade','3')
  await expect(page.getByText('hints ●○○○')).toBeVisible()
  await drawOnCard(page)
  await expect.poll(()=>run(page,'一')).toBe(4)
})

test('turning off fading hints shows them at full strength',async({page})=>{
  await page.addInitScript(()=>{
    localStorage.setItem('hanzi-practice:card-stats:v1',JSON.stringify({'一':{correct:3,wrong:0,lastSeen:1,run:3}}))
    localStorage.setItem('hanzi-practice:cards-options',JSON.stringify({fadeHints:false}))
  })
  await page.goto('/')
  const screen=page.getByTestId('practice-screen')
  await expect(screen).toHaveAttribute('data-character','一')
  await expect(screen).toHaveAttribute('data-hint-fade','0')
  await expect(page.getByText(/hints [●○]/)).toHaveCount(0)
})

test('a hint or a wrong stroke sets the right-in-a-row count back to 0',async({page})=>{
  await page.addInitScript(()=>{if(!localStorage.getItem('hanzi-practice:card-stats:v1'))localStorage.setItem('hanzi-practice:card-stats:v1',JSON.stringify({'一':{correct:3,wrong:0,lastSeen:1,run:3}}))})
  await page.goto('/')
  await expect(page.getByTestId('practice-screen')).toHaveAttribute('data-character','一')
  await page.getByRole('button',{name:'Show next stroke'}).click()
  await drawOnCard(page)
  await expect.poll(()=>run(page,'一')).toBe(0)
})
