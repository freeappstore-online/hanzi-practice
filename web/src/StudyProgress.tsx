import { useState } from 'react'
import { PageHeader } from '@freeappstore/sdk/ui'
import { CATALOG, type StudyItem, type StudyStats } from './catalog'
import { localDay, type Mode, type Progress } from './progress'
import { isRetired, unretire, useCardStats } from './card-stats'
import { usePracticeOptions } from './practice-options'
import { currentLevel } from './progression'

/**
 * Per-character stats, laid out like the Language app's stats (#14): summary tiles, what to focus on,
 * sort chips and one row per character. The summary is its own Stats tab, so the list has the room. The list scrolls in its own panel; the page does not (#15).
 */
type SortKey='worst'|'best'|'most'|'least'|'new'
const SORTS:{key:SortKey;label:string}[]=[{key:'worst',label:'Weakest'},{key:'best',label:'Strongest'},{key:'most',label:'Most seen'},{key:'least',label:'Least seen'},{key:'new',label:'New'}]
const CHARS=CATALOG.filter(i=>i.kind==='character')
const tone=(pct:number)=>pct>=70?'var(--success)':pct>=40?'var(--warning)':'var(--danger)'

function MiniStat({label,value,color,detail}:{label:string;value:string;color:string;detail:string}) {
  return <div className="rounded border border-line bg-panel p-2">
    <div className="text-[0.6rem] font-bold uppercase tracking-[0.12em] text-muted">{label}</div>
    <div className="text-xl font-extrabold leading-tight" style={{color}}>{value}</div>
    <div className="truncate text-[0.65rem] text-muted">{detail}</div>
  </div>
}

export function StudyProgress({progress,stats,practice,selectStatus}:{progress:Progress;stats:StudyStats;practice:(items:StudyItem[],mode:Mode)=>void;selectStatus:(status:string)=>void}) {
  const [view,setView]=useState<SortKey|'stats'>('worst'),sort=view==='stats'?'worst':view
  const cards=useCardStats()
  const [{retireAfter}]=usePracticeOptions()
  const today=localDay(new Date().toISOString())
  const todayCount=progress.filter(a=>localDay(a.at)===today).length
  const lastMode=new Map(progress.map(a=>[a.character,a.mode]))

  const rows=CHARS.map(item=>{
    const s=cards[item.text],correct=s?.correct??0,wrong=s?.wrong??0,total=correct+wrong
    return {item,correct,total,pct:total?Math.round(correct/total*100):-1,retired:isRetired(cards,item.text,retireAfter),seen:total>0||!!stats.counts[item.text]}
  })
  const seen=rows.filter(r=>r.total>0),unseen=rows.filter(r=>!r.seen)
  const struggling=seen.filter(r=>r.pct<50),learning=seen.filter(r=>r.pct>=50&&r.pct<90),mastered=seen.filter(r=>r.pct>=90&&r.total>=3)
  const retired=rows.filter(r=>r.retired)
  const level=currentLevel(CHARS,cards,retireAfter)
  const answers=seen.reduce((n,r)=>n+r.total,0),right=seen.reduce((n,r)=>n+r.correct,0)
  const overall=answers?Math.round(right/answers*100):0

  const sorted=[...rows]
  const tried=(a:typeof rows[number],b:typeof rows[number])=>!a.total?1:!b.total?-1:0
  if(sort==='worst')sorted.sort((a,b)=>tried(a,b)||a.pct-b.pct||b.total-a.total)
  else if(sort==='best')sorted.sort((a,b)=>tried(a,b)||b.pct-a.pct||b.total-a.total)
  else if(sort==='most')sorted.sort((a,b)=>b.total-a.total)
  else if(sort==='least')sorted.sort((a,b)=>tried(a,b)||a.total-b.total)
  else sorted.sort((a,b)=>Number(a.seen)-Number(b.seen))

  // The overall stats are one tab beside the list's sort tabs, so on a phone the list gets the screen.
  return <div className="flex min-h-0 flex-1 flex-col gap-2">
    <div className="sr-only"><PageHeader title="Progress"/></div>
    <div role="group" aria-label="Progress view" className="flex shrink-0 flex-wrap gap-1">
      {[{key:'stats' as const,label:'Stats'},...SORTS].map(({key,label})=><button key={key} type="button" aria-pressed={view===key} className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${view===key?'bg-ink text-paper':'text-muted'}`} onClick={()=>setView(key)}>{label}</button>)}
    </div>
    {view==='stats'?<div data-testid="progress-stats" className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <MiniStat label="Overall" value={`${overall}%`} color={tone(overall)} detail={`${right}/${answers} right · ${todayCount} today`}/>
      <MiniStat label="Strong" value={String(mastered.length)} color="var(--success)" detail="90%+ and 3+ tries"/>
      <MiniStat label="Learning" value={String(learning.length)} color="var(--warning)" detail="50–89%"/>
      <MiniStat label="Struggling" value={String(struggling.length)} color="var(--danger)" detail="Under 50%"/>
    </div>
    {struggling.length>0&&<p className="rounded border border-danger bg-danger-soft px-3 py-1.5 text-xs text-danger">
      Focus on: <span lang="zh-Hans">{[...struggling].sort((a,b)=>a.pct-b.pct).slice(0,8).map(r=>r.item.text).join(' ')}</span>{struggling.length>8?` (+${struggling.length-8} more)`:''}
    </p>}
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
      <span data-testid="current-level">{level?`Now learning: ${level.label} · ${level.known} of ${level.total} known`:'Every level known'}</span>
      <span>{seen.length} practised · {unseen.length} not yet</span>
      {retireAfter>0&&<span>{retired.length} mastered</span>}
      {retired.length>0&&<button type="button" className="font-semibold text-accent-deep underline" onClick={()=>unretire(retired.map(r=>r.item.text))}>Bring all back</button>}
    </div>
    <div className="flex gap-2">{[['due','Review'],['weak','Needs work']].map(([id,label])=><button key={id} type="button" className="rounded-full border border-line px-3 py-1 text-xs font-semibold text-ink" onClick={()=>selectStatus(id)}>{label}</button>)}</div>
    </div>:
    <ul aria-label="Characters" data-testid="character-stats" className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain rounded border border-line bg-panel">
      {sorted.map(r=><li key={r.item.id} data-testid={`stats-${r.item.text}`} className="flex items-center gap-2 border-b border-line pr-2 last:border-b-0">
        <button type="button" aria-label={`Practice ${r.item.text}`} className="flex min-w-0 flex-1 items-center gap-3 px-3 py-1.5 text-left hover:bg-paper-deep" onClick={()=>practice([r.item],lastMode.get(r.item.text)??'guided')}>
          <span className="w-9 shrink-0 text-center text-3xl leading-none" lang="zh-Hans">{r.item.text}</span>
          <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{r.item.pinyin}</span><span className="block truncate text-xs text-muted">{r.item.meaning}</span></span>
          {r.total===0?<span className="shrink-0 text-xs text-muted">{r.seen?'seen':'new'}</span>:<span className="flex shrink-0 items-center gap-2">
            <span className="h-1.5 w-12 overflow-hidden rounded-full bg-line sm:w-16" aria-hidden="true"><span className="block h-full rounded-full" style={{width:`${r.pct}%`,background:tone(r.pct)}}/></span>
            <span className="w-9 text-right text-xs font-semibold" style={{color:tone(r.pct)}}>{r.pct}%</span>
            <span className="w-10 text-right text-[0.65rem] text-muted">{r.correct}/{r.total}</span>
          </span>}
        </button>
        {r.retired&&<button type="button" aria-label={`Bring back ${r.item.text}`} title="Mastered: bring back into Practice" className="shrink-0 rounded-full border border-success px-2 py-0.5 text-[0.65rem] font-semibold text-success" onClick={()=>unretire([r.item.text])}>Mastered ↺</button>}
      </li>)}
    </ul>}
  </div>
}
