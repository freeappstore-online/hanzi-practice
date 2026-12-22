import { useSyncExternalStore } from 'react'

/**
 * Characters added from the dictionary or Lookup. Practice shows them before the regular order
 * until each one is known, so words met in real life are learned first.
 */
const KEY='hanzi-practice:added:v1',EVENT='hanzi-practice:added'
let snapshot:string[]|null=null
export function readAdded():string[] {
  if(snapshot)return snapshot
  try{const v=JSON.parse(localStorage.getItem(KEY)??'[]');snapshot=Array.isArray(v)?v.filter((x):x is string=>typeof x==='string'):[]}catch{snapshot=[]}
  return snapshot
}
const save=(list:string[])=>{snapshot=list;try{localStorage.setItem(KEY,JSON.stringify(list))}catch{/* Kept for this visit. */};dispatchEvent(new Event(EVENT))}
/** Adds in the order given, after the ones already waiting; a character already added keeps its place. */
export const addToPractice=(texts:string[])=>{const cur=readAdded();save([...cur,...texts.filter((t,i)=>!cur.includes(t)&&texts.indexOf(t)===i)])}
export const removeFromPractice=(texts:string[])=>save(readAdded().filter(t=>!texts.includes(t)))
const subscribe=(fn:()=>void)=>{
  const storage=(e:StorageEvent)=>{if(e.key===KEY){snapshot=null;fn()}}
  addEventListener(EVENT,fn);addEventListener('storage',storage)
  return ()=>{removeEventListener(EVENT,fn);removeEventListener('storage',storage)}
}
export const useAdded=()=>useSyncExternalStore(subscribe,readAdded,()=>[] as string[])
