import {test,expect,type Page} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'

// Pictures and measurements to look at by hand (run by .github/workflows/look.yml, not by the deploy).
test.skip(!process.env.LOOK,'Only for the look workflow')
const OUT='look-results'
mkdirSync(OUT,{recursive:true})

async function open(page:Page,{options,text='default',added=[] as string[],run=0}:{options:object;text?:string;added?:string[];run?:number}) {
  await page.goto('/')
  await page.evaluate(({options,text,added})=>{
    localStorage.setItem('hanzi-practice:cards-options',JSON.stringify(options))
    localStorage.setItem('stores-text-size',text)
    localStorage.setItem('hanzi-practice:added:v1',JSON.stringify(added))
  },{options,text,added})
  await page.reload()
  const screen=page.getByTestId('practice-screen')
  await expect(screen).toHaveAttribute('data-strokes',/^0\/[1-9]/)
  if(run){
    const c=(await screen.getAttribute('data-character'))!
    await page.evaluate(({c,run})=>{
      localStorage.setItem('hanzi-practice:card-stats:v1',JSON.stringify({[c]:{correct:run,wrong:0,lastSeen:1,run,clean:0}}))
      localStorage.setItem('hanzi-practice:skills:v1',JSON.stringify({[c]:{write:{run,right:run,wrong:0},meaning:{run:0,right:0,wrong:0},pinyin:{run:0,right:0,wrong:0}}}))
    },{c,run})
    await page.getByRole('button',{name:'Start this card again'}).click()
    await expect(screen).toHaveAttribute('data-hint-fade',String(run))
    await expect(screen).toHaveAttribute('data-strokes',/^0\/[1-9]/)
  }
  await page.waitForTimeout(400)
  return screen
}

for(const scheme of ['light','dark'] as const)test(`fog at each level, ${scheme}`,async({page})=>{
  test.setTimeout(180_000)
  await page.setViewportSize({width:390,height:844});await page.emulateMedia({colorScheme:scheme})
  for(const over of [3,5,8])for(let run=0;run<=over;run++){
    await open(page,{options:{outline:true,meaning:false,pinyin:false,fadeOver:over},run})
    await page.getByTestId('board').first().screenshot({path:`${OUT}/fog-${scheme}-over${over}-level${run}.png`})
  }
})

const offenders=(page:Page)=>page.evaluate(()=>{
  const w=document.documentElement.clientWidth,out:string[]=[]
  if(document.documentElement.scrollWidth>w+1)out.push(`page ${document.documentElement.scrollWidth}>${w}`)
  for(const el of document.querySelectorAll<HTMLElement>('#root *')){
    const r=el.getBoundingClientRect()
    if(r.width&&(r.right>w+0.5||r.left<-0.5)){
      const kids=[...el.children].some(k=>{const q=k.getBoundingClientRect();return q.width&&(q.right>w+0.5||q.left<-0.5)})
      if(!kids)out.push(`${el.tagName.toLowerCase()}[${el.dataset.testid??''}] .${String(el.className).slice(0,80)} ${Math.round(r.left)}-${Math.round(r.right)} "${(el.textContent??'').slice(0,30)}"`)
    }
  }
  return out
})

for(const width of [320,375,390,430])test(`nothing past the edge at ${width} wide`,async({page})=>{
  test.setTimeout(300_000)
  await page.setViewportSize({width,height:Math.round(width*2.16)})
  const report:Record<string,string[]>={}
  await page.goto('/')
  for(const text of ['default','lg','xl','xxl'])for(const answerSize of ['m','xl'])for(const word of [false,true]){
    await page.evaluate(a=>localStorage.setItem('hanzi-practice:appearance',JSON.stringify({answerSize:a,answerCount:4,guides:'clear'})),answerSize)
    await open(page,{options:{outline:true,meaning:true,pinyin:true,fadeOver:5,partsSize:'xl',words:true},text,added:word?['中国']:[]})
    const key=`${width} text=${text} answers=${answerSize} ${word?'word':'char'}`
    report[key]=await offenders(page)
    if(text==='xxl'||report[key].length)await page.screenshot({path:`${OUT}/edge-${width}-${text}-${answerSize}-${word?'word':'char'}.png`})
  }
  writeFileSync(`${OUT}/edge-${width}.json`,JSON.stringify(report,null,1))
  console.log(`EDGE ${width}`,JSON.stringify(report))
})
