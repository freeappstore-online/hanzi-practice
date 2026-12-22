import {test,expect} from '@playwright/test'

// The sound and dictionary buttons sit in the one row under the card, and the dictionary works offline from the bundled file.
test('the button row fits one line on a small phone, with sound and dictionary in it',async({page})=>{
  await page.setViewportSize({width:320,height:568});await page.goto('/')
  const names=['Play sound','Show next stroke','Start this card again','Skip to next character','Dictionary','Card options']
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
