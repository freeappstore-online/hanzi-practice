import {test,expect,type Page} from '@playwright/test'
import {readFileSync} from 'node:fs'

// Long translations in three or four answer choices wrap only between words, never mid-word,
// never out of their button and never sideways off a phone screen, upright or turned sideways.
test.beforeEach(async({page})=>{await page.addInitScript(()=>{Math.random=()=>0})})

// The longest meanings in the catalog, so the test does not depend on which choices come up.
const LONG=['continuation','strip; measure word for long things','courtyard; institution','question or continuation particle']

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

/** Every problem with the answer buttons: a word split over two lines, text out of its box, a box off screen, tiny text. */
const answerProblems=(page:Page)=>page.evaluate(()=>{
  const problems:string[]=[],width=document.documentElement.clientWidth
  const group=document.querySelector<HTMLElement>('[data-testid="answer-choices"]')!
  for(const button of group.querySelectorAll<HTMLElement>('button')){
    const node=button.firstChild as Text,text=node.data,r=button.getBoundingClientRect(),style=getComputedStyle(button)
    if(button.scrollWidth>button.clientWidth+1)problems.push(`"${text}" spills ${button.scrollWidth}>${button.clientWidth}`)
    if(r.left<-0.5||r.right>width+0.5)problems.push(`"${text}" off screen ${Math.round(r.left)}-${Math.round(r.right)}`)
    if(style.overflowWrap==='anywhere'||style.wordBreak==='break-all')problems.push(`"${text}" may break mid-word`)
    if(parseFloat(style.fontSize)<12)problems.push(`"${text}" at ${style.fontSize}`)
    for(const match of text.matchAll(/\S+/g)){
      const range=document.createRange();range.setStart(node,match.index!);range.setEnd(node,match.index!+match[0].length)
      const tops=new Set([...range.getClientRects()].filter(q=>q.width>0).map(q=>Math.round(q.top)))
      if(tops.size>1)problems.push(`"${match[0]}" split over ${tops.size} lines`)
    }
  }
  if(document.documentElement.scrollWidth>width+1)problems.push(`page scrolls sideways ${document.documentElement.scrollWidth}`)
  return problems
})

for(const phone of [{width:375,height:667},{width:390,height:844},{width:430,height:932}]){
  test(`long translations in 3 and 4 choices wrap between words at ${phone.width}x${phone.height}, upright and sideways`,async({page})=>{
    test.setTimeout(120_000)
    for(const answerSize of ['m','xl'])for(const answerCount of [3,4]){
      await page.setViewportSize(phone)
      await page.goto('/')
      await page.evaluate(([answerSize,answerCount])=>{
        localStorage.setItem('hanzi-practice:appearance',JSON.stringify({answerSize,answerCount}))
        localStorage.setItem('hanzi-practice:cards-options',JSON.stringify({direction:'sound',outline:true,meaning:true,pinyin:false,faintCue:false}))
      },[answerSize,answerCount] as const)
      await page.reload()
      await drawOnCard(page)
      const group=page.getByRole('group',{name:'What does it mean?'})
      await expect(group.getByRole('button')).toHaveCount(answerCount)
      const label=`${answerSize} ${answerCount}`
      // The real choices first, then the longest meanings in their place.
      await expect.poll(()=>answerProblems(page),{message:`${label} real choices`}).toEqual([])
      await page.evaluate(long=>{
        document.querySelectorAll('[data-testid="answer-choices"] button').forEach((b,i)=>{(b.firstChild as Text).data=long[i]})
      },LONG.slice(0,answerCount))
      await expect.poll(()=>answerProblems(page),{message:`${label} upright`}).toEqual([])
      await page.setViewportSize({width:phone.height,height:phone.width})
      await expect.poll(()=>answerProblems(page),{message:`${label} sideways`}).toEqual([])
      await page.setViewportSize(phone)
      await expect.poll(()=>answerProblems(page),{message:`${label} upright again`}).toEqual([])
      await page.screenshot({path:`/tmp/hanzi-long-answers-${answerSize}-${answerCount}-${phone.width}.png`})
    }
  })
}
