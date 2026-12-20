import {test,expect} from '@playwright/test'

// #24: the failing rules of the platform's `fas screencheck` (UI rules, docs.freeappstore.online/ui-rules),
// on every screen, at its four sizes and its two text sizes, emulated as an installed app.
// A copy of the platform check's three failing rules: sideways page scroll, text fields under
// 16px on touch (iPhone zooms on focus), and a 49px top bar.

const VIEWPORTS=[
  {label:'phone',width:390,height:844,touch:true},
  {label:'small phone',width:320,height:640,touch:true},
  {label:'landscape phone',width:844,height:390,touch:true},
  {label:'desktop',width:1280,height:800,touch:false},
]
const SCREENS=['/','/lookup','/progress','/profile','/about','/packs']

// The SDK's useStandalone reads this media query and navigator.standalone, so the status bar renders.
const STANDALONE=`(()=>{const orig=window.matchMedia.bind(window);window.matchMedia=q=>{const m=orig(q);if(!/display-mode:\\s*standalone/.test(q))return m;return new Proxy(m,{get(t,p){if(p==='matches')return true;const v=t[p];return typeof v==='function'?v.bind(t):v}})};Object.defineProperty(navigator,'standalone',{value:true,configurable:true})})()`

const failures=()=>{
  const out:string[]=[]
  const visible=(el:Element)=>{const r=el.getBoundingClientRect();if(r.width<=1||r.height<=1)return false;const cs=getComputedStyle(el);return cs.visibility!=='hidden'&&cs.display!=='none'}
  const name=(el:Element)=>el.tagName.toLowerCase()+(el.id?'#'+el.id:typeof el.className==='string'&&el.className?'.'+el.className.split(/\s+/)[0]:'')
  const root=document.documentElement
  if(root.scrollWidth>root.clientWidth+1){
    // Name the widest elements so a failure says what to fix.
    const wide=[...document.querySelectorAll('body *')].filter(el=>visible(el)&&el.getBoundingClientRect().right>root.clientWidth+1).slice(-3).map(el=>`${name(el)} ends at ${Math.round(el.getBoundingClientRect().right)}px`)
    out.push(`page scrolls sideways (${root.scrollWidth}px content in ${root.clientWidth}px): ${wide.join('; ')}`)
  }
  const header=[...document.querySelectorAll('header, [role="banner"]')].find(el=>visible(el)&&Math.abs(el.getBoundingClientRect().top)<=2)
  if(header){const h=header.getBoundingClientRect().height;if(Math.abs(h-49)>0.5)out.push(`top bar is ${Math.round(h*10)/10}px tall, expected 49px`)}
  if(matchMedia('(pointer: coarse)').matches)for(const el of document.querySelectorAll('input, select, textarea')){
    if(el instanceof HTMLInputElement&&/^(checkbox|radio|button|submit|reset|image|range|color|file|hidden)$/.test(el.type))continue
    if(!visible(el))continue
    const size=parseFloat(getComputedStyle(el).fontSize)
    if(size<16)out.push(`${name(el)} text field is ${size}px, under 16px`)
  }
  return out
}

for(const v of VIEWPORTS)for(const path of SCREENS){
  test(`screen check: ${path} on ${v.label} ${v.width}x${v.height} at default and Huge text`,async({browser})=>{
    const found:string[]=[]
    for(const percent of [100,175]){
      const context=await browser.newContext({viewport:{width:v.width,height:v.height},hasTouch:v.touch,isMobile:v.touch})
      const page=await context.newPage()
      await page.addInitScript(()=>{Math.random=()=>0})
      await page.addInitScript(STANDALONE)
      await page.goto(path)
      await expect(page.getByRole('navigation',{name:'Main'})).toBeVisible()
      await page.waitForTimeout(300)
      // The SDK text-size preference sets the root font size inline.
      if(percent!==100)await page.evaluate(p=>{document.documentElement.style.fontSize=`${p}%`},percent)
      await page.waitForTimeout(250)
      for(const f of await page.evaluate(failures))found.push(`${percent}% text: ${f}`)
      await context.close()
    }
    expect(found,found.join('\n')).toEqual([])
  })
}
