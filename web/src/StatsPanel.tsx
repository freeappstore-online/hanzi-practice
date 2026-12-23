import { useState } from 'react'
import type { GroupBy, Summary } from './stats-summary'

/** The Stats tab: where you stand, how you are doing lately, and progress by level, set or topic. */
const tone=(pct:number)=>pct>=70?'var(--success)':pct>=40?'var(--warning)':'var(--danger)'
const pct=(n:number,of:number)=>of?Math.round(n/of*100):0
function Tile({label,value,color,detail,testId}:{label:string;value:string;color?:string;detail:string;testId?:string}) {
  return <div data-testid={testId} className="rounded border border-line bg-panel p-2">
    <div className="text-[0.6rem] font-bold uppercase tracking-[0.12em] text-muted">{label}</div>
    <div className="text-xl font-extrabold leading-tight" style={{color:color??'var(--ink)'}}>{value}</div>
    <div className="truncate text-[0.65rem] text-muted">{detail}</div>
  </div>
}
function Section({title,children}:{title:string;children:React.ReactNode}) {
  return <section className="grid gap-1.5"><h2 className="text-xs font-bold uppercase tracking-[0.12em] text-muted">{title}</h2>{children}</section>
}
const GROUPS:{key:GroupBy;label:string}[]=[{key:'hsk',label:'HSK level'},{key:'set',label:'Study set'},{key:'topic',label:'Topic'}]

export function StatsPanel({s,retireAfter,currentLevel,onBringBack,onSelect}:{
  s:Summary;retireAfter:number;currentLevel:string;onBringBack?:()=>void;onSelect:(status:string)=>void
}) {
  const [by,setBy]=useState<GroupBy>('hsk')
  const days=(n:number)=>`${n} day${n===1?'':'s'}`
  return <div data-testid="progress-stats" className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain pb-2">
    <Section title="Where you stand">
      <div className="h-2 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <div className="flex h-full"><span style={{width:`${pct(s.mastered,s.total)}%`,background:'var(--success)'}}/><span style={{width:`${pct(s.learning,s.total)}%`,background:'var(--warning)'}}/></div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Tile testId="stat-mastered" label="Mastered" value={String(s.mastered)} color="var(--success)" detail={retireAfter?`${pct(s.mastered,s.total)}% of ${s.total}`:'Turned off in Settings'}/>
        <Tile testId="stat-learning" label="In progress" value={String(s.learning)} color="var(--warning)" detail="Practised, not mastered"/>
        <Tile testId="stat-ahead" label="Still ahead" value={String(s.ahead)} detail="Not practised yet"/>
      </div>
      <p data-testid="current-level" className="text-xs text-muted">{currentLevel}</p>
    </Section>
    <Section title="Writing, meaning and pronunciation">
      <div data-testid="stats-skills" className="grid grid-cols-3 gap-2">
        {s.skills.map(k=><Tile key={k.skill} testId={`stat-skill-${k.skill}`} label={k.label} value={String(k.known)} color="var(--success)" detail={`known · ${k.practised} practised · ${k.accuracy}% right`}/>)}
      </div>
      <p className="text-xs text-muted">Each is scored on its own. A known meaning or pronunciation stops being asked, apart from a check now and then; writing is known once its hints are fully gone.</p>
    </Section>
    <Section title="How you're doing">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Tile label="Accuracy" value={`${s.accuracy}%`} color={tone(s.accuracy)} detail={`${s.right}/${s.answers} cards right`}/>
        <Tile label="Strong" value={String(s.strong)} color="var(--success)" detail="90%+ and 3+ tries"/>
        <Tile label="Learning" value={String(s.okay)} color="var(--warning)" detail="50–89%"/>
        <Tile label="Struggling" value={String(s.struggling)} color="var(--danger)" detail="Under 50%"/>
        <Tile label="Due now" value={String(s.due)} detail="Ready to review"/>
        <Tile label="Recalled" value={String(s.recalled)} detail="Drawn from memory, no help"/>
        <Tile label="Hardest level" value={String(s.hardest)} detail={s.levels.length>1?'Hints fully gone':'Fading is off'}/>
        <Tile label="Words" value={`${s.words.practised}`} detail={`of ${s.words.total} practised`}/>
      </div>
      {s.levels.length>1&&<div className="flex items-end gap-1 text-[0.6rem] text-muted" aria-label="Characters at each difficulty level">
        {s.levels.map((n,i)=><div key={i} className="flex flex-1 flex-col items-center gap-0.5">
          <span>{n}</span><span className="w-full rounded-sm bg-accent" style={{height:`${Math.max(2,pct(n,Math.max(...s.levels))*0.3)}px`}}/><span>{i===s.levels.length-1?'hardest':`level ${i}`}</span>
        </div>)}
      </div>}
      {s.focus.length>0&&<p className="rounded border border-danger bg-danger-soft px-3 py-1.5 text-xs text-danger">
        Focus on: <span lang="zh-Hans">{s.focus.slice(0,8).join(' ')}</span>{s.focus.length>8?` (+${s.focus.length-8} more)`:''}
      </p>}
      <div className="flex flex-wrap gap-2">
        {[['due','Review'],['weak','Needs work']].map(([id,label])=><button key={id} type="button" className="rounded-full border border-line px-3 py-1 text-xs font-semibold text-ink" onClick={()=>onSelect(id)}>{label}</button>)}
        {onBringBack&&<button type="button" className="rounded-full border border-line px-3 py-1 text-xs font-semibold text-accent-deep" onClick={onBringBack}>Bring mastered back</button>}
      </div>
    </Section>
    <Section title="Your practice">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Tile label="Today" value={String(s.today.cards)} detail={`characters · ${s.today.drawings} drawings`}/>
        <Tile label="Last 7 days" value={String(s.week.cards)} detail={`drawings on ${days(s.week.days)}`}/>
        <Tile label="Streak" value={days(s.streak)} color={s.streak?'var(--success)':undefined} detail={`Best ${days(s.bestStreak)}`}/>
        <Tile label="Best day" value={String(s.bestDay?.count??0)} detail={s.bestDay?`drawings on ${s.bestDay.day}`:'No practice yet'}/>
        <Tile label="All drawings" value={String(s.drawings)} detail={`${s.cleanDrawings} with no mistakes`}/>
        <Tile label="Practice days" value={String(s.practiceDays)} detail="Days with practice"/>
      </div>
    </Section>
    <Section title="By group">
      <div role="group" aria-label="Group by" className="flex gap-1">
        {GROUPS.map(g=><button key={g.key} type="button" aria-pressed={by===g.key} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${by===g.key?'bg-ink text-paper':'text-muted'}`} onClick={()=>setBy(g.key)}>{g.label}</button>)}
      </div>
      <table data-testid="stats-groups" className="w-full text-xs">
        <thead className="text-left text-[0.6rem] uppercase tracking-[0.1em] text-muted"><tr><th className="py-1 font-bold">Group</th><th className="w-[38%] font-bold"><span className="sr-only">Bar</span></th><th className="text-right font-bold">Mastered</th><th className="text-right font-bold">Going</th><th className="text-right font-bold">Ahead</th></tr></thead>
        <tbody>{s.groups[by].map(g=><tr key={g.id} className="border-t border-line">
          <td className="max-w-0 truncate py-1.5 pr-2 font-semibold">{g.label}</td>
          <td className="pr-2"><div className="flex h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true"><span style={{width:`${pct(g.mastered,g.total)}%`,background:'var(--success)'}}/><span style={{width:`${pct(g.learning,g.total)}%`,background:'var(--warning)'}}/></div></td>
          <td className="text-right tabular-nums text-success">{g.mastered}/{g.total}</td><td className="text-right tabular-nums">{g.learning}</td><td className="text-right tabular-nums text-muted">{g.ahead}</td>
        </tr>)}</tbody>
      </table>
    </Section>
  </div>
}
