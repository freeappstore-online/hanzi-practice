import type { HintFade } from './hint-fade'
import type { Part } from './parts'

/**
 * Under the board while drawing: stroke count, difficulty level and the character's parts.
 * It is as tall as the answers that come next, so the board keeps one size on every screen.
 */
export function DrawFooter({minHeight,text,finished,missed,strokes,mistakes,fade,parts}:{
  minHeight?:number;text:string;finished:boolean;missed:boolean;strokes:{done:number;total:number};mistakes:number;fade:HintFade;parts:Part[]
}) {
  const level=fade.steps?` · ${fade.fraction>=1?'hardest':`level ${'●'.repeat(fade.level)}${'○'.repeat(fade.steps-fade.level)}`}`:''
  return <div data-testid="draw-footer" className="flex w-full flex-col items-center gap-1.5" style={{minHeight}}>
    <p className="text-xs tabular-nums text-muted">{finished
      ?(missed?<span className="display-font text-lg text-warning">{text} · keep practising</span>:<span className="display-font text-lg text-success">{text} ✓</span>)
      :`${strokes.done}/${strokes.total} strokes${mistakes?` · ${mistakes} wrong`:''}${level}`}</p>
    {parts.length>0&&<ul data-testid="character-parts" aria-label="Parts of this character" className="flex flex-wrap justify-center gap-1.5">
      {parts.map(p=><li key={p.part} className="inline-flex items-baseline gap-1 rounded-full border border-line px-2.5 py-0.5 text-sm"><span lang="zh-Hans" className="display-font text-lg leading-none">{p.part}</span>{p.meaning?<span className="text-muted">{p.meaning}</span>:null}</li>)}
    </ul>}
  </div>
}
