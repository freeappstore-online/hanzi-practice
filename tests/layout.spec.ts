import {test,expect} from '@playwright/test'
import {readFileSync} from 'node:fs'

// Practice shuffles its picks (#20); a fixed random number keeps these tests predictable.
test.beforeEach(async({page})=>{await page.addInitScript(()=>{Math.random=()=>0})})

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
    await expect(page.getByRole('button',{name:'Dictionary'})).toBeVisible()
    await expect(page.getByRole('button',{name:'Card options'})).toHaveCount(0)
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
const noVerticalScroll=(page:import('@playwright/test').Page)=>page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1&&document.body.scrollHeight<=innerHeight+1)
for(const size of [{width:390,height:844},{width:360,height:640},{width:1280,height:800},{width:844,height:390},{width:667,height:375}]){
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
      await expect(page.getByRole('button',{name:'Dictionary'})).toBeInViewport({ratio:1})
      await page.screenshot({path:`/tmp/hanzi-answers-${answerCount}-${size.width}x${size.height}.png`})
    })
  }
}
// The button row sits at the bottom on the drawing screen too, in the same place as on the question screens.
for(const size of [{width:390,height:844},{width:430,height:932},{width:360,height:640}]){
  test(`the button row stays at the bottom while drawing at ${size.width}x${size.height}`,async({page})=>{
    await page.addInitScript(()=>{localStorage.setItem('hanzi-practice:cards-options',JSON.stringify({outline:true,meaning:true,pinyin:false}))})
    await page.setViewportSize(size);await page.goto('/')
    const toolbar=page.getByTestId('card-toolbar')
    const mainBottom=await page.evaluate(()=>document.getElementById('main')!.getBoundingClientRect().bottom)
    const drawing=(await toolbar.boundingBox())!
    expect(mainBottom-(drawing.y+drawing.height)).toBeLessThanOrEqual(24)
    const board=(await page.getByTestId('board').boundingBox())!
    expect(board.width).toBeGreaterThan(Math.min(size.width-40,300))
    await drawOnCard(page,'一')
    await expect(page.getByRole('group',{name:'What does it mean?'})).toBeVisible()
    const asking=(await toolbar.boundingBox())!
    expect(Math.abs(asking.y-drawing.y)).toBeLessThan(4)
    expect(await noVerticalScroll(page)).toBe(true)
  })
}
// A phone on its side: the board is on the left at full height and the answers sit beside it.
for(const size of [{width:844,height:390},{width:667,height:375},{width:932,height:430}]){
  test(`landscape puts the board beside the answers at ${size.width}x${size.height}`,async({page})=>{
    await page.addInitScript(()=>{localStorage.setItem('hanzi-practice:cards-options',JSON.stringify({outline:true,meaning:true,pinyin:false}))})
    await page.setViewportSize(size);await page.goto('/')
    const board=page.getByTestId('board')
    await expect(board).toHaveCount(1)
    const drawBox=(await board.boundingBox())!
    expect(drawBox.height).toBeGreaterThan(size.height*0.45)
    expect(drawBox.y+drawBox.height).toBeLessThanOrEqual(size.height)
    expect(await noVerticalScroll(page)).toBe(true)
    await drawOnCard(page,'一')
    const group=page.getByRole('group',{name:'What does it mean?'})
    await expect(group).toBeVisible()
    const box=(await board.boundingBox())!,answers=(await group.boundingBox())!
    // The board keeps its size when the answers come, and the answers are to its right.
    expect(Math.abs(box.width-drawBox.width)).toBeLessThan(2)
    expect(answers.x).toBeGreaterThanOrEqual(box.x+box.width)
    expect(answers.y+answers.height).toBeLessThanOrEqual(size.height)
    await expect(page.getByRole('button',{name:'Dictionary'})).toBeInViewport({ratio:1})
    expect(await noVerticalScroll(page)).toBe(true)
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
    await page.screenshot({path:`/tmp/hanzi-landscape-${size.width}x${size.height}.png`})
  })
}
// On a phone the card and its answers keep their padding small, so the meanings get the width.
for(const width of [375,390,430]){
  test(`meaning answers get nearly the whole screen width at ${width} wide`,async({page})=>{
    await page.addInitScript(()=>{
      localStorage.setItem('hanzi-practice:appearance',JSON.stringify({answerSize:'xl',answerCount:3}))
      localStorage.setItem('hanzi-practice:cards-options',JSON.stringify({outline:true,meaning:true,pinyin:false}))
    })
    await page.setViewportSize({width,height:844});await page.goto('/')
    await drawOnCard(page,'一')
    const group=page.getByRole('group',{name:'What does it mean?'})
    await expect(group).toBeVisible()
    const box=(await group.boundingBox())!
    expect(box.width).toBeGreaterThanOrEqual(width-32)
    for(const button of await group.getByRole('button').all()){
      const inset=await button.evaluate(el=>{const s=getComputedStyle(el);return parseFloat(s.paddingLeft)+parseFloat(s.paddingRight)})
      expect(inset).toBeLessThanOrEqual(8)
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  })
}
test('answer size and count are set in Settings and change the card without pushing the page',async({page})=>{
  await page.setViewportSize({width:360,height:640});await page.goto('/')
  await page.getByRole('link',{name:'Settings',exact:true}).click()
  const appearance=page.getByRole('region',{name:'Appearance'})
  await appearance.getByRole('group',{name:'Number of answers'}).getByText('3',{exact:true}).click()
  await appearance.getByRole('group',{name:'Answer text size'}).getByText('Large',{exact:true}).click()
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('hanzi-practice:appearance')!))).toEqual({answerSize:'l',answerCount:3,guides:'clear'})
  await page.getByRole('link',{name:'Practice',exact:true}).click()
  await expect(page.getByRole('img',{name:/Draw the character/})).toBeVisible()
  expect(await noVerticalScroll(page)).toBe(true)
})

// #12: what Practice asks, in which order, and when the word plays.
const spyAudio=(page:import('@playwright/test').Page)=>page.addInitScript(()=>{
  ;(window as any).played=[]
  const play=HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play=function(){(window as any).played.push(this.src);return play.call(this)}
})
const played=(page:import('@playwright/test').Page)=>page.evaluate(()=>((window as any).played as string[]).filter(s=>s.includes('/audio/')).length)
test('by default the word plays once when the card appears and not after drawing',async({page})=>{
  await spyAudio(page);await page.setViewportSize({width:390,height:844});await page.goto('/')
  await expect.poll(()=>played(page)).toBe(1)
  await drawOnCard(page,'一')
  // Nothing plays after drawing; the next card plays its own word once as it appears.
  await expect(page.getByTestId('practice-screen')).not.toHaveAttribute('data-character','一')
  await page.waitForTimeout(400)
  expect(await played(page)).toBe(2)
})
// An iPhone starts sound only from a tap. A card that ends on its drawing shows the next card from a timer,
// and that card's word must still play (it was silent when the last card had no question after the drawing).
test('the next card plays its word after a card that ends on the drawing, under a tap-only sound rule',async({page})=>{
  await page.addInitScript(()=>{
    let last=-1e9;for(const e of ['pointerup','touchend','click','keydown'])addEventListener(e,()=>{last=performance.now()},true)
    ;(window as any).played=[]
    const play=HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play=function(this:HTMLMediaElement&{ok?:boolean}){
      if(performance.now()-last<50)this.ok=true
      if(!this.ok)return Promise.reject(new DOMException('Needs a tap','NotAllowedError'))
      ;(window as any).played.push(this.src);return play.call(this)
    }
  })
  await page.setViewportSize({width:390,height:844});await page.goto('/')
  await drawOnCard(page,'一')
  await expect(page.getByTestId('practice-screen')).not.toHaveAttribute('data-character','一')
  await expect.poll(()=>played(page)).toBeGreaterThanOrEqual(1)
})
test('pronunciation can be asked first and the word can wait until the meaning is shown',async({page})=>{
  await spyAudio(page)
  await page.addInitScript(()=>localStorage.setItem('hanzi-practice:cards-options',JSON.stringify({outline:true,meaning:true,pinyin:true,first:'pinyin',sound:'meaning'})))
  await page.setViewportSize({width:360,height:640});await page.goto('/')
  await expect(page.getByRole('button',{name:'Play sound'})).toBeVisible()
  await page.waitForTimeout(300)
  expect(await played(page)).toBe(0)
  await drawOnCard(page,'一')
  const pinyin=page.getByRole('group',{name:'How is it pronounced?'})
  await expect(pinyin).toBeVisible()
  await expect(page.getByText('one',{exact:true})).toHaveCount(0)
  expect(await noVerticalScroll(page)).toBe(true)
  await pinyin.getByRole('button',{name:'yī',exact:true}).click()
  const meaning=page.getByRole('group',{name:'What does it mean?'})
  await expect(meaning).toBeVisible()
  expect(await played(page)).toBe(0)
  await meaning.getByRole('button',{name:'one',exact:true}).click()
  await expect.poll(()=>played(page)).toBe(1)
})
test('the meaning above the board stays hidden during the pronunciation question unless Settings shows it',async({page})=>{
  await page.addInitScript(()=>{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');localStorage.setItem('hanzi-practice:cards-options',JSON.stringify({outline:true,meaning:true,pinyin:true,first:'meaning'}))}})
  await page.setViewportSize({width:390,height:844});await page.goto('/')
  await drawOnCard(page,'一')
  await page.getByRole('group',{name:'What does it mean?'}).getByRole('button',{name:'one',exact:true}).click()
  await expect(page.getByRole('group',{name:'How is it pronounced?'})).toBeVisible()
  await expect(page.getByText('one',{exact:true})).toHaveCount(0)
  await page.evaluate(()=>localStorage.setItem('hanzi-practice:cards-options',JSON.stringify({outline:true,meaning:true,pinyin:true,first:'meaning',meaningOnPinyin:true})))
  await page.goto('/')
  await drawOnCard(page,'一')
  await page.getByRole('group',{name:'What does it mean?'}).getByRole('button',{name:'one',exact:true}).click()
  await expect(page.getByRole('group',{name:'How is it pronounced?'})).toBeVisible()
  await expect(page.getByText('one',{exact:true})).toBeVisible()
})
test('Practice settings are saved from Settings',async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto('/profile')
  const section=page.getByRole('region',{name:'Practice'})
  await section.getByRole('checkbox',{name:'Meaning',exact:true}).check()
  await section.getByRole('group',{name:'Ask first'}).getByText('Pronunciation',{exact:true}).click()
  await section.getByRole('group',{name:'Say the word'}).getByText('Once the meaning is shown').click()
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('hanzi-practice:cards-options')!))).toMatchObject({meaning:true,first:'pinyin',sound:'meaning'})
})

// #13: a mastered character is left out of Practice and can be brought back from Progress.
test('mastered characters are skipped in Practice and can be brought back',async({page})=>{
  await page.addInitScript(()=>{
    if(localStorage.getItem('retire-seeded'))return
    localStorage.setItem('retire-seeded','yes')
    localStorage.setItem('hanzi-practice:cards-options',JSON.stringify({retireAfter:1}))
    localStorage.setItem('hanzi-practice:card-stats:v1',JSON.stringify({'一':{correct:1,wrong:0,lastSeen:1,clean:1}}))
  })
  await page.setViewportSize({width:390,height:844});await page.goto('/')
  await expect(page.getByTestId('practice-screen')).toHaveAttribute('data-character',/./)
  await expect(page.getByTestId('practice-screen')).not.toHaveAttribute('data-character','一')
  await page.goto('/progress')
  await page.getByRole('button',{name:'Bring back 一',exact:true}).click()
  await expect(page.getByRole('button',{name:'Bring back 一',exact:true})).toHaveCount(0)
  // Back in the learning set (#17): it needs to be right again at the hardest level before it is mastered again.
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('hanzi-practice:card-stats:v1')!)['一'].back)).toBe(1)
})
test('Settings saves when a character is mastered and how fast it gets harder',async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto('/profile')
  await page.getByRole('group',{name:'Mastered after this many right at the hardest level'}).getByText('3 times',{exact:true}).click()
  await page.getByRole('group',{name:'Each character gets harder after'}).getByText('8 right in a row',{exact:true}).click()
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('hanzi-practice:cards-options')!))).toMatchObject({retireAfter:3,fadeOver:8})
})

// #14: per-character stats like the Language app, seeded from past attempts and counted from every card.
test('Progress shows per-character stats from past attempts and new cards',async({page})=>{
  await page.addInitScript(()=>{
    if(localStorage.getItem('stats-seeded'))return
    localStorage.setItem('stats-seeded','yes')
    localStorage.setItem('hanzi-practice:progress:v1',JSON.stringify([
      {character:'二',mode:'recall',mistakes:0,hints:0,at:new Date().toISOString()},
      {character:'三',mode:'guided',mistakes:2,hints:0,at:new Date().toISOString()},
    ]))
  })
  await page.setViewportSize({width:390,height:844});await page.goto('/')
  await drawOnCard(page,'一')
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('hanzi-practice:card-stats:v1')||'{}')['一']?.correct)).toBe(1)
  await page.getByRole('link',{name:'Progress',exact:true}).click()
  await expect(page.getByTestId('stats-一')).toContainText('1/1')
  await expect(page.getByTestId('stats-二')).toContainText('100%')
  await expect(page.getByTestId('stats-三')).toContainText('0/1')
  // The overall stats are their own tab; the list is shown first.
  await expect(page.getByTestId('progress-stats')).toHaveCount(0)
  await page.getByRole('button',{name:'Stats',exact:true}).click()
  await expect(page.getByText(/^Focus on:/)).toContainText('三')
  await page.getByRole('button',{name:'Strongest',exact:true}).click()
  await expect(page.getByRole('button',{name:'Strongest',exact:true})).toHaveAttribute('aria-pressed','true')
  expect(await noVerticalScroll(page)).toBe(true)
})

// #15: no screen scrolls the page; long content scrolls under a fixed top bar.
for(const size of [{width:360,height:640},{width:1280,height:800}])for(const path of ['/lookup','/progress','/profile','/about','/packs']){
  test(`${path} never scrolls the page at ${size.width}x${size.height}`,async({page})=>{
    await page.setViewportSize(size);await page.goto(path)
    await expect(page.getByRole('navigation').first()).toBeVisible()
    expect(await noVerticalScroll(page)).toBe(true)
    await page.evaluate(()=>{document.querySelector('main')?.scrollTo(0,1e6);document.querySelector('[data-testid="character-stats"]')?.scrollTo(0,1e6);scrollTo(0,1e6)})
    expect(await page.evaluate(()=>scrollY)).toBe(0)
    expect(await page.evaluate(()=>document.querySelector('header')!.getBoundingClientRect().top)).toBeGreaterThanOrEqual(0)
    expect(await noVerticalScroll(page)).toBe(true)
  })
}

// #16: a wrong answer stays red and the card waits for the right one.
test('a wrong pronunciation pick stays on screen until the right answer is tapped',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('hanzi-practice:cards-options',JSON.stringify({outline:true,meaning:true,pinyin:true,first:'pinyin'})))
  await page.setViewportSize({width:390,height:844});await page.goto('/')
  await drawOnCard(page,'一')
  const pinyin=page.getByRole('group',{name:'How is it pronounced?'})
  await expect(pinyin).toBeVisible()
  const wrongPick=pinyin.getByRole('button').filter({hasNotText:/^yī$/}).first()
  const wrongText=(await wrongPick.textContent())!.trim()
  await wrongPick.click()
  await expect(pinyin.getByRole('button',{name:`${wrongText}, wrong`})).toBeDisabled()
  await page.waitForTimeout(1800)
  await expect(pinyin).toBeVisible()
  await expect(page.getByRole('group',{name:'What does it mean?'})).toHaveCount(0)
  await pinyin.getByRole('button',{name:'yī',exact:true}).click()
  await expect(page.getByRole('group',{name:'What does it mean?'})).toBeVisible()
})

// #17: new characters come in HSK order, a few at a time, as earlier ones are mastered.
const seedCards=(page:import('@playwright/test').Page,cards:Record<string,{correct:number;wrong:number;lastSeen:number}>)=>page.addInitScript(c=>localStorage.setItem('hanzi-practice:card-stats:v1',JSON.stringify(c)),cards)
test('a full learning set keeps Practice on those characters instead of a new one',async({page})=>{
  const old=Date.now()-86400000
  await seedCards(page,Object.fromEntries(['一','二','三','四','五','六','七','八'].map((c,i)=>[c,{correct:1,wrong:i===2?2:0,lastSeen:old}])))
  await page.setViewportSize({width:390,height:844});await page.goto('/')
  await expect(page.getByTestId('practice-screen')).toHaveAttribute('data-character','三')
})
test('once a level is known, Practice moves on to the next HSK level by itself',async({page})=>{
  const tags=JSON.parse(readFileSync('web/src/character-tags.json','utf8')) as Record<string,{hsk:number|null}>
  const hsk1=Object.entries(tags).filter(([,t])=>t.hsk===1).map(([c])=>c)
  await seedCards(page,Object.fromEntries(hsk1.map(c=>[c,{correct:2,wrong:0,lastSeen:Date.now()-86400000}])))
  await page.setViewportSize({width:390,height:844});await page.goto('/')
  // With both characters known, HSK 1 words come up first.
  const word=await page.getByTestId('practice-screen').getAttribute('data-character')
  expect([...word!].length).toBe(2);expect([...word!].every(c=>hsk1.includes(c))).toBe(true)
  // With two-character words off, the next new card is an HSK 2 character.
  await page.addInitScript(()=>localStorage.setItem('hanzi-practice:cards-options',JSON.stringify({...JSON.parse(localStorage.getItem('hanzi-practice:cards-options')??'{}'),words:false})))
  await page.reload()
  const shown=await page.getByTestId('practice-screen').getAttribute('data-character')
  expect(tags[shown!]?.hsk).toBe(2)
  await page.goto('/progress')
  await page.getByRole('button',{name:'Stats',exact:true}).click()
  await expect(page.getByTestId('current-level')).toContainText('Now learning: HSK 2 · 0 of')
})

// #20: recently shown characters are remembered across visits.
test('reopening the app does not show the last character again',async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto('/')
  await expect(page.getByTestId('practice-screen')).toHaveAttribute('data-character','一')
  await drawOnCard(page,'一')
  await expect.poll(()=>page.evaluate(()=>localStorage.getItem('hanzi-practice:recent:v1'))).toContain('一')
  await page.reload()
  await expect(page.getByTestId('practice-screen')).not.toHaveAttribute('data-character','一')
})

// One adaptive mode: once writing is strong and the meaning known, some cards show the meaning instead of the sound.
test('a strong character is sometimes written from its meaning, with the sound kept until the pronunciation is right',async({page})=>{
  await page.addInitScript(()=>{
    Math.random=()=>0
    localStorage.setItem('hanzi-practice:cards-options',JSON.stringify({meaning:true,pinyin:true}))
    if(!localStorage.getItem('hanzi-practice:skills:v1'))localStorage.setItem('hanzi-practice:skills:v1',JSON.stringify({'一':{write:{run:3,right:3,wrong:0},meaning:{run:3,right:3,wrong:0},pinyin:{run:0,right:0,wrong:0}}}))
  })
  await spyAudio(page);await page.setViewportSize({width:390,height:844});await page.goto('/')
  const screen=page.getByTestId('practice-screen')
  await expect(screen).toHaveAttribute('data-character','一')
  await expect(screen).toHaveAttribute('data-prompt','meaning')
  await expect(page.getByRole('img',{name:'Draw the character for one'})).toBeVisible()
  await expect(page.getByTestId('card-pinyin')).toHaveCount(0)
  await expect(page.getByRole('button',{name:'Play sound'})).toBeDisabled()
  await page.waitForTimeout(400)
  expect(await played(page)).toBe(0)
  await drawOnCard(page,'一')
  const answers=page.getByRole('group',{name:'How is it pronounced?'})
  await expect(answers).toBeVisible()
  await expect(page.getByRole('group',{name:'What does it mean?'})).toHaveCount(0)
  const wrong=answers.getByRole('button').filter({hasNotText:/^yī$/}).first()
  await wrong.click()
  await expect(answers.getByRole('button',{name:/, wrong$/})).toBeDisabled()
  expect(await played(page)).toBe(0)
  await answers.getByRole('button',{name:'yī',exact:true}).click()
  // The sound comes with the right pronunciation (the next card may then play its own).
  await expect.poll(()=>played(page)).toBeGreaterThanOrEqual(1)
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('hanzi-practice:skills:v1')!)['一'].pinyin)).toEqual({run:0,right:0,wrong:1})
  expect(await noVerticalScroll(page)).toBe(true)
})
test('Settings has one practice mode and says how each part is scored',async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto('/profile')
  await expect(page.getByRole('group',{name:'Practice mode'})).toHaveCount(0)
  await expect(page.getByText(/scored on its own for every character/)).toBeVisible()
})

// #21: one scroll area at most on every screen, nothing scrolls sideways, also after Practice → Progress → Practice.
const scrollAreas=(page:import('@playwright/test').Page)=>page.evaluate(()=>{
  const vertical:string[]=[],sideways:string[]=[]
  for(const el of [document.documentElement,document.body,...document.querySelectorAll('body *')]){
    const s=getComputedStyle(el),name=el.tagName+(el.id?'#'+el.id:'')+(el.getAttribute('data-testid')?`[${el.getAttribute('data-testid')}]`:'')
    const scrolls=(v:string)=>v==='auto'||v==='scroll'
    const root=el===document.documentElement||el===document.body
    if((root||scrolls(s.overflowY))&&el.scrollHeight>el.clientHeight+1&&(root?el.scrollHeight>innerHeight+1:true))vertical.push(name)
    if((root||scrolls(s.overflowX))&&el.scrollWidth>el.clientWidth+1&&(root?el.scrollWidth>innerWidth+1:true))sideways.push(name)
  }
  return {vertical,sideways,page:document.documentElement.scrollWidth>innerWidth}
})
for(const size of [{width:360,height:640},{width:390,height:844},{width:1280,height:800}])for(const path of ['/','/lookup','/progress','/profile','/about','/packs']){
  test(`${path} has at most one scroll area and none sideways at ${size.width}x${size.height}`,async({page})=>{
    await page.setViewportSize(size);await page.goto(path)
    await expect(page.getByRole('navigation').first()).toBeVisible()
    await page.waitForTimeout(300)
    const a=await scrollAreas(page)
    expect(a.vertical.length,a.vertical.join(', ')).toBeLessThanOrEqual(1)
    expect(a.sideways,a.sideways.join(', ')).toEqual([])
    expect(a.page).toBe(false)
  })
}
test('going Practice → Progress → Practice leaves nothing scrolled sideways and the card still fits',async({page})=>{
  await page.setViewportSize({width:360,height:640});await page.goto('/')
  await expect(page.getByTestId('practice-screen')).toBeVisible()
  await page.getByRole('navigation',{name:'Main'}).getByRole('link',{name:'Progress'}).click()
  await expect(page.getByTestId('character-stats')).toBeVisible()
  await page.evaluate(()=>{const m=document.getElementById('main')!;m.scrollTo(400,400);document.querySelector('[data-testid="character-stats"]')!.scrollTo(400,400)})
  await page.mouse.move(180,500);await page.mouse.wheel(300,300)
  await page.getByRole('navigation',{name:'Main'}).getByRole('link',{name:'Practice'}).click()
  await expect(page.getByTestId('practice-screen')).toBeVisible()
  await page.waitForTimeout(300)
  const a=await scrollAreas(page)
  expect(a.sideways,a.sideways.join(', ')).toEqual([])
  expect(a.vertical.length,a.vertical.join(', ')).toBeLessThanOrEqual(1)
  expect(await page.evaluate(()=>[document.getElementById('main')!.scrollLeft,document.getElementById('main')!.scrollTop])).toEqual([0,0])
  expect(await noVerticalScroll(page)).toBe(true)
})

// #22: how strictly strokes are checked is a setting, and the default is more forgiving than before.
test('stroke checking defaults to Normal and can be set to Relaxed in Settings',async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto('/')
  await expect(page.getByTestId('practice-screen')).toHaveAttribute('data-precision','normal')
  await page.goto('/profile')
  await page.getByRole('group',{name:'Stroke checking'}).getByText('Relaxed').click()
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('hanzi-practice:cards-options')??'{}').precision)).toBe('relaxed')
  await page.getByRole('navigation',{name:'Main'}).getByRole('link',{name:'Practice'}).click()
  await expect(page.getByTestId('practice-screen')).toHaveAttribute('data-precision','relaxed')
  const shown=(await page.getByTestId('practice-screen').getAttribute('data-character'))!
  await drawOnCard(page,shown)
  await expect(page.getByTestId('practice-screen')).toHaveAttribute('data-drawn','1')
})

// #23: on phones the Practice card is never wider than the screen, at every answer size, answer count and practice mode.
const fitsWidth=(page:import('@playwright/test').Page)=>page.evaluate(()=>{
  const width=document.documentElement.clientWidth,screen=document.querySelector('[data-testid="practice-screen"]')!
  const wide=[screen,...screen.querySelectorAll('*'),...document.querySelectorAll('nav *')].filter(el=>{const r=el.getBoundingClientRect();return r.width>0&&(r.right>width+0.5||r.left<-0.5)})
    .map(el=>`${el.tagName}.${(el.getAttribute('class')??'').slice(0,40)} ${Math.round(el.getBoundingClientRect().left)}-${Math.round(el.getBoundingClientRect().right)}`)
  const main=document.getElementById('main')!,card=screen.firstElementChild?.nextElementSibling?.nextElementSibling as HTMLElement|null
  if(document.documentElement.scrollWidth>width+1)wide.push(`page ${document.documentElement.scrollWidth}`)
  if(main.scrollWidth>main.clientWidth+1)wide.push(`main ${main.scrollWidth}>${main.clientWidth}`)
  if(card&&card.scrollWidth>card.clientWidth+1)wide.push(`card ${card.scrollWidth}>${card.clientWidth}`)
  return wide
})
for(const size of [{width:375,height:667},{width:390,height:844},{width:430,height:932}]){
  for(const direction of ['sound'] as const){
    test(`Practice card fits the width at ${size.width}x${size.height} in ${direction} mode`,async({page})=>{
      test.setTimeout(120_000)
      await page.setViewportSize(size)
      for(const answerSize of ['s','xl'])for(const answerCount of [2,3,4]){
        await page.goto('/')
        await page.evaluate(([_direction,answerSize,answerCount])=>{
          localStorage.setItem('hanzi-practice:appearance',JSON.stringify({answerSize,answerCount}))
          localStorage.setItem('hanzi-practice:cards-options',JSON.stringify({outline:true,meaning:true,pinyin:false}))
        },[direction,answerSize,answerCount] as const)
        await page.reload()
        // Go through Progress and back, as on the phone (#21).
        const nav=page.getByRole('navigation',{name:'Main'})
        await nav.getByRole('link',{name:'Progress'}).click();await nav.getByRole('link',{name:'Practice'}).click()
        await expect(page.getByTestId('practice-screen')).toBeVisible()
        expect(await fitsWidth(page),`${answerSize} ${answerCount} before drawing`).toEqual([])
        await drawOnCard(page,(await page.getByTestId('practice-screen').getAttribute('data-character'))!)
        await expect(page.getByRole('group',{name:'What does it mean?'})).toBeVisible()
        expect(await fitsWidth(page),`${answerSize} ${answerCount} answers`).toEqual([])
        expect(await noVerticalScroll(page)).toBe(true)
      }
    })
  }
}

// The installed app reaches the bottom of the screen on every tab: the content area ends at the
// small status bar (name and address), which sits at the very bottom, with no empty band and no page scroll.
const STANDALONE=`(()=>{const orig=window.matchMedia.bind(window);window.matchMedia=q=>{const m=orig(q);if(!/display-mode:\\s*standalone/.test(q))return m;return new Proxy(m,{get(t,p){if(p==='matches')return true;const v=t[p];return typeof v==='function'?v.bind(t):v}})};Object.defineProperty(navigator,'standalone',{value:true,configurable:true})})()`
for(const width of [375,390,430])for(const path of ['/','/lookup','/progress','/profile']){
  test(`installed app fills the screen down to the status bar on ${path} at ${width} wide`,async({page})=>{
    await page.addInitScript(STANDALONE)
    await page.setViewportSize({width,height:844});await page.goto(path)
    await expect(page.getByRole('navigation',{name:'Main'})).toBeVisible()
    const bar=page.locator('[data-fas-status-bar]')
    await expect(bar).toBeVisible()
    const [barBox,mainBox]=[(await bar.boundingBox())!,(await page.locator('#main').boundingBox())!]
    expect(Math.abs(barBox.y+barBox.height-844)).toBeLessThanOrEqual(1)
    expect(Math.abs(mainBox.y+mainBox.height-barBox.y)).toBeLessThanOrEqual(1)
    expect(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1&&document.documentElement.scrollWidth<=innerWidth)).toBe(true)
    // Practice fits above the status bar without scrolling its content area.
    if(path==='/')expect(await page.evaluate(()=>{const m=document.getElementById('main')!;return m.scrollHeight<=m.clientHeight+1})).toBe(true)
  })
}

// A heading kept for screen readers sits in a 1px clipped box, so its box on screen is that wrapper's.
const onScreenHeight=(el:Element)=>(el.closest('.sr-only')??el).getBoundingClientRect().height
// The Progress list gets most of a phone screen: no visible heading, the summary sits behind its own Stats tab.
for(const width of [375,390,430])test(`the Progress list takes most of the screen at ${width} wide`,async({page})=>{
  await page.setViewportSize({width,height:844});await page.goto('/progress')
  const list=page.getByTestId('character-stats')
  await expect(list).toBeVisible()
  expect((await list.boundingBox())!.height).toBeGreaterThanOrEqual(844*0.75)
  expect(await page.getByRole('heading',{name:'Progress',exact:true}).evaluate(onScreenHeight)).toBeLessThanOrEqual(1)
  await page.getByRole('button',{name:'Stats',exact:true}).click()
  await expect(page.getByTestId('progress-stats')).toBeVisible()
  await expect(list).toHaveCount(0)
  expect(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1&&document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})
test('Lookup has no visible heading on a phone, so the search sits right under the top bar',async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto('/lookup')
  expect(await page.getByRole('heading',{name:'Lookup',exact:true}).evaluate(onScreenHeight)).toBeLessThanOrEqual(1)
  expect((await page.getByRole('searchbox').or(page.getByRole('textbox')).first().boundingBox())!.y).toBeLessThan(120)
})

// Repeats felt too frequent: a character right on its last card waits for its review instead of coming straight back.
test('a character right on its last card is not shown again in the same session',async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto('/')
  await expect(page.getByTestId('practice-screen')).toHaveAttribute('data-character','一')
  await drawOnCard(page,'一')
  await expect(page.getByTestId('practice-screen')).not.toHaveAttribute('data-character','一',{timeout:10_000})
  // Forget the recent list: only the review schedule keeps it away now.
  await page.evaluate(()=>localStorage.removeItem('hanzi-practice:recent:v1'))
  await page.reload()
  await expect(page.getByTestId('practice-screen')).not.toHaveAttribute('data-character','一')
})

// Large text in Settings wraps instead of running off the right edge.
test('Settings fits a small phone at the large text size, with nothing cut off on the right',async({page})=>{
  await page.setViewportSize({width:360,height:780});await page.goto('/profile')
  const large=page.getByRole('button',{name:'Text: large'})
  for(let i=0;i<3&&!(await large.count());i++)await page.getByRole('button',{name:/^Text:/}).click()
  await expect(large).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-text','lg')
  const wide=await page.evaluate(()=>{
    const width=document.documentElement.clientWidth,root=document.querySelector('main')!
    return [...root.querySelectorAll('*')].filter(el=>{
      if(el.closest('[aria-label="Settings sections"]'))return false
      const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&r.right>width+0.5
    }).slice(0,8).map(el=>`${el.tagName.toLowerCase()}.${String(el.className).slice(0,60)} right=${Math.round(el.getBoundingClientRect().right)} w=${Math.round(el.getBoundingClientRect().width)}`)
  })
  expect(wide).toEqual([])
})

// Dec 24: the board's guide lines were barely visible. They are clearer by default, and Settings sets them.
test('the board guide lines can be made stronger, fainter or hidden in Settings',async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto('/')
  await expect(page.getByTestId('board-guides').first()).toHaveAttribute('data-guides','clear')
  await page.goto('/profile')
  const group=page.getByRole('group',{name:'Board guide lines'})
  await group.getByText('Strong',{exact:true}).click()
  await page.goto('/')
  await expect(page.getByTestId('board-guides').first()).toHaveAttribute('data-guides','strong')
  await page.goto('/profile')
  await page.getByRole('group',{name:'Board guide lines'}).getByText('Off',{exact:true}).click()
  await page.goto('/')
  await expect(page.getByRole('img',{name:/Draw the character/})).toBeVisible()
  await expect(page.getByTestId('board-guides')).toHaveCount(0)
})
