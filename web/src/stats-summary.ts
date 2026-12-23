import type { StudyItem, StudyStats } from './catalog'
import { isRetired, type CardStats } from './card-stats'
import { localDay, type Progress } from './progress'
import { hskOf } from './progression'
import { KNOWN, skillsOf, type AllSkills, type Skill } from './skills'

/**
 * Everything the Stats tab shows, worked out in one place so it can be tested.
 * A character is mastered once it has been right enough times at its hardest level (Settings),
 * in progress once practised, and ahead until then.
 */
export type GroupBy='hsk'|'set'|'topic'
export type GroupRow={id:string;label:string;total:number;mastered:number;learning:number;ahead:number}
export type Summary={
  total:number;mastered:number;learning:number;ahead:number;due:number;recalled:number
  answers:number;right:number;accuracy:number
  strong:number;okay:number;struggling:number;focus:string[]
  hardest:number;levels:number[]
  today:{cards:number;drawings:number};week:{cards:number;days:number};streak:number;bestStreak:number;bestDay:{day:string;count:number}|null
  practiceDays:number;drawings:number;cleanDrawings:number
  words:{total:number;practised:number}
  /** Writing, meaning and pronunciation, scored apart: how many characters have each one practised, known, and how often right. */
  skills:{skill:Skill;label:string;practised:number;known:number;accuracy:number}[]
  groups:Record<GroupBy,GroupRow[]>
}
const DAY=86400000
const label=(item:StudyItem,dimension:'set'|'topic')=>item.tags.find(t=>t.dimension===dimension)?.label??'Other'

/** Days in a row with practice, ending today (or yesterday, so a streak is not lost before today's first card). */
export function dayStreaks(days:Set<string>,now=Date.now()) {
  const sorted=[...days].sort()
  let best=0,run=0,prev=0
  for(const d of sorted){const t=Date.parse(d);run=prev&&Math.round((t-prev)/DAY)===1?run+1:1;prev=t;best=Math.max(best,run)}
  const day=(offset:number)=>localDay(new Date(now-offset*DAY).toISOString())
  let current=0,start=days.has(day(0))?0:days.has(day(1))?1:-1
  if(start>=0)while(days.has(day(start+current)))current++
  return {current,best}
}

export function summarize({chars,words,cards,stats,progress,retireAfter,fadeOver,skills={},now=Date.now()}:{
  chars:StudyItem[];words:StudyItem[];cards:CardStats;stats:StudyStats;progress:Progress;retireAfter:number;fadeOver:number;skills?:AllSkills;now?:number
}):Summary {
  const rows=chars.map(item=>{
    const s=cards[item.text],correct=s?.correct??0,wrong=s?.wrong??0,total=correct+wrong
    const mastered=isRetired(cards,item.text,retireAfter)
    const seen=total>0||!!stats.counts[item.text]
    return {item,correct,total,pct:total?correct/total*100:-1,mastered,state:mastered?'mastered':seen?'learning':'ahead' as 'mastered'|'learning'|'ahead',run:skills[item.text]?skills[item.text].write.run:s?.run??0}
  })
  const count=(state:string)=>rows.filter(r=>r.state===state).length
  const tried=rows.filter(r=>r.total>0)
  const answers=tried.reduce((n,r)=>n+r.total,0),right=tried.reduce((n,r)=>n+r.correct,0)
  const struggling=tried.filter(r=>r.pct<50)
  const levels=Array.from({length:(fadeOver||0)+1},()=>0)
  for(const r of rows)if(r.total>0)levels[Math.min(r.run,fadeOver)]++
  const skillRows=(['write','meaning','pinyin'] as Skill[]).map(skill=>{
    const scores=chars.map(i=>skillsOf(skills,i.text)[skill]).filter(x=>x.right+x.wrong>0)
    const right=scores.reduce((n,x)=>n+x.right,0),all=scores.reduce((n,x)=>n+x.right+x.wrong,0)
    const known=scores.filter(x=>x.run>=(skill==='write'&&fadeOver?fadeOver:KNOWN)).length
    return {skill,label:skill==='write'?'Writing':skill==='meaning'?'Meaning':'Pronunciation',practised:scores.length,known,accuracy:all?Math.round(right/all*100):0}
  })
  const today=localDay(new Date(now).toISOString())
  const weekAgo=now-6*DAY
  const days=new Map<string,number>()
  for(const a of progress)days.set(localDay(a.at),(days.get(localDay(a.at))??0)+1)
  const cardsToday=rows.filter(r=>cards[r.item.text]?.lastSeen&&localDay(new Date(cards[r.item.text].lastSeen).toISOString())===today)
  if(cardsToday.length&&!days.has(today))days.set(today,0)
  const {current,best}=dayStreaks(new Set(days.keys()),now)
  const bestDay=[...days].sort((a,b)=>b[1]-a[1])[0]
  const todays=progress.filter(a=>localDay(a.at)===today)
  const week=progress.filter(a=>Date.parse(a.at)>=Date.parse(localDay(new Date(weekAgo).toISOString())))
  const group=(key:(item:StudyItem)=>{id:string;label:string;order:number})=>{
    const map=new Map<string,GroupRow&{order:number}>()
    for(const r of rows){const g=key(r.item),row=map.get(g.id)??{id:g.id,label:g.label,order:g.order,total:0,mastered:0,learning:0,ahead:0};row.total++;row[r.state]++;map.set(g.id,row)}
    return [...map.values()].sort((a,b)=>a.order-b.order||a.label.localeCompare(b.label)).map(({order:_,...row})=>row)
  }
  return {
    total:rows.length,mastered:count('mastered'),learning:count('learning'),ahead:count('ahead'),
    due:rows.filter(r=>(stats.reviews[r.item.text]?.due??Infinity)<=now).length,
    recalled:rows.filter(r=>stats.recalled.has(r.item.text)).length,
    answers,right,accuracy:answers?Math.round(right/answers*100):0,
    strong:tried.filter(r=>r.pct>=90&&r.total>=3).length,okay:tried.filter(r=>r.pct>=50&&!(r.pct>=90&&r.total>=3)).length,struggling:struggling.length,
    focus:[...struggling].sort((a,b)=>a.pct-b.pct).map(r=>r.item.text),
    hardest:fadeOver?rows.filter(r=>r.run>=fadeOver).length:0,levels,
    today:{cards:cardsToday.length,drawings:todays.length},
    week:{cards:week.length,days:new Set(week.map(a=>localDay(a.at))).size},
    streak:current,bestStreak:best,bestDay:bestDay&&bestDay[1]>0?{day:bestDay[0],count:bestDay[1]}:null,
    practiceDays:[...days.values()].filter(n=>n>0).length,drawings:progress.length,cleanDrawings:progress.filter(a=>!a.mistakes&&!a.hints).length,
    words:{total:words.length,practised:words.filter(w=>stats.counts[w.text]).length},
    skills:skillRows,
    groups:{
      hsk:group(i=>{const h=hskOf(i.text);return {id:String(h),label:h===99?'Unlisted':`HSK ${h===7?'7–9':h}`,order:h}}),
      set:group(i=>{const l=label(i,'set');return {id:l,label:l.replace(/^Set (\d+) · /,'$1 · '),order:Number(l.match(/^Set (\d+)/)?.[1]??99)}}),
      topic:group(i=>({id:label(i,'topic'),label:label(i,'topic'),order:0})),
    },
  }
}
