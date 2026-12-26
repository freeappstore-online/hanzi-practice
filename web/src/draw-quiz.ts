import { useEffect, useRef, type RefObject } from 'react'
import HanziWriter from 'hanzi-writer'
import { loadCharacterData } from './characterData'
import { PRECISION, type Precision } from './practice-options'
import { applyFog, clearHintFog, faded, type HintFade } from './hint-fade'

export type QuizEvents={
  onStrokes:(total:number)=>void
  onCorrectStroke:(done:number)=>void
  onMistake:(totalMistakes:number)=>void
  onComplete:(totalMistakes:number)=>void
  onFailed:()=>void
}

/**
 * One Hanzi Writer drawing quiz in `node`, for one character at one difficulty.
 * It starts again whenever `restartKey` changes and cleans up after itself; the events
 * are read through a ref, so they always see the card's latest state.
 */
export function useDrawQuiz(node:RefObject<HTMLDivElement|null>,{text,outline,precision,fade,restartKey,warm}:{
  text:string;outline:boolean;precision:Precision;fade:HintFade;restartKey:string;warm?:string
},events:QuizEvents) {
  const writer=useRef<HanziWriter|null>(null)
  const live=useRef({events,fade,precision})
  live.current={events,fade,precision}
  useEffect(()=>{
    const target=node.current
    if(!target)return
    let canceled=false
    const {fade}=live.current
    const css=getComputedStyle(document.documentElement)
    const size=target.clientWidth||280
    const success=css.getPropertyValue('--success').trim()
    const w=new HanziWriter(target,{width:size,height:size,padding:20,showCharacter:false,showOutline:outline,
      strokeColor:css.getPropertyValue('--ink').trim(),drawingColor:css.getPropertyValue('--accent').trim(),
      highlightColor:faded(success,fade.hint),highlightCompleteColor:success,strokeHighlightSpeed:fade.speed,
      outlineColor:faded(css.getPropertyValue(document.documentElement.dataset.theme==='dark'?'--muted':'--accent-soft'),fade.outline),
      charDataLoader:loadCharacterData,strokeAnimationSpeed:1,delayBetweenStrokes:250})
    writer.current=w
    const seed=Math.floor(Math.random()*1000)
    // The drawing scales with its box (index.css), so when the box shrinks after drawing it never sticks out
    // or shows big for a moment before the size below catches up, as Safari's engine showed.
    const fit=(s:number)=>target.querySelector('svg')?.setAttribute('viewBox',`0 0 ${s} ${s}`)
    fit(size)
    const resize=new ResizeObserver(()=>{const s=target.clientWidth;if(s){w.updateDimensions({width:s,height:s,padding:20});fit(s);applyFog(target,fade,seed)}})
    resize.observe(target)
    void w.setCharacter(text).then(()=>w.getCharacterData()).then(data=>{
      if(canceled)return
      applyFog(target,fade,seed)
      live.current.events.onStrokes(data.strokes.length)
      const check=PRECISION[live.current.precision]
      void w.quiz({leniency:check.leniency,showHintAfterMisses:fade.autoHint?check.hintAfter+fade.extraMisses:false,highlightOnComplete:true,
        onMistake:d=>{if(!canceled)live.current.events.onMistake(d.totalMistakes)},
        onCorrectStroke:d=>{if(canceled)return;if(!d.strokesRemaining)clearHintFog(target);live.current.events.onCorrectStroke(d.strokeNum+1)},
        onComplete:d=>{if(!canceled)live.current.events.onComplete(d.totalMistakes)},
      })
    }).catch(()=>{if(!canceled)live.current.events.onFailed()})
    // Warm the next likely card so it opens instantly.
    if(warm)void loadCharacterData(warm).catch(()=>{})
    return ()=>{canceled=true;resize.disconnect();w.cancelQuiz();target.replaceChildren();writer.current=null}
  },[restartKey])
  return {highlightStroke:(index:number)=>void writer.current?.highlightStroke(index),ready:()=>!!writer.current}
}
