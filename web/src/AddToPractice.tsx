import { CATALOG } from './catalog'
import { addToPractice, removeFromPractice, useAdded } from './added'

/** Characters Practice can teach (it has their stroke data), and the two-character words it can practise whole. */
const PRACTICE=new Set(CATALOG.filter(i=>i.kind==='character').map(i=>i.text))
const WORDS=new Set(CATALOG.filter(i=>i.kind==='word').map(i=>i.text))
export const practiceChars=(text:string)=>[...new Set([...text])].filter(c=>PRACTICE.has(c))
/** What "Add to practice" puts in the queue: the word itself when Practice has it, otherwise its characters. */
export const practiceTexts=(text:string)=>WORDS.has(text)?[text]:practiceChars(text)

/** Puts a looked-up character or word first in Practice; tap again to take it out. */
export function AddToPractice({text,className=''}:{text:string;className?:string}) {
  const added=useAdded(),texts=practiceTexts(text)
  if(!texts.length)return null
  const on=texts.every(c=>added.includes(c)),whole=WORDS.has(text),split=!whole&&[...text].length>1
  const label=on?(split?'Characters added to practice':'Added to practice'):split?'Add its characters to practice':'Add to practice'
  return <button type="button" aria-pressed={on} onClick={()=>on?removeFromPractice(texts):addToPractice(texts)}
    className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border px-4 text-sm font-bold ${on?'border-success bg-success-soft text-success':'border-accent bg-accent text-paper hover:bg-accent-hover'} ${className}`}>
    {on?'✓ ':'+ '}{label}
  </button>
}
