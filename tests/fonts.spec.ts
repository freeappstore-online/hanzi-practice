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

// #25: the rendering bug shows in some Chrome builds and not in the one these tests run, so this
// guards its cause. A self-hosted face that covers a combining mark (U+0300 to U+036F) lets Chrome
// build a toned vowel from a plain letter and a loose mark instead of using the toned glyph.
test('no self-hosted font face claims the combining tone marks',async({page})=>{
  await page.goto('/')
  await expect(page.getByRole('navigation',{name:'Main'})).toBeVisible()
  const {faces,found}=await page.evaluate(()=>{
    const out:string[]=[];let faces=0
    const all:CSSRule[]=[]
    const walk=(list:CSSRuleList)=>{for(const r of Array.from(list)){all.push(r);if('cssRules' in r)walk((r as CSSGroupingRule).cssRules)}}
    for(const sheet of Array.from(document.styleSheets)){try{walk(sheet.cssRules)}catch{}}
    for(const rule of all){
        if(!(rule instanceof CSSFontFaceRule))continue
        const family=rule.style.getPropertyValue('font-family')
        const range=rule.style.getPropertyValue('unicode-range')
        if(range)faces++
        for(const part of range.split(',')){
          const [a,b]=part.trim().replace(/^U\+/i,'').split('-').map(h=>parseInt(h.replace(/^U\+/i,''),16))
          const lo=a,hi=Number.isNaN(b)||b===undefined?a:b
          if(lo<=0x36f&&hi>=0x300)out.push(`${family}: ${part.trim()}`)
        }
    }
    return {faces,found:out}
  })
  expect(faces).toBeGreaterThanOrEqual(4)
  expect(found,found.join('\n')).toEqual([])
})
