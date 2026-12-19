import { useEffect, useRef, useState } from 'react'
import HanziWriter from 'hanzi-writer'
import { Button } from './Button'
import { PracticeIcon } from './PracticeIcon'
import { loadCharacterData } from './characterData'
import { audioPath } from './audio'
import { CATALOG, type StudyItem, type StudyStats } from './catalog'
import type { Attempt } from './progress'
import type { ReviewEvent } from './review'

/**
 * Card practice, as in the Language app: one card at a time, the character hidden, you draw it,
 * the card turns green (or flashes red on a wrong stroke) and the next character comes up by itself.
 */
const CHARS=CATALOG.filter(i=>i.kind==='character')
const OUTLINE_KEY='hanzi-practice:cards-outline'
const readOutline=()=>{try{return localStorage.getItem(OUTLINE_KEY)==='1'}catch{return false}}

// Reviews that are due first, then new characters in course order, then the longest-waiting ones.
function pick(stats:StudyStats,recent:string[]):StudyItem {
  const now=Date.now(),skip=(i:StudyItem)=>!recent.includes(i.text)
  const due=CHARS.filter(i=>skip(i)&&(stats.reviews[i.text]?.due??Infinity)<=now).sort((a,b)=>stats.reviews[a.text].due-stats.reviews[b.text].due)
  if(due.length)return due[0]
  const fresh=CHARS.find(i=>skip(i)&&!stats.counts[i.text])
  if(fresh)return fresh
  const rest=CHARS.filter(skip).sort((a,b)=>(stats.reviews[a.text]?.due??0)-(stats.reviews[b.text]?.due??0))
  return rest[0]??CHARS[0]
}

type Result=null|'correct'|'wrong'
export function PracticeCards({stats,onCharacterComplete,onReviewEvent,onPacks}:{
  stats:StudyStats;onCharacterComplete:(a:Attempt)=>void;onReviewEvent:(e:ReviewEvent)=>void;onPacks:()=>void
}) {
  const recent=useRef<string[]>([])
  const [item,setItem]=useState<StudyItem>(()=>pick(stats,[]))
  const [outline,setOutline]=useState(readOutline)
  const [round,setRound]=useState(0)
  const [result,setResult]=useState<Result>(null)
  const [strokes,setStrokes]=useState({done:0,total:0})
  const [mistakes,setMistakes]=useState(0)
  const [score,setScore]=useState({cards:0,clean:0,streak:0})
  const [failed,setFailed]=useState(false)
  const node=useRef<HTMLDivElement>(null),writer=useRef<HanziWriter|null>(null)
  const attempt=useRef<ReviewEvent|null>(null),hints=useRef(0),advanceTimer=useRef<ReturnType<typeof setTimeout>>(undefined),flashTimer=useRef<ReturnType<typeof setTimeout>>(undefined)
  const callbacks=useRef({onCharacterComplete,onReviewEvent,stats})
  callbacks.current={onCharacterComplete,onReviewEvent,stats}
  const mode=outline?'guided':'recall'

  const advance=()=>{
    clearTimeout(advanceTimer.current)
    recent.current=[item.text,...recent.current].slice(0,8)
    setItem(pick(callbacks.current.stats,recent.current))
  }
  const play=(text=item.text)=>{try{void new Audio(audioPath(text)).play().catch(()=>{})}catch{/* Audio is optional. */}}

  useEffect(()=>{
    const target=node.current
    if(!target)return
    let canceled=false
    setResult(null);setMistakes(0);setStrokes({done:0,total:0});setFailed(false);hints.current=0
    attempt.current={id:crypto.randomUUID(),character:item.text,mode,mistakes:0,hints:0,at:new Date().toISOString(),completed:false}
    const css=getComputedStyle(document.documentElement)
    const size=target.clientWidth||280
    const w=new HanziWriter(target,{width:size,height:size,padding:20,showCharacter:false,showOutline:outline,
      strokeColor:css.getPropertyValue('--ink').trim(),drawingColor:css.getPropertyValue('--accent').trim(),
      highlightColor:css.getPropertyValue('--success').trim(),outlineColor:css.getPropertyValue(document.documentElement.dataset.theme==='dark'?'--muted':'--accent-soft').trim(),
      charDataLoader:loadCharacterData,strokeAnimationSpeed:1,delayBetweenStrokes:250})
    writer.current=w
    const resize=new ResizeObserver(()=>{const s=target.clientWidth;if(s)w.updateDimensions({width:s,height:s,padding:20})})
    resize.observe(target)
    void w.setCharacter(item.text).then(()=>w.getCharacterData()).then(data=>{
      if(canceled)return
      setStrokes({done:0,total:data.strokes.length})
      void w.quiz({showHintAfterMisses:3,highlightOnComplete:true,
        onMistake:d=>{
          if(canceled||!attempt.current)return
          attempt.current={...attempt.current,mistakes:d.totalMistakes,at:new Date().toISOString()}
          setMistakes(d.totalMistakes);setResult('wrong');callbacks.current.onReviewEvent(attempt.current)
          clearTimeout(flashTimer.current);flashTimer.current=setTimeout(()=>setResult(r=>r==='wrong'?null:r),450)
        },
        onCorrectStroke:d=>{if(!canceled)setStrokes(s=>({...s,done:d.strokeNum+1}))},
        onComplete:d=>{
          if(canceled||!attempt.current)return
          const done={...attempt.current,mistakes:d.totalMistakes,hints:hints.current,completed:true,at:new Date().toISOString()}
          attempt.current=null
          clearTimeout(flashTimer.current);setResult('correct');play(done.character)
          callbacks.current.onReviewEvent(done)
          callbacks.current.onCharacterComplete({character:done.character,mode:done.mode,mistakes:done.mistakes,hints:done.hints,at:done.at})
          const clean=!done.mistakes&&!done.hints
          setScore(s=>({cards:s.cards+1,clean:s.clean+Number(clean),streak:clean?s.streak+1:0}))
          advanceTimer.current=setTimeout(()=>{recent.current=[done.character,...recent.current].slice(0,8);setItem(pick(callbacks.current.stats,recent.current))},1300)
        },
      })
    }).catch(()=>{if(!canceled)setFailed(true)})
    // Warm the next likely card so it opens instantly.
    void loadCharacterData(pick(callbacks.current.stats,[item.text,...recent.current]).text).catch(()=>{})
    return ()=>{canceled=true;clearTimeout(advanceTimer.current);clearTimeout(flashTimer.current);resize.disconnect();w.cancelQuiz();target.replaceChildren();writer.current=null}
  },[item.id,outline,round])

  const hint=()=>{
    if(!attempt.current||!writer.current)return
    hints.current++;attempt.current={...attempt.current,hints:hints.current,at:new Date().toISOString()}
    callbacks.current.onReviewEvent(attempt.current)
    void writer.current.highlightStroke(strokes.done)
  }
  const toggleOutline=()=>{const next=!outline;setOutline(next);try{localStorage.setItem(OUTLINE_KEY,next?'1':'0')}catch{/* Kept for this tab. */}}
  const skip=()=>{setScore(s=>({...s,streak:0}));advance()}

  const tone=result==='correct'?'border-success bg-success-soft':result==='wrong'?'border-danger bg-danger-soft ring-2 ring-danger ring-inset':'border-line-strong'
  return <div className="mx-auto flex max-w-md flex-col gap-3">
    <div className="flex items-center justify-between gap-2">
      <h1 className="text-2xl font-bold">Practice</h1>
      <div className="flex items-center gap-1">
        <Button iconOnly role="switch" aria-checked={outline} aria-label="Show outline" title={outline?'Outline on':'From memory'} onClick={toggleOutline}><PracticeIcon name={outline?'guide':'memory'}/></Button>
        <Button onClick={onPacks}>Packs</Button>
      </div>
    </div>
    <div className="flex justify-center gap-4 text-xs font-semibold tabular-nums text-muted" aria-live="polite">
      <span>{score.cards} done</span><span>{score.clean} clean</span><span>🔥 {score.streak}</span>
    </div>
    <div className={`flex flex-col items-center gap-2 rounded-[2rem] border p-4 text-center shadow-[var(--shadow-soft)] transition-colors duration-200 ${tone}`} style={{background:result?undefined:'var(--card-gradient)'}}>
      <button type="button" className="display-font text-4xl leading-none text-ink" onClick={()=>play()} aria-label={`Play ${item.pinyin}`} title="Play sound">{item.pinyin} 🔊</button>
      <p className="min-h-5 text-base text-muted">{item.meaning}</p>
      <div className="relative aspect-square w-full max-w-[min(320px,calc(100svh-340px))] min-w-[200px] overflow-hidden rounded-2xl bg-paper">
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full text-line-strong" viewBox="0 0 100 100"><path d="M50 0V100 M0 50H100 M0 0L100 100 M100 0L0 100" stroke="currentColor" strokeWidth=".4" strokeDasharray="2 2"/></svg>
        <div key={`${item.id}:${outline}:${round}`} ref={node} role="img" aria-label={`Draw the character for ${item.pinyin}`} className="relative aspect-square w-full touch-none select-none"/>
      </div>
      <p className="text-xs tabular-nums text-muted">{result==='correct'?<span className="display-font text-lg text-success">{item.text} ✓</span>:`${strokes.done}/${strokes.total} strokes${mistakes?` · ${mistakes} wrong`:''}`}</p>
    </div>
    {failed&&<p role="alert" className="text-center text-sm text-danger">Couldn't load this character. <button className="underline" onClick={()=>setRound(n=>n+1)}>Retry</button></p>}
    <div className="flex justify-center gap-2">
      <Button iconOnly aria-label="Show next stroke" title="Show next stroke" disabled={!!result&&result!=='wrong'} onClick={hint}><PracticeIcon name="hint"/></Button>
      <Button iconOnly aria-label="Start this card again" title="Start again" onClick={()=>setRound(n=>n+1)}><PracticeIcon name="restart"/></Button>
      <Button iconOnly aria-label="Skip to next character" title="Skip" onClick={skip}><PracticeIcon name="next"/></Button>
    </div>
  </div>
}
