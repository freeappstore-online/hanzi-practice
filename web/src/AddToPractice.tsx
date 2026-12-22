import { CATALOG } from './catalog'
import { addToPractice, removeFromPractice, useAdded } from './added'

/** Characters Practice can teach (it has their stroke data). */
const PRACTICE=new Set(CATALOG.filter(i=>i.kind==='character').map(i=>i.text))
export const practiceChars=(text:string)=>[...new Set([...text])].filter(c=>PRACTICE.has(c))

/** Puts a looked-up character (or a word's characters) first in Practice; tap again to take it out. */
export function AddToPractice({text,className=''}:{text:string;className?:string}) {
  const added=useAdded(),chars=practiceChars(text)
  if(!chars.length)return null
  const on=chars.every(c=>added.includes(c)),word=[...text].length>1
  const label=on?(word?'Characters added to practice':'Added to practice'):word?'Add its characters to practice':'Add to practice'
  return <button type="button" aria-pressed={on} onClick={()=>on?removeFromPractice(chars):addToPractice(chars)}
    className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border px-4 text-sm font-bold ${on?'border-success bg-success-soft text-success':'border-accent bg-accent text-paper hover:bg-accent-hover'} ${className}`}>
    {on?'✓ ':'+ '}{label}
  </button>
}
