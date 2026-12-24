import { useEffect, useState } from 'react'

/** Practice card appearance, kept on this device: answer text size and how many answers to show. */
export type AnswerSize='s'|'m'|'l'|'xl'
export type AnswerCount=2|3|4
export type Guides='off'|'faint'|'clear'|'strong'
export type Appearance={answerSize:AnswerSize;answerCount:AnswerCount;guides:Guides}
export const ANSWER_SIZES:{value:AnswerSize;label:string}[]=[{value:'s',label:'Small'},{value:'m',label:'Medium'},{value:'l',label:'Large'},{value:'xl',label:'Extra large'}]
export const ANSWER_COUNTS:AnswerCount[]=[2,3,4]
export const GUIDES:{value:Guides;label:string}[]=[{value:'off',label:'Off'},{value:'faint',label:'Faint'},{value:'clear',label:'Clear'},{value:'strong',label:'Strong'}]
const KEY='hanzi-practice:appearance',EVENT='hanzi-practice:appearance'
const DEFAULTS:Appearance={answerSize:'m',answerCount:4,guides:'clear'}

export function readAppearance():Appearance {
  try{
    const saved=JSON.parse(localStorage.getItem(KEY)??'{}')
    return {
      answerSize:ANSWER_SIZES.some(s=>s.value===saved.answerSize)?saved.answerSize:DEFAULTS.answerSize,
      answerCount:ANSWER_COUNTS.includes(saved.answerCount)?saved.answerCount:DEFAULTS.answerCount,
      guides:GUIDES.some(g=>g.value===saved.guides)?saved.guides:DEFAULTS.guides,
    }
  }catch{return DEFAULTS}
}

export function saveAppearance(next:Appearance) {
  try{localStorage.setItem(KEY,JSON.stringify(next))}catch{/* Kept for this tab only. */}
  dispatchEvent(new CustomEvent(EVENT,{detail:next}))
}

export function useAppearance():[Appearance,(change:Partial<Appearance>)=>void] {
  const [value,setValue]=useState(readAppearance)
  useEffect(()=>{
    const sync=(e:Event)=>setValue(e instanceof CustomEvent?e.detail:readAppearance())
    const storage=(e:StorageEvent)=>{if(e.key===KEY)setValue(readAppearance())}
    addEventListener(EVENT,sync);addEventListener('storage',storage)
    return ()=>{removeEventListener(EVENT,sync);removeEventListener('storage',storage)}
  },[])
  return [value,change=>saveAppearance({...readAppearance(),...change})]
}

/** Text classes for answer buttons. Pinyin uses the display font, which reads smaller, so it steps up one size. */
export const answerText:Record<AnswerSize,{meaning:string;pinyin:string}>={
  s:{meaning:'text-sm',pinyin:'text-lg'},
  m:{meaning:'text-base',pinyin:'text-xl'},
  l:{meaning:'text-xl',pinyin:'text-2xl'},
  xl:{meaning:'text-2xl',pinyin:'text-3xl'},
}
