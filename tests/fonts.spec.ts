import {test,expect} from '@playwright/test'

// #25: the card's pinyin font (Fraunces, self-hosted for offline use) draws tone-1 vowels as one
// letter with the macron on top. When the basic Latin file was allowed to build ī from i plus a
// combining macron, the macron floated to the right of a dotted i ("yi¯").
test('the pinyin font draws tone-1 vowels with the mark on the letter',async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto('/')
  await expect(page.getByRole('navigation',{name:'Main'})).toBeVisible()
  const result=await page.evaluate(async()=>{
    const font='48px Fraunces'
    await document.fonts.load(font,'aeiouāēīōū')
    await document.fonts.ready
    const ctx=document.createElement('canvas').getContext('2d')!
    ctx.font=`${font}, serif`
    const out:string[]=[]
    for(const [plain,marked] of [['a','ā'],['e','ē'],['i','ī'],['o','ō'],['u','ū']]){
      const m=ctx.measureText(marked),p=ctx.measureText(plain)
      // One glyph: the same advance as the plain vowel, and the mark's ink stays over it.
      if(Math.abs(m.width-p.width)>1)out.push(`${marked} is ${m.width.toFixed(1)}px wide, ${plain} is ${p.width.toFixed(1)}px`)
      if(m.actualBoundingBoxRight>m.width+3)out.push(`${marked} ink reaches ${m.actualBoundingBoxRight.toFixed(1)}px past a ${m.width.toFixed(1)}px letter`)
    }
    return {loaded:document.fonts.check(font,'ī'),out}
  })
  expect(result.loaded).toBe(true)
  expect(result.out,result.out.join('\n')).toEqual([])
})
