import { useEffect, useMemo, useRef, useState } from 'react'
import { AddToPractice } from './AddToPractice'
import { lookupCatalog, type StudyStats } from './catalog'

/**
 * The full dictionary entry for a character or word, from CC-CEDICT (CC BY-SA 4.0), bundled in
 * dictionary.json so it works offline (built by scripts/build-dictionary.mjs).
 * s: readings, each with its pinyin (p), traditional form if different (t) and senses (d).
 * w: for a character, common words that use it: [word, pinyin, meaning].
 */
type Sense={p:string;t?:string;d:string[]}
type Entry={s:Sense[];w?:[string,string,string][]}
let cache:Promise<Record<string,Entry>>|null=null
export const loadDictionary=()=>cache??=fetch(`${import.meta.env.BASE_URL}dictionary.json`).then(r=>{if(!r.ok)throw new Error(String(r.status));return r.json()}).catch(e=>{cache=null;throw e})

const plain=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()

export function DictionaryPopup({text:cardText,pinyin:cardPinyin,stats,onClose}:{text:string;pinyin:string;stats:StudyStats;onClose:()=>void}) {
  const [dict,setDict]=useState<Record<string,Entry>|null>(null),[failed,setFailed]=useState(false)
  // Opens on the card's word; the search box looks up any other character or word.
  const [shown,setShown]=useState({text:cardText,pinyin:cardPinyin}),[query,setQuery]=useState('')
  const {text,pinyin}=shown
  const results=useMemo(()=>lookupCatalog(query,stats).slice(0,30),[query,stats])
  const close=useRef<HTMLButtonElement>(null)
  useEffect(()=>{let live=true;loadDictionary().then(d=>{if(live)setDict(d)},()=>{if(live)setFailed(true)});return ()=>{live=false}},[])
  useEffect(()=>{close.current?.focus();const key=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose()};addEventListener('keydown',key);return ()=>removeEventListener('keydown',key)},[onClose])
  const entry=dict?.[text]
  // The reading this card teaches comes first.
  const senses=[...(entry?.s??[])].sort((a,b)=>Number(b.p===pinyin)-Number(a.p===pinyin)||Number(plain(b.p)===plain(pinyin))-Number(plain(a.p)===plain(pinyin)))
  const chars=[...text]
  return <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-2 sm:items-center" onClick={onClose}>
    <div role="dialog" aria-modal="true" aria-label={`Dictionary: ${text}`} data-testid="dictionary" className="flex max-h-[85%] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-line-strong bg-panel text-left shadow-[var(--shadow-soft)]" onClick={e=>e.stopPropagation()}>
      <div className="flex items-center gap-3 border-b border-line px-4 py-3">
        <span lang="zh-Hans" className="display-font text-4xl leading-none">{text}</span>
        <span className="display-font flex-1 text-lg text-muted">{pinyin}</span>
        <button ref={close} type="button" className="flex h-10 w-10 items-center justify-center rounded-full text-xl text-muted hover:bg-paper-deep" aria-label="Close dictionary" onClick={onClose}>✕</button>
      </div>
      <div className="flex flex-col gap-2 border-b border-line px-4 py-2">
        <input type="search" value={query} onChange={e=>setQuery(e.target.value)} aria-label="Look up a character or word" placeholder="Look up: 水, shui, or water"
          className="min-h-10 w-full rounded-full border border-line-strong bg-paper px-4 text-base text-ink placeholder:text-muted"/>
        {!query.trim()&&<AddToPractice text={text} className="self-start"/>}
      </div>
      <div className="overflow-y-auto px-4 py-3 text-sm">
        {query.trim()?<ul aria-label="Search results" className="grid gap-1">
          {results.map(r=><li key={r.id}><button type="button" className="flex w-full items-baseline gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-paper-deep" onClick={()=>{setShown({text:r.text,pinyin:r.pinyin});setQuery('')}}>
            <span lang="zh-Hans" className="display-font text-xl">{r.text}</span><span className="display-font text-muted">{r.pinyin}</span><span className="min-w-0 flex-1 truncate">{r.meaning}</span>
          </button></li>)}
          {!results.length&&<li className="text-muted">No matches. Try a character, pinyin without tone marks, or an English word.</li>}
        </ul>:failed?<p className="text-danger">Couldn't open the dictionary. Check your connection and try again.</p>:!dict?<p className="text-muted">Loading…</p>:<>
          {senses.map((s,i)=><section key={i} className="mb-3">
            <h3 className="display-font font-bold">{s.p}{s.t?<span lang="zh-Hant" className="ml-2 font-normal text-muted">Traditional {s.t}</span>:null}</h3>
            <ol className="ml-5 list-decimal">{s.d.map((d,j)=><li key={j}>{d}</li>)}</ol>
          </section>)}
          {/* A phrase with no entry of its own, and every word: what each character means. */}
          {chars.length>1&&<section className="mb-3">
            <h3 className="font-bold">Each character</h3>
            <ul>{chars.map((c,i)=>{const e=dict[c]?.s?.[0];return <li key={i}><span lang="zh-Hans" className="display-font text-lg">{c}</span> {e?<><span className="display-font">{e.p}</span>: {e.d.slice(0,3).join('; ')}</>:'—'}</li>})}</ul>
          </section>}
          {!!entry?.w?.length&&<section className="mb-3">
            <h3 className="font-bold">Words with {text}</h3>
            <ul>{entry.w.map(([w,p,m])=><li key={w}><span lang="zh-Hans" className="display-font text-lg">{w}</span> <span className="display-font">{p}</span>: {m}</li>)}</ul>
          </section>}
          {!senses.length&&chars.length<2&&<p className="text-muted">No dictionary entry for this one.</p>}
          <p className="mt-2 text-xs text-muted">From CC-CEDICT, CC BY-SA 4.0.</p>
        </>}
      </div>
    </div>
  </div>
}
