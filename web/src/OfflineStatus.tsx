import { useEffect, useState } from 'react'
import { CHARACTERS } from './characters'
import { WORDS } from './words'

// #7: Settings says when everything needed to practise offline is saved on this device,
// or how much is still downloading, so people know when it is safe to go offline.
type Offline =
  | {state:'checking'}
  | {state:'unsupported'}
  | {state:'downloading';saved:number;total:number|null}
  | {state:'ready';bytes:number|null}
  | {state:'stopped'}

const TOTAL_KEY='hanzi-practice:offline-total:v1'

/** The number of files the service worker saves, read from its precache list. */
async function precacheTotal():Promise<number|null> {
  try {
    const text=await (await fetch('/sw.js',{cache:'no-store'})).text()
    const total=text.match(/\{url:"[^"]+",revision:/g)?.length ?? 0
    if(total>0){localStorage.setItem(TOTAL_KEY,String(total));return total}
  }catch{/* Offline or blocked: fall back to the last known total. */}
  const saved=Number(localStorage.getItem(TOTAL_KEY))
  return saved>0?saved:null
}

async function savedFiles():Promise<number> {
  if(!('caches' in globalThis))return 0
  let count=0
  for(const name of await caches.keys())if(name.startsWith('workbox-precache'))count+=(await (await caches.open(name)).keys()).length
  return count
}

async function check(total:number|null):Promise<Offline> {
  if(!('serviceWorker' in navigator)||!('caches' in globalThis))return {state:'unsupported'}
  const registration=await navigator.serviceWorker.getRegistration()
  // A service worker only becomes active once every file on its list is saved.
  if(registration?.active){
    let bytes:number|null=null
    try{bytes=(await navigator.storage?.estimate?.())?.usage ?? null}catch{/* Size is optional. */}
    return {state:'ready',bytes}
  }
  // The download failed part way (for example the connection dropped): nothing is installing any more.
  if(registration&&!registration.installing&&!registration.waiting)return {state:'stopped'}
  return {state:'downloading',saved:total?Math.min(await savedFiles(),total):await savedFiles(),total}
}

export function useOfflineStatus():Offline {
  const [status,setStatus]=useState<Offline>({state:'checking'})
  useEffect(()=>{
    let stopped=false,total:number|null=null,timer=0
    const tick=async()=>{
      const next=await check(total)
      if(stopped)return
      setStatus(next)
      if(next.state!=='ready'&&next.state!=='unsupported')timer=window.setTimeout(tick,1000)
    }
    void precacheTotal().then(t=>{total=t;return tick()})
    return ()=>{stopped=true;clearTimeout(timer)}
  },[])
  return status
}

const mb=(bytes:number)=>`${Math.max(1,Math.round(bytes/1_000_000))} MB`

export function OfflineStatus() {
  const status=useOfflineStatus()
  return <section aria-labelledby="offline-heading" data-testid="offline-status" data-state={status.state} className="grid min-w-0 grid-cols-1 gap-2 rounded border border-line-strong bg-panel p-3 sm:p-4">
    <h2 id="offline-heading" className="font-bold">Offline use</h2>
    {status.state==='checking'&&<p role="status" className="text-sm text-muted">Checking what is saved on this device…</p>}
    {status.state==='unsupported'&&<p role="status" className="text-sm text-muted">This browser can't save the app for offline use. Open it in Safari or Chrome and add it to your home screen.</p>}
    {status.state==='downloading'&&<>
      <p role="status" className="text-sm">Saving for offline use{status.total?`: ${status.saved} of ${status.total} files.`:'…'} Keep the app open and online until this says ready.</p>
      {status.total&&<progress className="h-2 w-full accent-accent" max={status.total} value={status.saved} aria-label="Offline download"/>}
    </>}
    {status.state==='stopped'&&<p role="status" className="text-sm">The offline download stopped before it finished. Close the app and open it again while online to carry on.</p>}
    {status.state==='ready'&&<p role="status" className="text-sm"><span className="font-bold text-success">Ready to use offline.</span> All {CHARACTERS.length} characters, {WORDS.length} words, their recordings and the fonts are saved on this device{status.bytes?` (about ${mb(status.bytes)})`:''}. Practice, Lookup, Progress and Settings all work with no internet.</p>}
  </section>
}
