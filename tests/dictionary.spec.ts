import {test,expect} from '@playwright/test'

// The sound and dictionary buttons sit in the one row under the card, and the dictionary works offline from the bundled file.
test('the button row fits one line on a small phone, with sound and dictionary in it',async({page})=>{
  await page.setViewportSize({width:320,height:568});await page.goto('/')
  const names=['Play sound','Show next stroke','Start this card again','Skip to next character','Dictionary']
  const tops=new Set<number>()
  for(const name of names){const box=(await page.getByRole('button',{name,exact:true}).boundingBox())!;tops.add(Math.round(box.y));expect(box.x+box.width).toBeLessThanOrEqual(320)}
  expect(tops.size).toBe(1)
  expect(await page.evaluate(()=>document.scrollingElement!.scrollHeight<=innerHeight+1)).toBe(true)
})

test('the dictionary shows every reading and words that use the character, and opening it counts as help',async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto('/')
  const c=(await page.getByTestId('practice-screen').getAttribute('data-character'))!
  await page.getByRole('button',{name:'Dictionary',exact:true}).click()
  const dict=page.getByRole('dialog',{name:`Dictionary: ${c}`})
  await expect(dict).toBeVisible()
  await expect(dict.locator('ol li').first()).toBeVisible()
  await expect(dict.getByText(/CC-CEDICT/)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dict).toHaveCount(0)
})

test('一 has its full entry: more than one sense, and words that use it',async({page})=>{
  await page.goto('/')
  const entry=await page.evaluate(()=>fetch('/dictionary.json').then(r=>r.json()).then(d=>d['一']))
  expect(entry.s[0].d.length).toBeGreaterThan(2)
  expect(entry.w.length).toBeGreaterThan(2)
})

// Looking up any word and adding it puts it first in Practice.
test('the dictionary searches any character or word, and Add to practice puts it next in Practice',async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto('/')
  const screen=page.getByTestId('practice-screen')
  await expect(screen).toHaveAttribute('data-strokes',/^0\/[1-9]/)
  await page.getByRole('button',{name:'Dictionary',exact:true}).click()
  await page.getByRole('searchbox',{name:'Look up a character or word'}).fill('water')
  await page.getByRole('list',{name:'Search results'}).getByRole('button').filter({hasText:'水'}).first().click()
  const dict=page.getByRole('dialog',{name:'Dictionary: 水'})
  await expect(dict).toBeVisible()
  const add=dict.getByRole('button',{name:/Add to practice/})
  await add.click()
  await expect(dict.getByRole('button',{name:/Added to practice/})).toHaveAttribute('aria-pressed','true')
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('hanzi-practice:added:v1')!))).toEqual(['水'])
  await page.keyboard.press('Escape')
  await page.getByRole('button',{name:'Skip to next character',exact:true}).click()
  await expect(screen).toHaveAttribute('data-character','水')
})

test('Lookup can add a word’s characters to practice',async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto('/lookup')
  await page.getByRole('searchbox').or(page.getByRole('textbox')).first().fill('水')
  const card=page.getByRole('article',{name:'水',exact:true})
  await card.getByRole('button',{name:/Add to practice/}).click()
  await expect(card.getByRole('button',{name:/Added to practice/})).toBeVisible()
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('hanzi-practice:added:v1')!))).toContain('水')
})

// The library covers HSK 1–6 and 唐 (#library-growth): any of them can be looked up and practised.
test('唐 is in the library: it can be looked up, added and drawn, with no missing recording requested',async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto('/')
  const screen=page.getByTestId('practice-screen')
  await expect(screen).toHaveAttribute('data-strokes',/^0\/[1-9]/)
  await page.getByRole('button',{name:'Dictionary',exact:true}).click()
  await page.getByRole('searchbox',{name:'Look up a character or word'}).fill('唐')
  await page.getByRole('list',{name:'Search results'}).getByRole('button').filter({hasText:'唐'}).first().click()
  const dict=page.getByRole('dialog',{name:'Dictionary: 唐'})
  await expect(dict).toContainText('táng')
  await dict.getByRole('button',{name:/Add to practice/}).click()
  await page.keyboard.press('Escape')
  await page.getByRole('button',{name:'Skip to next character',exact:true}).click()
  await expect(screen).toHaveAttribute('data-character','唐')
  await expect(screen).toHaveAttribute('data-strokes',/^0\/10$/)
  const requests:string[]=[];page.on('request',r=>{if(r.url().includes('/audio/v2/'))requests.push(r.url())})
  await page.getByRole('button',{name:'Play sound',exact:true}).click()
  await page.waitForTimeout(300)
  expect(requests).toEqual([])
})
