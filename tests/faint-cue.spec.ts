import {test,expect,type Page} from '@playwright/test'
import {readFileSync} from 'node:fs'

// Once the outline is too faint to read, the pinyin and meaning show while drawing, and their questions are skipped.
test.beforeEach(async({page})=>{await page.addInitScript(()=>{Math.random=()=>0})})

async function drawOnCard(page:Page,character:string) {
  const board=page.getByRole('img',{name:/Draw (the )?character/}).first()
  const box=(await board.boundingBox())!,padding=20,scale=(box.width-padding*2)/1024
  const data=JSON.parse(readFileSync(`web/public/characters/${character}.json`,'utf8'))
  for(const points of data.medians){
    const coords=points.map(([x,y]:number[])=>({x:box.x+padding+x*scale,y:box.y+padding+(900-y)*scale}))
    await page.mouse.move(coords[0].x,coords[0].y);await page.mouse.down()
    for(const point of coords.slice(1))await page.mouse.move(point.x,point.y,{steps:3})
    await page.mouse.up()
  }
}

/** Opens Practice with both questions on, then starts the card on screen again at writing level `run` of 5. */
async function cardAt(page:Page,run:number,options:object={},added:string[]=[]) {
  await page.goto('/')
  await page.evaluate(({options,added})=>{
    localStorage.setItem('hanzi-practice:cards-options',JSON.stringify({outline:true,meaning:true,pinyin:true,fadeOver:5,...options}))
    localStorage.setItem('hanzi-practice:added:v1',JSON.stringify(added))
  },{options,added})
  await page.reload()
  const screen=page.getByTestId('practice-screen')
  await expect(screen).toHaveAttribute('data-strokes',/^0\/[1-9]/)
  const c=(await screen.getAttribute('data-character'))!
  await page.evaluate(({c,run})=>{
    localStorage.setItem('hanzi-practice:card-stats:v1',JSON.stringify({[c]:{correct:run,wrong:0,lastSeen:1,run,clean:0}}))
    localStorage.setItem('hanzi-practice:skills:v1',JSON.stringify({[c]:{write:{run,right:run,wrong:0},meaning:{run:0,right:0,wrong:0},pinyin:{run:0,right:0,wrong:0}}}))
  },{c,run})
  await page.getByRole('button',{name:'Start this card again'}).click()
  await expect(screen).toHaveAttribute('data-hint-fade',String(run))
  await expect(screen).toHaveAttribute('data-strokes',/^0\/[1-9]/)
  return {screen,c}
}

test('a faint outline shows the pinyin and meaning while drawing, and skips their questions',async({page})=>{
  const {screen,c}=await cardAt(page,3)
  await expect(page.getByTestId('card-pinyin')).toBeVisible()
  await expect(page.getByTestId('card-meaning')).toBeVisible()
  await drawOnCard(page,c)
  // No meaning or pronunciation question: the next card comes straight up.
  await expect(screen).not.toHaveAttribute('data-character',c)
  await expect(page.getByRole('group',{name:/What does it mean|How is it pronounced/})).toHaveCount(0)
  const skills=await page.evaluate(ch=>JSON.parse(localStorage.getItem('hanzi-practice:skills:v1')!)[ch],c)
  expect(skills.meaning).toEqual({run:0,right:0,wrong:0})
  expect(skills.pinyin).toEqual({run:0,right:0,wrong:0})
})

test('a readable outline keeps the pinyin and meaning hidden for their questions',async({page})=>{
  const {screen,c}=await cardAt(page,1)
  await expect(page.getByTestId('card-pinyin')).toHaveCount(0)
  await expect(page.getByTestId('card-meaning')).toHaveCount(0)
  await drawOnCard(page,c)
  await expect(screen).toHaveAttribute('data-phase',/meaning|pinyin/)
})

test('the faint-outline cue can be turned off in Settings',async({page})=>{
  await cardAt(page,4,{faintCue:false})
  await expect(page.getByTestId('card-pinyin')).toHaveCount(0)
  await expect(page.getByTestId('card-meaning')).toHaveCount(0)
})

test('the hardest level of a two-character word shows its pinyin and meaning too',async({page})=>{
  const {screen}=await cardAt(page,5,{},['中国'])
  await expect(screen).toHaveAttribute('data-character','中国')
  await expect(page.getByTestId('card-pinyin')).toBeVisible()
  await expect(page.getByTestId('card-meaning')).toBeVisible()
})

for(const width of [320,375])test(`at the largest text and answer sizes nothing runs past the edge at ${width} wide, words and faint cues included`,async({page})=>{
  test.setTimeout(90_000)
  await page.setViewportSize({width,height:Math.round(width*2.16)})
  await page.goto('/')
  await page.evaluate(()=>{localStorage.setItem('stores-text-size','xxl');localStorage.setItem('hanzi-practice:appearance',JSON.stringify({answerSize:'xl',answerCount:4,guides:'clear'}))})
  for(const added of [[],['中国']]){
    await cardAt(page,3,{partsSize:'xl'},added)
    await expect(page.getByTestId('card-meaning')).toBeVisible()
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
    const board=(await page.getByTestId('board').first().boundingBox())!
    expect(board.x).toBeGreaterThanOrEqual(0);expect(board.x+board.width).toBeLessThanOrEqual(width)
  }
})
