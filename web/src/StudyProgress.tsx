import { useEffect, useRef, useState } from 'react'
import { PageHeader } from '@freeappstore/sdk/ui'
import { CATALOG, type StudyItem, type StudyStats } from './catalog'
import type { Mode, Progress } from './progress'
import { isRetired, unretire, useCardStats } from './card-stats'
import { usePracticeOptions } from './practice-options'
import { currentLevel } from './progression'
import { summarize } from './stats-summary'
import { useSkills } from './skills'
import { StatsPanel } from './StatsPanel'

/**
 * Per-character stats, laid out like the Language app's stats (#14): summary tiles, what to focus on,
 * sort chips and one row per character. The summary is its own Stats tab, so the list has the room. The list scrolls in its own panel; the page does not (#15).
 */
type SortKey='worst'|'best'|'most'|'least'|'new'
const SORTS:{key:SortKey;label:string}[]=[{key:'worst',label:'Weakest'},{key:'best',label:'Strongest'},{key:'most',label:'Most seen'},{key:'least',label:'Least seen'},{key:'new',label:'New'}]
const CHARS=CATALOG.filter(i=>i.kind==='character'),WORD_ITEMS=CATALOG.filter(i=>i.kind==='word')
const PAGE=80
const tone=(pct:number)=>pct>=70?'var(--success)':pct>=40?'var(--warning)':'var(--danger)'

export function StudyProgress({progress,stats,practice,selectStatus}:{progress:Progress;stats:StudyStats;practice:(items:StudyItem[],mode:Mode)=>void;selectStatus:(status:string)=>void}) {
  const [view,setView]=useState<SortKey|'stats'>('worst'),sort=view==='stats'?'worst':view
  // With about 1,900 characters the list draws a page at a time as it scrolls, so it opens quickly on a phone.
  const [shown,setShown]=useState(PAGE),more=useRef<HTMLLIElement|null>(null),list=useRef<HTMLUListElement|null>(null)
  useEffect(()=>{setShown(PAGE);list.current?.scrollTo(0,0)},[view])
  useEffect(()=>{
    const target=more.current
    if(!target||typeof IntersectionObserver==='undefined')return
    const watch=new IntersectionObserver(e=>{if(e.some(x=>x.isIntersecting))setShown(n=>n+PAGE*2)},{root:list.current,rootMargin:'400px'})
    watch.observe(target);return ()=>watch.disconnect()
  },[view,shown])
  const cards=useCardStats(),skills=useSkills()
  const [{retireAfter,fadeOver}]=usePracticeOptions()
  const lastMode=new Map(progress.map(a=>[a.character,a.mode]))

  const rows=CHARS.map(item=>{
    const s=cards[item.text],correct=s?.correct??0,wrong=s?.wrong??0,total=correct+wrong
    return {item,correct,total,pct:total?Math.round(correct/total*100):-1,retired:isRetired(cards,item.text,retireAfter),seen:total>0||!!stats.counts[item.text]}
  })
  const retired=rows.filter(r=>r.retired)
  const level=currentLevel(CHARS,cards,retireAfter)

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
    {view==='stats'?<StatsPanel s={summarize({chars:CHARS,words:WORD_ITEMS,cards,stats,progress,retireAfter,fadeOver,skills})} retireAfter={retireAfter}
      currentLevel={level?`Now learning: ${level.label} · ${level.known} of ${level.total} known`:'Every level known'}
      onBringBack={retired.length?()=>unretire(retired.map(r=>r.item.text)):undefined} onSelect={selectStatus}/>:
    <ul ref={list} aria-label="Characters" data-testid="character-stats" className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain rounded border border-line bg-panel">
      {sorted.slice(0,shown).map(r=><li key={r.item.id} data-testid={`stats-${r.item.text}`} className="flex items-center gap-2 border-b border-line pr-2 last:border-b-0">
        <button type="button" aria-label={`Practice ${r.item.text}`} className="flex min-w-0 flex-1 items-center gap-3 px-3 py-1.5 text-left hover:bg-paper-deep" onClick={()=>practice([r.item],lastMode.get(r.item.text)??'guided')}>
          <span className="min-w-9 shrink-0 text-center text-3xl leading-none" lang="zh-Hans">{r.item.text}</span>
          {/* The bar sits under the name and the two numbers stack, so at a large text size nothing lands on top of anything else. */}
          <span data-testid="stats-name" className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{r.item.pinyin}</span><span className="block truncate text-xs text-muted">{r.item.meaning}</span>
            {r.total>0&&<span className="mt-1 block h-1 w-full max-w-24 overflow-hidden rounded-full bg-line" aria-hidden="true"><span className="block h-full rounded-full" style={{width:`${r.pct}%`,background:tone(r.pct)}}/></span>}</span>
          {r.total===0?<span data-testid="stats-values" className="shrink-0 text-xs text-muted">{r.seen?'seen':'new'}</span>:<span data-testid="stats-values" className="flex shrink-0 flex-col items-end leading-tight">
            <span className="whitespace-nowrap text-xs font-semibold" style={{color:tone(r.pct)}}>{r.pct}%</span>
            <span className="whitespace-nowrap text-[0.65rem] text-muted">{r.correct}/{r.total}</span>
          </span>}
        </button>
        {r.retired&&<button type="button" aria-label={`Bring back ${r.item.text}`} title="Mastered: bring back into Practice" className="shrink-0 rounded-full border border-success px-2 py-0.5 text-[0.65rem] font-semibold text-success" onClick={()=>unretire([r.item.text])}>Mastered ↺</button>}
      </li>)}
      {shown<sorted.length&&<li ref={more} aria-hidden="true" data-testid="stats-more" className="h-8"/>}
    </ul>}
  </div>
}
