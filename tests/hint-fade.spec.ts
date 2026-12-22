import {test,expect,type Page} from '@playwright/test'
import {readFileSync} from 'node:fs'

// Each fully right card makes a character harder: hints fade (5 steps by default), and come back when the setting is off.
test.beforeEach(async({page})=>{await page.addInitScript(()=>{Math.random=()=>0})})

async function drawOnCard(page:Page) {
  const character=(await page.getByTestId('practice-screen').getAttribute('data-character'))!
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

const run=(page:Page,c:string)=>page.evaluate(ch=>JSON.parse(localStorage.getItem('hanzi-practice:card-stats:v1')??'{}')[ch]?.run??0,c)

const stat=(page:Page,c:string)=>page.evaluate(ch=>JSON.parse(localStorage.getItem('hanzi-practice:card-stats:v1')??'{}')[ch],c)

/** Give the card on screen a right-in-a-row count, then start it again so it reads the count. */
async function seedRun(page:Page,count=3) {
  await page.goto('/')
  const screen=page.getByTestId('practice-screen')
  await expect(page.getByTestId('practice-screen')).toHaveAttribute('data-strokes',/^0\/[1-9]/)
  const c=(await screen.getAttribute('data-character'))!
  await page.evaluate(ch=>localStorage.setItem('hanzi-practice:card-stats:v1',JSON.stringify({[ch.c]:{correct:0,wrong:0,lastSeen:1,run:ch.count,clean:0}})),{c,count})
  await page.getByRole('button',{name:'Start this card again'}).click()
  await expect(screen).toHaveAttribute('data-character',c)
  return c
}

test('a character right three times in a row has fainter hints, and one more right card fades them further',async({page})=>{
  const c=await seedRun(page)
  await expect(page.getByTestId('practice-screen')).toHaveAttribute('data-hint-fade','3')
  await expect(page.getByTestId('practice-screen')).toHaveAttribute('data-hardest','false')
  // The outline and hint layers are fogged: warped by noise, then blurred; the drawn strokes stay sharp.
  const board=page.getByRole('img',{name:/Draw the character/})
  await expect(board.locator('svg defs[data-fog] feGaussianBlur')).toHaveAttribute('stdDeviation','36')
  await expect(board.locator('svg defs[data-fog] feDisplacementMap')).toHaveAttribute('scale','204')
  expect(await board.evaluate(el=>[...el.querySelector('svg > g')!.children].map(g=>g.getAttribute('filter')?'fog':'sharp'))).toEqual(['fog','sharp','fog'])
  await drawOnCard(page)
  await expect.poll(()=>run(page,c)).toBe(4)
  // Not yet at the hardest level, so it does not count toward mastery.
  expect((await stat(page,c)).clean).toBe(0)
})

test('at the hardest level the hints are gone, and a right card counts toward mastery',async({page})=>{
  const c=await seedRun(page,5)
  await expect(page.getByTestId('practice-screen')).toHaveAttribute('data-hint-fade','5')
  await expect(page.getByTestId('practice-screen')).toHaveAttribute('data-hardest','true')
  const board=page.getByRole('img',{name:/Draw the character/})
  await expect(board.locator('svg defs[data-fog] feGaussianBlur')).toHaveAttribute('stdDeviation','60')
  await drawOnCard(page)
  await expect.poll(async()=>(await stat(page,c)).clean).toBe(1)
})

test('fewer steps make a character harder sooner',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('hanzi-practice:cards-options',JSON.stringify({fadeOver:3})))
  await seedRun(page)
  await expect(page.getByTestId('practice-screen')).toHaveAttribute('data-hint-fade','3')
  await expect(page.getByTestId('practice-screen')).toHaveAttribute('data-hardest','true')
})

test('turning off fading hints shows them at full strength',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('hanzi-practice:cards-options',JSON.stringify({fadeOver:0})))
  await seedRun(page)
  await expect(page.getByTestId('practice-screen')).toHaveAttribute('data-hint-fade','0')
  await expect(page.getByText(/level [●○]|hardest/)).toHaveCount(0)
  await expect(page.locator('svg defs[data-fog]')).toHaveCount(0)
})

test('a hint sets the right-in-a-row count back to 0',async({page})=>{
  const c=await seedRun(page)
  await expect(page.getByTestId('practice-screen')).toHaveAttribute('data-hint-fade','3')
  await page.getByRole('button',{name:'Show next stroke'}).click()
  await drawOnCard(page)
  await expect.poll(()=>run(page,c)).toBe(0)
})
