import { useState } from 'react'
import { Button } from './Button'
import { PracticeIcon } from './PracticeIcon'
import { Choice } from './Choice'
import { FADE_OPTIONS, MODES, type PracticeOptions } from './practice-options'
import type { FadeOver } from './hint-fade'

/** The one row of buttons under the card, and the card options that open above it. */
export function CardToolbar({saved,setOptions,answerCount,english,canPlay,canHint,onPlay,onHint,onRestart,onSkip,onDictionary}:{
  saved:PracticeOptions;setOptions:(change:Partial<PracticeOptions>)=>void;answerCount:number;english:boolean
  canPlay:boolean;canHint:boolean;onPlay:()=>void;onHint:()=>void;onRestart:()=>void;onSkip:()=>void;onDictionary:()=>void
}) {
  const [open,setOpen]=useState(false)
  const toggle=(key:'outline'|'meaning'|'pinyin')=>setOptions({[key]:!saved[key]})
  return <div className="relative flex justify-center gap-2">
    <Button iconOnly aria-label="Play sound" title="Play sound" disabled={!canPlay} onClick={onPlay}><PracticeIcon name="speaker"/></Button>
    <Button iconOnly aria-label="Show next stroke" title="Show next stroke" disabled={!canHint} onClick={onHint}><PracticeIcon name="hint"/></Button>
    <Button iconOnly aria-label="Start this card again" title="Start again" onClick={onRestart}><PracticeIcon name="restart"/></Button>
    <Button iconOnly aria-label="Skip to next character" title="Skip" onClick={onSkip}><PracticeIcon name="next"/></Button>
    <Button iconOnly aria-label="Dictionary" title="Dictionary" onClick={onDictionary}><PracticeIcon name="dictionary"/></Button>
    <Button iconOnly aria-label="Card options" title="Options" aria-expanded={open} onClick={()=>setOpen(v=>!v)}><PracticeIcon name="filters"/></Button>
    {open&&<fieldset className="absolute bottom-full right-0 z-20 mb-2 grid w-80 max-w-full gap-2 rounded-2xl border border-line-strong bg-panel p-3 text-left text-sm shadow-[var(--shadow-soft)]">
      <legend className="px-1 text-xs font-bold uppercase tracking-wide text-muted">Card options</legend>
      <Choice legend="Practice mode" value={saved.direction} options={MODES} onChange={direction=>setOptions({direction})}/>
      {english?<p className="text-xs text-muted">Write the character for the English word with no outline, then pick the tone.</p>:<>
        <label className="flex min-h-9 items-center justify-between gap-3"><span>Show outline while drawing</span><input type="checkbox" checked={saved.outline} onChange={()=>toggle('outline')}/></label>
        <Choice legend="Gets harder after" value={String(saved.fadeOver)} options={FADE_OPTIONS} onChange={v=>setOptions({fadeOver:Number(v) as FadeOver})}/>
        <label className="flex min-h-9 items-center justify-between gap-3"><span>Then pick the meaning ({answerCount} choices)</span><input type="checkbox" checked={saved.meaning} onChange={()=>toggle('meaning')}/></label>
        <label className="flex min-h-9 items-center justify-between gap-3"><span>Then pick the pinyin ({answerCount} choices)</span><input type="checkbox" checked={saved.pinyin} onChange={()=>toggle('pinyin')}/></label>
      </>}
      <p className="text-xs text-muted">Order, when the word plays, and answer size are in Settings.</p>
    </fieldset>}
  </div>
}
