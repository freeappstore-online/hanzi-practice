import {test,expect,type Page} from '@playwright/test'
import {readFileSync} from 'node:fs'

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

test('the drawing board takes nearly the full width, with no stroke count or question label, and is never smaller than on the questions',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('hanzi-practice:cards-options',JSON.stringify({meaning:true,outline:true})))
  await page.setViewportSize({width:390,height:844});await page.goto('/')
  const board=page.getByRole('img',{name:/Draw the character/})
  await expect(page.getByTestId('practice-screen')).toHaveAttribute('data-strokes',/^0\/[1-9]/)
  await expect(page.getByText(/strokes|level/)).toHaveCount(0)
  const drawing=(await board.boundingBox())!.width
  expect(drawing).toBeGreaterThanOrEqual(330)
  await drawOnCard(page)
  const group=page.getByRole('group',{name:'What does it mean?'})
  await expect(group).toBeVisible()
  await expect(page.getByText('What does it mean?',{exact:true})).toHaveCount(0)
  expect((await board.boundingBox())!.width).toBeLessThanOrEqual(drawing+1)
})

// A right answer goes straight on: no "done" message, and nothing of the next card shows before its own question.
test('after the last right answer the next card appears with its pinyin and meaning already hidden',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('hanzi-practice:cards-options',JSON.stringify({meaning:true,pinyin:true,first:'meaning',outline:true})))
  await page.setViewportSize({width:390,height:844});await page.goto('/')
  const screen=page.getByTestId('practice-screen')
  const first=(await screen.getAttribute('data-character'))!
  await page.evaluate(first=>{
    const seen:string[]=[];(window as any).leaked=seen
    new MutationObserver(()=>{
      const el=document.querySelector('[data-testid="practice-screen"]')
      if(!el||el.getAttribute('data-character')===first)return
      for(const id of ['card-pinyin','card-meaning']){const t=el.querySelector(`[data-testid="${id}"]`)?.textContent;if(t)seen.push(`${id}:${t}`)}
      if(/✓|keep practising/.test(el.textContent??''))seen.push('done message')
    }).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true})
  },first)
  await drawOnCard(page)
  const meaning=page.getByRole('group',{name:'What does it mean?'})
  await expect(meaning).toBeVisible()
  await meaning.getByRole('button',{name:'one',exact:true}).click()
  const pinyin=page.getByRole('group',{name:'How is it pronounced?'})
  await expect(pinyin).toBeVisible()
  await pinyin.getByRole('button',{name:'yī',exact:true}).click()
  await expect(screen).not.toHaveAttribute('data-character',first)
  await expect(screen).toHaveAttribute('data-phase','draw')
  await page.waitForTimeout(300)
  expect(await page.evaluate(()=>(window as any).leaked)).toEqual([])
})

test('a character’s main parts show under the board while drawing, as many as Settings asks',async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto('/')
  const screen=page.getByTestId('practice-screen')
  await expect(page.getByTestId('practice-screen')).toHaveAttribute('data-strokes',/^0\/[1-9]/)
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
  await expect(page.getByTestId('practice-screen')).toHaveAttribute('data-strokes',/^0\/[1-9]/)
  await expect(list).toHaveCount(0)
})

test('Settings sets the parts text size and whether each part shows its meaning',async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto('/')
  await page.getByRole('link',{name:'Settings',exact:true}).click()
  const drawing=page.getByRole('region',{name:'Drawing'})
  await drawing.getByRole('group',{name:'Parts text size'}).getByText('Large',{exact:true}).click()
  await drawing.getByRole('checkbox',{name:"Show each part's meaning"}).uncheck()
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('hanzi-practice:cards-options')!))).toMatchObject({partsSize:'l',partsMeaning:false})
  await page.getByRole('link',{name:'Practice',exact:true}).click()
  await expect(page.getByTestId('practice-screen')).toHaveAttribute('data-strokes',/^0\/[1-9]/)
  const c=(await page.getByTestId('practice-screen').getAttribute('data-character'))!
  const parts=JSON.parse(readFileSync('web/src/parts.json','utf8')).parts[c] as string[]
  const item=page.getByRole('list',{name:'Parts of this character'}).getByRole('listitem').first()
  if(parts.length){await expect(item).toHaveAttribute('data-size','l');await expect(item.locator('span')).toHaveCount(1)}
})

test('Settings has grouped sections with a jump row, and no separate card options button',async({page})=>{
  await page.setViewportSize({width:360,height:640});await page.goto('/profile')
  const jump=page.getByRole('navigation',{name:'Settings sections'})
  await expect(jump.getByRole('button')).toHaveText(['Practice','Drawing','Harder','Look','Sound','App'])
  for(const name of ['Practice','Drawing','Getting harder and mastering','Appearance','Pronunciation','App and account'])await expect(page.getByRole('region',{name})).toBeVisible()
  await jump.getByRole('button',{name:'App'}).click()
  await expect(page.getByRole('heading',{name:'App and account'})).toBeInViewport()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})
test('the Settings jump row stays one short row at the largest text size',async({page})=>{
  await page.setViewportSize({width:360,height:640});await page.goto('/profile')
  await page.evaluate(()=>{document.documentElement.style.fontSize='175%'})
  const jump=page.getByRole('navigation',{name:'Settings sections'})
  const box=(await jump.boundingBox())!
  expect(box.height).toBeLessThanOrEqual(44)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})

test('on a phone the Settings page has no visible title, only one for screen readers',async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto('/profile')
  const title=page.getByRole('heading',{name:'Settings',exact:true})
  await expect(title).toBeAttached()
  const jump=(await page.getByRole('navigation',{name:'Settings sections'}).boundingBox())!
  const main=await page.evaluate(()=>document.getElementById('main')!.getBoundingClientRect().top)
  expect(jump.y-main).toBeLessThan(24)
  await page.setViewportSize({width:1280,height:800})
  await expect(title).toBeVisible()
})

test('Weakest and Strongest rows never overlap at the largest text size on a small phone',async({page})=>{
  const now=Date.now()
  await page.addInitScript(t=>localStorage.setItem('hanzi-practice:card-stats:v1',JSON.stringify(Object.fromEntries(['一','二','三','四','五'].map((c,i)=>[c,{correct:10+i,wrong:3,lastSeen:t-86400000}])))),now)
  await page.setViewportSize({width:360,height:640});await page.goto('/progress')
  await page.evaluate(()=>{document.documentElement.style.fontSize='175%'})
  for(const view of ['Weakest','Strongest']){
    await page.getByRole('button',{name:view,exact:true}).click()
    const clashes=await page.evaluate(()=>{
      const out:string[]=[]
      for(const li of [...document.querySelectorAll('[data-testid="character-stats"] > li')].slice(0,12)){
        const row=li.getBoundingClientRect(),name=li.querySelector('[data-testid="stats-name"]')!.getBoundingClientRect(),values=li.querySelector('[data-testid="stats-values"]')!.getBoundingClientRect()
        if(name.right>values.left+0.5)out.push(`${li.getAttribute('data-testid')}: name ends ${Math.round(name.right)}, values start ${Math.round(values.left)}`)
        for(const el of li.querySelectorAll('*')){const r=el.getBoundingClientRect();if(r.width&&r.right>row.right+0.5)out.push(`${li.getAttribute('data-testid')}: ${el.tagName} sticks out`)}
      }
      return out
    })
    expect(clashes,view).toEqual([])
  }
})

// A new character with no parts of its own and no outline still gets a cue: its meaning.
test('a character with no parts shows its meaning while drawing when the outline is off',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('hanzi-practice:cards-options',JSON.stringify({meaning:true,pinyin:true})))
  await page.setViewportSize({width:390,height:844});await page.goto('/')
  const screen=page.getByTestId('practice-screen')
  await expect(screen).toHaveAttribute('data-character','一')
  await expect(screen).toHaveAttribute('data-prompt','sound')
  await expect(page.getByTestId('card-meaning')).toHaveText('one')
  await drawOnCard(page)
  await expect(page.getByRole('group',{name:'How is it pronounced?'})).toBeVisible()
  await expect(page.getByRole('group',{name:'What does it mean?'})).toHaveCount(0)
})

// The Progress list draws a page of rows at a time and adds more as it scrolls.
test('the Progress list opens with a page of rows and adds more on scroll',async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto('/progress')
  const rows=page.getByTestId('character-stats').locator(':scope > li:not([data-testid="stats-more"])')
  await expect(rows).toHaveCount(80)
  await page.getByTestId('character-stats').evaluate(el=>el.scrollTo(0,el.scrollHeight))
  await expect.poll(()=>rows.count()).toBeGreaterThan(80)
})
