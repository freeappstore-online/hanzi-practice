import type { RefObject } from 'react'

export type ChoiceState={list:string[];wrong:string[];picked:string|null}
export const NO_CHOICE:ChoiceState={list:[],wrong:[],picked:null}

/** The meaning or pinyin answers: a wrong pick stays red, the right one turns green (#16). */
export function AnswerGrid({gridRef,label,choice,count,pinyin,textClass,onAnswer}:{
  gridRef:RefObject<HTMLDivElement|null>;label:string;choice:ChoiceState;count:number;pinyin:boolean;textClass:string;onAnswer:(value:string)=>void
}) {
  return <div className="w-full" role="group" aria-label={label}>
    <div ref={gridRef} data-testid="answer-choices" className={`grid gap-1.5 sm:gap-2 ${count===3?'grid-cols-3':'grid-cols-2'}`}>
      {choice.list.map(value=>{
        const right=choice.picked===value,wrong=choice.wrong.includes(value)
        const look=right?'border-success bg-success-soft text-success':wrong?'border-danger bg-danger-soft text-danger':choice.picked?'border-line opacity-60':'border-line-strong bg-panel hover:bg-paper-deep'
        return <button key={value} type="button" disabled={!!choice.picked||wrong} aria-label={right?`${value}, right`:wrong?`${value}, wrong`:undefined} onClick={()=>onAnswer(value)}
          className={`relative min-h-12 min-w-0 break-normal [hyphens:manual] rounded-xl border px-1 py-1.5 font-semibold leading-tight sm:rounded-2xl sm:px-2 sm:py-2 ${pinyin?'display-font ':''}${textClass} ${look}`}>
          {value}{right||wrong?<span aria-hidden="true" className="absolute right-1 top-0.5 text-xs sm:right-2 sm:top-1 sm:text-sm">{right?'✓':'✗'}</span>:null}
        </button>
      })}
    </div>
  </div>
}
