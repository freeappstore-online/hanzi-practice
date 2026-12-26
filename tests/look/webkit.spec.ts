import {test,expect,type Page} from '@playwright/test'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'

// Safari's engine (WebKit) as on an iPhone: the sideways-scroll check from look.spec.ts, in a browser tab and as the
// installed app, after a text-size change made in Settings, after turning, and at the largest text. Run by look.yml.
test.skip(!process.env.LOOK,'Only for the look workflow')
test.use({browserName:'webkit',isMobile:true,hasTouch:true,deviceScaleFactor:3,
  userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1'})
const OUT='look-results'
mkdirSync(OUT,{recursive:true})
const OPTIONS={outline:true,meaning:true,pinyin:true,fadeOver:5,partsSize:'xl',words:true}

// The installed app: the page's display-mode rules and navigator.standalone, as iOS gives them.
const installed=(page:Page)=>page.addInitScript(()=>{
  Object.defineProperty(navigator,'standalone',{get:()=>true})
  const real=window.matchMedia.bind(window)
  window.matchMedia=(q:string)=>{
    if(!/display-mode:\s*standalone/.test(q))return real(q)
    const m=real('all')
    return {matches:true,media:q,onchange:null,addEventListener:m.addEventListener.bind(m),removeEventListener:m.removeEventListener.bind(m),
      addListener:m.addListener.bind(m),removeListener:m.removeListener.bind(m),dispatchEvent:m.dispatchEvent.bind(m)} as MediaQueryList
  }
  const add=()=>{const s=document.createElement('style');s.textContent='html,body{height:100vh}html{background-color:var(--panel)}';document.head.append(s)}
  if(document.head)add();else document.addEventListener('DOMContentLoaded',add)
})

const offenders=(page:Page)=>page.evaluate(()=>{
  const w=document.documentElement.clientWidth,out:string[]=[]
  if(document.documentElement.scrollWidth>w+1)out.push(`page ${document.documentElement.scrollWidth}>${w}`)
  if(document.body.scrollWidth>w+1)out.push(`body ${document.body.scrollWidth}>${w}`)
  if(innerWidth>w+1)out.push(`window ${innerWidth}>${w}`)
  for(const el of document.querySelectorAll<HTMLElement>('body *')){
    const r=el.getBoundingClientRect()
    if(r.width&&(r.right>w+0.5||r.left<-0.5)){
      const kids=[...el.children].some(k=>{const q=k.getBoundingClientRect();return q.width&&(q.right>w+0.5||q.left<-0.5)})
      if(!kids)out.push(`${el.tagName.toLowerCase()}[${el.dataset.testid??''}] .${String(el.className).slice(0,80)} ${Math.round(r.left)}-${Math.round(r.right)} "${(el.textContent??'').slice(0,30)}"`)
    }
  }
  return out
})

async function open(page:Page,{text,word,run=0,answerSize}:{text:string;word:boolean;run?:number;answerSize:string}) {
  await page.goto('/')
  await page.evaluate(({text,word,answerSize,options})=>{
    localStorage.setItem('hanzi-practice:cards-options',JSON.stringify(options))
    localStorage.setItem('stores-text-size',text)
    localStorage.setItem('hanzi-practice:added:v1',JSON.stringify(word?['中国']:[]))
    localStorage.setItem('hanzi-practice:appearance',JSON.stringify({answerSize,answerCount:4,guides:'clear'}))
  },{text,word,answerSize,options:OPTIONS})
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
  }
  await page.waitForTimeout(400)
  return screen
}

async function drawOnCard(page:Page,character:string,index=0) {
  const board=page.getByRole('img',{name:/Draw (the )?character/}).nth(index)
  const box=(await board.boundingBox())!,padding=20,scale=(box.width-padding*2)/1024
  const data=JSON.parse(readFileSync(`web/public/characters/${character}.json`,'utf8'))
  for(const points of data.medians){
    const coords=points.map(([x,y]:number[])=>({x:box.x+padding+x*scale,y:box.y+padding+(900-y)*scale}))
    await page.mouse.move(coords[0].x,coords[0].y);await page.mouse.down()
    for(const point of coords.slice(1))await page.mouse.move(point.x,point.y,{steps:2})
    await page.mouse.up()
  }
}

const phones=[{name:'SE',width:320,height:568},{name:'mini',width:375,height:812},{name:'13',width:390,height:844},{name:'ProMax',width:430,height:932}]
for(const mode of ['tab','installed'] as const)for(const phone of phones)test(`WebKit ${mode}, nothing past the edge on iPhone ${phone.name}`,async({page})=>{
  test.setTimeout(600_000)
  if(mode==='installed')await installed(page)
  const size={width:phone.width,height:phone.height}
  await page.setViewportSize(size)
  const report:Record<string,string[]>={}
  for(const text of ['default','lg','xl','xxl'])for(const answerSize of ['m','xl'])for(const word of [false,true]){
    const tag=`${mode} ${phone.name} text=${text} answers=${answerSize} ${word?'word':'char'}`,file=`wk-${mode}-${phone.name}-${text}-${answerSize}-${word?'word':'char'}`
    let screen=await open(page,{text,word,answerSize})
    report[`${tag} draw`]=await offenders(page)
    await open(page,{text,word,answerSize,run:3})
    report[`${tag} faint`]=await offenders(page)
    if(text==='xxl'||report[`${tag} faint`].length)await page.screenshot({path:`${OUT}/${file}-faint.png`})
    await page.setViewportSize({width:size.height,height:size.width});await page.waitForTimeout(400)
    await page.setViewportSize(size);await page.waitForTimeout(400)
    report[`${tag} turned`]=await offenders(page)
    if(report[`${tag} turned`].length)await page.screenshot({path:`${OUT}/${file}-turned.png`})
    screen=await open(page,{text,word,answerSize})
    const chars=[...((await screen.getAttribute('data-character'))!)]
    for(let i=0;i<chars.length;i++){await drawOnCard(page,chars[i],i);await page.waitForTimeout(300)}
    report[`${tag} ${await screen.getAttribute('data-phase')}`]=await offenders(page)
    if(text==='xxl')await page.screenshot({path:`${OUT}/${file}-question.png`})
  }
  writeFileSync(`${OUT}/wk-${mode}-${phone.name}.json`,JSON.stringify(report,null,1))
  // Text size changed in Settings, then back to Practice without a reload.
  await open(page,{text:'default',word:false,answerSize:'m'})
  await page.goto('/profile')
  const textButton=page.getByRole('button',{name:/^Text:/})
  for(let i=0;i<4;i++){
    await textButton.click();await page.waitForTimeout(200)
    const label=await textButton.evaluate(b=>b.getAttribute('aria-label')||b.getAttribute('title')||b.textContent)
    await page.getByRole('link',{name:'Practice',exact:true}).click()
    await expect(page.getByTestId('practice-screen')).toHaveAttribute('data-strokes',/^0\/[1-9]/)
    await page.waitForTimeout(400)
    report[`${mode} ${phone.name} after Settings ${label}`]=await offenders(page)
    if(report[`${mode} ${phone.name} after Settings ${label}`].length)await page.screenshot({path:`${OUT}/wk-${mode}-${phone.name}-settings-${i}.png`})
    await page.getByRole('link',{name:'Settings',exact:true}).click()
  }
  const found=Object.fromEntries(Object.entries(report).filter(([,v])=>v.length))
  writeFileSync(`${OUT}/wk-${mode}-${phone.name}.json`,JSON.stringify(report,null,1))
  console.log(`WEBKIT ${mode} ${phone.name} checked=${Object.keys(report).length}`,JSON.stringify(found))
})

test('WebKit board size after drawing, iPhone SE, largest text',async({page})=>{
  test.setTimeout(120_000)
  await installed(page)
  await page.setViewportSize({width:320,height:568})
  const screen=await open(page,{text:'xxl',word:false,answerSize:'m'})
  const probe=()=>page.evaluate(()=>[...document.querySelectorAll<HTMLElement>('[data-testid=board]')].map(b=>{
    const t=b.querySelector<HTMLElement>('[role=img]')!,svg=t.querySelector('svg'),g=svg?.querySelector('g')
    return {board:Math.round(b.getBoundingClientRect().width),style:b.style.width,target:t.clientWidth,targetH:t.clientHeight,svgW:svg?.getAttribute('width'),svgBox:Math.round(svg?.getBoundingClientRect().width??0),g:g?.getAttribute('transform')}
  }))
  console.log('DBG before',JSON.stringify(await probe()))
  const chars=[...((await screen.getAttribute('data-character'))!)]
  await drawOnCard(page,chars[0])
  for(const t of [50,300,1000,3000]){await page.waitForTimeout(t);console.log(`DBG after ${t}`,await screen.getAttribute('data-phase'),JSON.stringify(await probe()))}
  const board=page.getByTestId('board').first()
  await board.screenshot({path:`${OUT}/dbg-0-stale.png`})
  console.log('DBG groups',await page.evaluate(()=>[...document.querySelectorAll('[data-testid=board] svg > g')].map(g=>g.getAttribute('transform')+' kids='+g.childElementCount+' style='+(g.getAttribute('style')??'')).join(' | ')))
  console.log('DBG filters',await page.evaluate(()=>[...document.querySelectorAll('[data-testid=board] [filter],[data-testid=board] [style*=filter],[data-testid=board] [mask],[data-testid=board] filter')].map(e=>e.tagName+' '+(e.getAttribute('filter')??e.getAttribute('style')??'')+' '+[...e.attributes].map(a=>a.name+'='+a.value.slice(0,60)).join(',')).join(' | ')))
  await page.evaluate(()=>{const svg=document.querySelector<SVGSVGElement>('[data-testid=board] svg')!;svg.style.display='none';void svg.getBoundingClientRect();svg.style.display=''})
  await page.waitForTimeout(200);await board.screenshot({path:`${OUT}/dbg-1-display.png`})
  await page.evaluate(()=>{const svg=document.querySelector<SVGSVGElement>('[data-testid=board] svg')!;svg.parentElement!.append(svg)})
  await page.waitForTimeout(200);await board.screenshot({path:`${OUT}/dbg-2-reappend.png`})
})
