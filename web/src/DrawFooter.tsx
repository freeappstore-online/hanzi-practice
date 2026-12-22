import type { Part } from './parts'
import type { PartsSize } from './practice-options'

/** Part glyph and meaning sizes, in the same font as the buttons. */
const PART_TEXT:Record<PartsSize,{part:string;meaning:string}>={s:{part:'text-base',meaning:'text-xs'},m:{part:'text-lg',meaning:'text-sm'},l:{part:'text-2xl',meaning:'text-base'},xl:{part:'text-3xl',meaning:'text-lg'}}

/**
 * Under the board while drawing: only the character's main parts, if Settings shows any.
 * No stroke count, level or "done" message, so the board keeps the room.
 */
export function DrawFooter({parts,partsSize='m',partsMeaning=true}:{parts:Part[];partsSize?:PartsSize;partsMeaning?:boolean}) {
  if(!parts.length)return null
  const size=PART_TEXT[partsSize]
  return <ul data-testid="character-parts" aria-label="Parts of this character" className="flex w-full flex-wrap justify-center gap-1.5">
    {parts.map(p=><li key={p.part} data-size={partsSize} className={`inline-flex items-baseline gap-1 rounded-full border border-line px-2.5 py-0.5 font-bold ${size.meaning}`}><span lang="zh-Hans" className={`${size.part} leading-none`}>{p.part}</span>{partsMeaning&&p.meaning?<span className="font-normal text-muted">{p.meaning}</span>:null}</li>)}
  </ul>
}
