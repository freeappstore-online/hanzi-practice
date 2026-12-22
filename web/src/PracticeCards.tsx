import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import HanziWriter from 'hanzi-writer'
import { Button } from './Button'
import { PracticeIcon } from './PracticeIcon'
import { loadCharacterData } from './characterData'
import { audioPath } from './audio'
import { answerText, useAppearance } from './appearance'
import { FADE_OPTIONS, MODES, PRECISION, cardOptions, roundOrder, toneChoices, usePracticeOptions, type PracticeOptions } from './practice-options'
import { Choice } from './Choice'
import { DictionaryPopup } from './DictionaryPopup'
import { partsOf, partsToShow } from './parts'
import { CATALOG, type StudyItem, type StudyStats } from './catalog'
import type { Attempt } from './progress'
import type { ReviewEvent } from './review'
import { isRetired, readCardStats, recordCardResult, unretire, useCardStats } from './card-stats'
import { RECENT_LIMIT, learningOrder, pickCard, readRecent, saveRecent } from './progression'
import { setPracticeBusy } from './busy'
import { applyFog, atHardest, clearHintFog, faded, hintFade, type FadeOver, type HintFade } from './hint-fade'
import { makeChoices, type ChoiceItem } from './choices'
import { useFitAnswers } from './fit-answers'

/**
 * Card practice, as in the Language app: one card at a time, the character hidden, you draw it,
 * the card turns green (or flashes red on a wrong stroke) and the next character comes up by itself.
 * Optional rounds after drawing: pick the meaning, pick the pinyin, from two to four choices (Settings > Appearance).
 * The sound plays once when a card appears. The whole screen fits the window: the board shrinks rather than the page scrolling.
 */
const CHARS=learningOrder(CATALOG.filter(i=>i.kind==='character'))

// Due reviews, then new characters in HSK order, then the learning ones; see pickCard (#17, #20).
const pick=(stats:StudyStats,recent:string[],retireAfter=0):StudyItem=>pickCard(CHARS,stats.reviews,readCardStats(),stats.counts,recent,retireAfter)

// Wrong answers get closer to the right one as the character gets harder (choices.ts).
const POOL:ChoiceItem[]=CHARS.map(i=>({text:i.text,pinyin:i.pinyin,meaning:i.meaning,strokes:i.strokes,topic:i.tags.find(t=>t.dimension==='topic')?.label}))
const choices=(item:StudyItem,field:'meaning'|'pinyin',count:number,closeness:number)=>makeChoices(POOL.find(p=>p.text===item.text)??{...item},POOL,field,count,closeness)

type Phase='draw'|'meaning'|'pinyin'|'done'
type Result=null|'correct'|'wrong'
export function PracticeCards({stats,onCharacterComplete,onReviewEvent}:{
  stats:StudyStats;onCharacterComplete:(a:Attempt)=>void;onReviewEvent:(e:ReviewEvent)=>void
}) {
  const recent=useRef<string[]>(readRecent())
  const [saved,setOptions]=usePracticeOptions()
  const options=cardOptions(saved),english=options.direction==='english'
  const [item,setItem]=useState<StudyItem>(()=>pick(stats,recent.current,options.retireAfter))
  const cardStats=useCardStats()
  const retired=options.retireAfter?CHARS.filter(i=>isRetired(cardStats,i.text,options.retireAfter)):[]
  const allRetired=retired.length===CHARS.length
  const [appearance]=useAppearance()
  const rootRef=useRef<HTMLDivElement>(null),boardRef=useRef<HTMLDivElement>(null)
  const [boardSize,setBoardSize]=useState(320),[viewport,setViewport]=useState(0)
  const [showOptions,setShowOptions]=useState(false)
  const [round,setRound]=useState(0)
  const [phase,setPhase]=useState<Phase>('draw')
  const [result,setResult]=useState<Result>(null)
  const [strokes,setStrokes]=useState({done:0,total:0})
  const [mistakes,setMistakes]=useState(0)
  const [choice,setChoice]=useState<{list:string[];wrong:string[];picked:string|null}>({list:[],wrong:[],picked:null})
  const [score,setScore]=useState({cards:0,clean:0,streak:0})
  const [failed,setFailed]=useState(false)
  const [fade,setFade]=useState<HintFade>(()=>hintFade(0,0)),fadeRef=useRef<HintFade>(fade)
  const node=useRef<HTMLDivElement>(null),writer=useRef<HanziWriter|null>(null)
  const attempt=useRef<ReviewEvent|null>(null),hints=useRef(0),missed=useRef(false),lastDraw=useRef<{clean:boolean;mode:ReviewEvent['mode']}|null>(null)
  const advanceTimer=useRef<ReturnType<typeof setTimeout>>(undefined),flashTimer=useRef<ReturnType<typeof setTimeout>>(undefined)
  const live=useRef<{onCharacterComplete:typeof onCharacterComplete;onReviewEvent:typeof onReviewEvent;stats:StudyStats;options:PracticeOptions;item:StudyItem;appearance:typeof appearance}>({onCharacterComplete,onReviewEvent,stats,options,item,appearance})
  live.current={onCharacterComplete,onReviewEvent,stats,options,item,appearance}
  const mode=options.outline?'guided':'recall'

  const setOption=(key:'outline'|'meaning'|'pinyin')=>setOptions({[key]:!saved[key]})
  const goNext=(delay:number)=>{
    clearTimeout(advanceTimer.current)
    advanceTimer.current=setTimeout(()=>{const cur=live.current.item;recent.current=[cur.text,...recent.current.filter(t=>t!==cur.text)].slice(0,RECENT_LIMIT);saveRecent(recent.current);setItem(pick(live.current.stats,recent.current,live.current.options.retireAfter))},delay)
  }
  const finish=(delay:number)=>{
    const clean=!missed.current
    recordCardResult(live.current.item.text,clean,Date.now(),atHardest(fadeRef.current))
    // A missed meaning or tone question brings the card back as soon as a drawing mistake would (#20).
    if(!clean&&lastDraw.current?.clean)live.current.onReviewEvent({id:crypto.randomUUID(),character:live.current.item.text,mode:lastDraw.current.mode,mistakes:1,hints:0,at:new Date().toISOString(),completed:true})
    setScore(s=>({cards:s.cards+1,clean:s.clean+Number(clean),streak:clean?s.streak+1:0}))
    setPhase('done');goNext(delay)
  }
  // After drawing: meaning round, then pinyin round, then the next card.
  const nextRound=(from:Phase,delay:number)=>{
    const o=live.current.options,cur=live.current.item
    const order:Phase[]=roundOrder(o)
    const upcoming=order.slice(from==='draw'?0:order.indexOf(from)+1).find(p=>o[p as 'meaning'|'pinyin'])
    if(!upcoming){finish(delay);return}
    clearTimeout(advanceTimer.current)
    advanceTimer.current=setTimeout(()=>{setResult(null);setChoice({list:o.direction==='english'?toneChoices(cur.pinyin):choices(cur,upcoming as 'meaning'|'pinyin',live.current.appearance.answerCount,fadeRef.current.fraction),wrong:[],picked:null});setPhase(upcoming)},from==='draw'?700:delay)
  }
  const play=(text=item.text)=>{try{void new Audio(audioPath(text)).play().catch(()=>{})}catch{/* Audio is optional. */}}

  // Fit everything in the window (browser tab or installed full-screen app): measure what is left
  // under the top bar, minus page padding and the safe area, and give the board whatever remains.
  useEffect(()=>{
    const bump=()=>setViewport(v=>v+1)
    addEventListener('resize',bump);visualViewport?.addEventListener('resize',bump);void document.fonts?.ready.then(bump)
    return ()=>{removeEventListener('resize',bump);visualViewport?.removeEventListener('resize',bump)}
  },[])
  useLayoutEffect(()=>{
    const root=rootRef.current,board=boardRef.current
    if(!root||!board)return
    const px=(el:Element|null,prop:'paddingBottom')=>el?parseFloat(getComputedStyle(el)[prop])||0:0
    const height=visualViewport?.height??innerHeight
    // The content area ends above the installed app's status bar, so measure to its bottom edge.
    const main=document.getElementById('main'),bottom=main?Math.min(height,main.getBoundingClientRect().bottom):height
    const room=bottom-(root.getBoundingClientRect().top+scrollY+(main?.scrollTop??0))-px(root.parentElement,'paddingBottom')
    const card=board.parentElement,cs=card?getComputedStyle(card):null,inset=cs?parseFloat(cs.paddingLeft)+parseFloat(cs.paddingRight)+parseFloat(cs.borderLeftWidth)+parseFloat(cs.borderRightWidth):0,width=root.clientWidth-inset
    const next=Math.max(96,Math.floor(Math.min(440,width,board.offsetHeight+room-root.offsetHeight)))
    if(Math.abs(next-boardSize)>1)setBoardSize(next)
  })
  // A half-done card holds back an app update (#19).
  useEffect(()=>{setPracticeBusy(phase!=='done'&&(strokes.done>0||phase!=='draw'));return ()=>setPracticeBusy(false)},[phase,strokes.done])
  // Pronounce each card once (#9, #12): as it appears, or, if asked, once the meaning is shown.
  // English to Chinese (#18) keeps the sound until the tone is right.
  useEffect(()=>{const o=live.current.options;if(o.direction!=='english'&&(o.sound==='start'||!o.meaning))play(item.text)},[item.id,round,options.direction])

  useEffect(()=>{
    const target=node.current
    if(!target)return
    let canceled=false
    setPhase('draw');setResult(null);setMistakes(0);setStrokes({done:0,total:0});setFailed(false);setChoice({list:[],wrong:[],picked:null})
    hints.current=0;missed.current=false;lastDraw.current=null
    attempt.current={id:crypto.randomUUID(),character:item.text,mode,mistakes:0,hints:0,at:new Date().toISOString(),completed:false}
    const css=getComputedStyle(document.documentElement)
    const size=target.clientWidth||280
    // Each fully right card in a row makes this character harder (see hint-fade.ts).
    const fade=hintFade(readCardStats()[item.text]?.run,live.current.options.fadeOver)
    fadeRef.current=fade;setFade(fade)
    const success=css.getPropertyValue('--success').trim()
    const w=new HanziWriter(target,{width:size,height:size,padding:20,showCharacter:false,showOutline:options.outline,
      strokeColor:css.getPropertyValue('--ink').trim(),drawingColor:css.getPropertyValue('--accent').trim(),
      highlightColor:faded(success,fade.hint),highlightCompleteColor:success,strokeHighlightSpeed:fade.speed,
      outlineColor:faded(css.getPropertyValue(document.documentElement.dataset.theme==='dark'?'--muted':'--accent-soft'),fade.outline),
      charDataLoader:loadCharacterData,strokeAnimationSpeed:1,delayBetweenStrokes:250})
    writer.current=w
    const seed=Math.floor(Math.random()*1000)
    const resize=new ResizeObserver(()=>{const s=target.clientWidth;if(s){w.updateDimensions({width:s,height:s,padding:20});applyFog(target,fade,seed)}})
    resize.observe(target)
    void w.setCharacter(item.text).then(()=>w.getCharacterData()).then(data=>{
      if(canceled)return
      applyFog(target,fade,seed)
      setStrokes({done:0,total:data.strokes.length})
      const check=PRECISION[live.current.options.precision]
      void w.quiz({leniency:check.leniency,showHintAfterMisses:fade.autoHint?check.hintAfter+fade.extraMisses:false,highlightOnComplete:true,
        onMistake:d=>{
          if(canceled||!attempt.current)return
          missed.current=true
          attempt.current={...attempt.current,mistakes:d.totalMistakes,at:new Date().toISOString()}
          setMistakes(d.totalMistakes);setResult('wrong');live.current.onReviewEvent(attempt.current)
          clearTimeout(flashTimer.current);flashTimer.current=setTimeout(()=>setResult(r=>r==='wrong'?null:r),450)
        },
        onCorrectStroke:d=>{if(canceled)return;if(!d.strokesRemaining)clearHintFog(target);setStrokes(s=>({...s,done:d.strokeNum+1}))},
        onComplete:d=>{
          if(canceled||!attempt.current)return
          const done={...attempt.current,mistakes:d.totalMistakes,hints:hints.current,completed:true,at:new Date().toISOString()}
          attempt.current=null;lastDraw.current={clean:!done.mistakes&&!done.hints,mode:done.mode}
          clearTimeout(flashTimer.current);setResult(missed.current?null:'correct')
          live.current.onReviewEvent(done)
          live.current.onCharacterComplete({character:done.character,mode:done.mode,mistakes:done.mistakes,hints:done.hints,at:done.at})
          nextRound('draw',1300)
        },
      })
    }).catch(()=>{if(!canceled)setFailed(true)})
    // Warm the next likely card so it opens instantly.
    void loadCharacterData(pick(live.current.stats,[item.text,...recent.current],live.current.options.retireAfter).text).catch(()=>{})
    return ()=>{canceled=true;clearTimeout(advanceTimer.current);clearTimeout(flashTimer.current);resize.disconnect();w.cancelQuiz();target.replaceChildren();writer.current=null}
  },[item.id,options.outline,options.direction,options.fadeOver,round])

  const answer=(value:string)=>{
    if(choice.picked||choice.wrong.includes(value)||(phase!=='meaning'&&phase!=='pinyin'))return
    // A wrong pick stays on screen in red; the card waits until the right answer is tapped (#16).
    if(value!==item[phase]){missed.current=true;setChoice(c=>({...c,wrong:[...c.wrong,value]}));setResult('wrong');return}
    if((phase==='meaning'&&options.sound==='meaning')||english)play()
    setChoice(c=>({...c,picked:value}));setResult(choice.wrong.length?null:'correct')
    nextRound(phase,choice.wrong.length?900:600)
  }
  const hint=()=>{
    if(!attempt.current||!writer.current)return
    hints.current++;missed.current=true;attempt.current={...attempt.current,hints:hints.current,at:new Date().toISOString()}
    live.current.onReviewEvent(attempt.current)
    void writer.current.highlightStroke(strokes.done)
  }
  // The dictionary gives the answer away, so opening it before the card is done counts as help.
  const [dictionary,setDictionary]=useState(false)
  const openDictionary=()=>{if(phase!=='done'&&!missed.current){missed.current=true;hints.current++;if(attempt.current)attempt.current={...attempt.current,hints:hints.current}};setDictionary(true)}
  const skip=()=>{setScore(s=>({...s,streak:0}));goNext(0)}

  const drawing=phase==='draw'
  // A guessed item stays hidden until its own question has been answered, in the chosen order.
  const order=roundOrder(options)
  const hidden=(f:'meaning'|'pinyin')=>options[f]&&phase!=='done'&&(drawing||order.indexOf(f)>=order.indexOf(phase as 'meaning'|'pinyin'))
  const hideMeaning=hidden('meaning'),hidePinyin=hidden('pinyin')
  // The outer card has no frame (more room for the answers); the drawing box turns green or red instead.
  const tone=result==='correct'?'border-success bg-success-soft ring-2 ring-success':result==='wrong'?'border-danger bg-danger-soft ring-2 ring-danger':'border-line bg-paper'
  const question=phase==='meaning'?'What does it mean?':phase==='pinyin'?(english?'Which tone?':'How is it pronounced?'):''
  // Everything fits one screen under the top bar: the board shrinks with the window height.
  const text=answerText[appearance.answerSize]
  const answersRef=useRef<HTMLDivElement>(null)
  // The board keeps one size on every screen: while drawing, the space under it is as tall as the answers
  // that come next (measured once shown, estimated before), and holds the character's parts.
  const asks=!!(options.meaning||options.pinyin)
  const [reserve,setReserve]=useState(0)
  const estimate=(appearance.answerCount===3?1:Math.ceil(appearance.answerCount/2))*52
  useLayoutEffect(()=>{const h=answersRef.current?.parentElement?.offsetHeight;if(h&&Math.abs(h-reserve)>2)setReserve(h)})
  const shownParts=partsOf(item.text).slice(0,partsToShow(options.parts,fade.fraction))
  useFitAnswers(answersRef,[choice.list,choice.picked,choice.wrong.length,phase,appearance.answerSize,appearance.answerCount])
  if(allRetired)return <div data-testid="practice-screen" className="mx-auto flex w-full min-w-0 max-w-md flex-col items-center gap-3 py-10 text-center">
    <h1 className="text-xl font-bold">Every character is mastered</h1>
    <p className="text-sm text-muted">Each one has been right {options.retireAfter} time{options.retireAfter>1?'s':''} at its hardest level. Bring them back, or change this in Settings.</p>
    <Button onClick={()=>{unretire(retired.map(i=>i.text));setItem(pick(stats,[],0));setRound(r=>r+1)}}>Bring them all back</Button>
  </div>
  return <div ref={rootRef} data-testid="practice-screen" data-character={item.text} data-viewport={viewport} data-precision={options.precision} data-hint-fade={fade.level} className="mx-auto flex w-full min-w-0 max-w-md flex-col gap-2">
    <h1 className="sr-only">Practice</h1>
    <p className="sr-only" aria-live="polite">{score.cards} done, {score.clean} clean, streak {score.streak}</p>
    <div data-testid="practice-card" className="flex w-full min-w-0 flex-col items-center gap-1 text-center sm:gap-1.5">
      {/* Pinyin as text only; the sound button is in the row below (more room for the board and answers). */}
      <p className="display-font min-h-7 text-2xl leading-none text-ink">{hidePinyin?'\u00a0':item.pinyin}</p>
      <p className={`max-w-full break-words ${english?'min-h-5 text-lg font-semibold text-ink':'min-h-5 text-sm text-muted'}`}>{hideMeaning?' ':item.meaning}</p>
      <div ref={boardRef} style={{width:`min(${boardSize}px, 100%)`}} className={`relative aspect-square max-w-full shrink-0 overflow-hidden rounded-2xl border transition-colors duration-200 ${tone}`}>
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full text-line-strong" viewBox="0 0 100 100"><path d="M50 0V100 M0 50H100 M0 0L100 100 M100 0L0 100" stroke="currentColor" strokeWidth=".4" strokeDasharray="2 2"/></svg>
        <div key={`${item.id}:${options.outline}:${options.direction}:${options.fadeOver}:${round}`} ref={node} role="img" aria-label={`Draw the character for ${english?item.meaning:hidePinyin?'this sound':item.pinyin}`} className={`relative aspect-square w-full touch-none select-none ${drawing?'':'pointer-events-none'}`}/>
      </div>
      {question?<div className="w-full" role="group" aria-label={question}>
        <div ref={answersRef} data-testid="answer-choices" className={`grid gap-1.5 sm:gap-2 ${appearance.answerCount===3?'grid-cols-3':'grid-cols-2'}`}>
          {choice.list.map(value=>{
            const right=choice.picked===value,wrong=choice.wrong.includes(value)
            const look=right?'border-success bg-success-soft text-success':wrong?'border-danger bg-danger-soft text-danger':choice.picked?'border-line opacity-60':'border-line-strong bg-panel hover:bg-paper-deep'
            return <button key={value} type="button" disabled={!!choice.picked||wrong} aria-label={right?`${value}, right`:wrong?`${value}, wrong`:undefined} onClick={()=>answer(value)} className={`relative min-h-12 min-w-0 break-normal [hyphens:manual] rounded-xl border px-1 py-1.5 font-semibold leading-tight sm:rounded-2xl sm:px-2 sm:py-2 ${phase==='pinyin'?`display-font ${text.pinyin}`:text.meaning} ${look}`}>{value}{right||wrong?<span aria-hidden="true" className="absolute right-1 top-0.5 text-xs sm:right-2 sm:top-1 sm:text-sm">{right?'✓':'✗'}</span>:null}</button>
          })}
        </div>
      </div>
      :<div data-testid="draw-footer" className="flex w-full flex-col items-center gap-1.5" style={{minHeight:asks?reserve||estimate:undefined}}>
        <p className="text-xs tabular-nums text-muted">{phase==='done'||result==='correct'?(missed.current?<span className="display-font text-lg text-warning">{item.text} · keep practising</span>:<span className="display-font text-lg text-success">{item.text} ✓</span>):`${strokes.done}/${strokes.total} strokes${mistakes?` · ${mistakes} wrong`:''}${fade.steps?` · ${fade.fraction>=1?'hardest':`level ${'●'.repeat(fade.level)}${'○'.repeat(fade.steps-fade.level)}`}`:''}`}</p>
        {drawing&&shownParts.length>0&&<ul data-testid="character-parts" aria-label="Parts of this character" className="flex flex-wrap justify-center gap-1.5">{shownParts.map(p=><li key={p.part} className="inline-flex items-baseline gap-1 rounded-full border border-line px-2.5 py-0.5 text-sm"><span lang="zh-Hans" className="display-font text-lg leading-none">{p.part}</span>{p.meaning?<span className="text-muted">{p.meaning}</span>:null}</li>)}</ul>}
      </div>}
    </div>
    {dictionary&&<DictionaryPopup text={item.text} pinyin={item.pinyin} onClose={()=>setDictionary(false)}/>}
    {failed&&<p role="alert" className="text-center text-sm text-danger">Couldn't load this character. <button className="underline" onClick={()=>setRound(n=>n+1)}>Retry</button></p>}
    <div className="relative flex justify-center gap-2">
      <Button iconOnly aria-label="Play sound" title="Play sound" disabled={english&&phase!=='done'&&!choice.picked} onClick={()=>play()}><PracticeIcon name="speaker"/></Button>
      <Button iconOnly aria-label="Show next stroke" title="Show next stroke" disabled={!drawing} onClick={hint}><PracticeIcon name="hint"/></Button>
      <Button iconOnly aria-label="Start this card again" title="Start again" onClick={()=>setRound(n=>n+1)}><PracticeIcon name="restart"/></Button>
      <Button iconOnly aria-label="Skip to next character" title="Skip" onClick={skip}><PracticeIcon name="next"/></Button>
      <Button iconOnly aria-label="Dictionary" title="Dictionary" onClick={openDictionary}><PracticeIcon name="dictionary"/></Button>
      <Button iconOnly aria-label="Card options" title="Options" aria-expanded={showOptions} onClick={()=>setShowOptions(v=>!v)}><PracticeIcon name="filters"/></Button>
    {showOptions&&<fieldset className="absolute bottom-full right-0 z-20 mb-2 grid w-80 max-w-full gap-2 rounded-2xl border border-line-strong bg-panel p-3 text-left text-sm shadow-[var(--shadow-soft)]">
      <legend className="px-1 text-xs font-bold uppercase tracking-wide text-muted">Card options</legend>
      <Choice legend="Practice mode" value={saved.direction} options={MODES} onChange={direction=>setOptions({direction})}/>
      {english?<p className="text-xs text-muted">Write the character for the English word with no outline, then pick the tone.</p>:<>
      <label className="flex min-h-9 items-center justify-between gap-3"><span>Show outline while drawing</span><input type="checkbox" checked={saved.outline} onChange={()=>setOption('outline')}/></label>
      <Choice legend="Gets harder after" value={String(saved.fadeOver)} options={FADE_OPTIONS} onChange={v=>setOptions({fadeOver:Number(v) as FadeOver})}/>
      <label className="flex min-h-9 items-center justify-between gap-3"><span>Then pick the meaning ({appearance.answerCount} choices)</span><input type="checkbox" checked={saved.meaning} onChange={()=>setOption('meaning')}/></label>
      <label className="flex min-h-9 items-center justify-between gap-3"><span>Then pick the pinyin ({appearance.answerCount} choices)</span><input type="checkbox" checked={saved.pinyin} onChange={()=>setOption('pinyin')}/></label></>}
      <p className="text-xs text-muted">Order, when the word plays, and answer size are in Settings.</p>
    </fieldset>}
    </div>
  </div>
}
