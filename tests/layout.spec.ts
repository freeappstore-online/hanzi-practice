import {test,expect} from '@playwright/test'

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
