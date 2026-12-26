import { audioPath, exampleAudioPath } from './audio'
import { type AudioSettings, type AudioSource } from './audio-settings'
import type { WordExample } from './examples'
import modelCharacters from './model-characters.json'
export const MODEL_CHARACTERS=new Set(modelCharacters)
export type SpeechItem = {kind:'character'; text:string} | {kind:'word'; text:string; example:WordExample}
export function playbackSources(item: SpeechItem, settings: AudioSettings) {
  return settings.order.filter(source=>!settings.disabled.includes(source)).flatMap<{source:AudioSource;path:string|null}>(source=> {
    if(source==='browser') return [{source,path:null}]
    const path = source==='recordings' ? (item.kind==='character' ? audioPath(item.text) : exampleAudioPath(item.example))
      : item.kind==='character' && MODEL_CHARACTERS.has(item.text) ? `/audio/kokoro/${item.text.codePointAt(0)!.toString(16)}.mp3` : undefined
    return path ? [{source,path}] : []
  })
}
export function mandarinVoices() {
  if (!('speechSynthesis' in globalThis)) return []
  try {
    return speechSynthesis.getVoices().filter(v=> /^(cmn|zh)(-|_|$)/i.test(v.lang) && !/(?:-|_)(HK|MO|yue|wuu|nan|hak|gan)(?:-|_|$)/i.test(v.lang))
      .sort((a,b)=>Number(b.localService)-Number(a.localService) || Number(/^zh[-_]CN$/i.test(b.lang))-Number(/^zh[-_]CN$/i.test(a.lang)))
  } catch {return []}
}
let active: {owner:object;cancel:()=>void} | null = null
let lastCancel=0
/** iPhones and iPads, including iPads that report a Mac, where a home-screen app may list no voices. */
export function appleMobile() {
  try {return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1)}
  catch {return false}
}
function cancelSpeech(){
  try {if(speechSynthesis.speaking || speechSynthesis.pending){speechSynthesis.cancel();lastCancel=Date.now()}} catch {/* nothing to cancel */}
}
export function stopPlayback(owner?:object) {
  if(active && (!owner || active.owner===owner)) { const previous=active; active=null;previous.cancel() }
}
/** One app-wide playback session. Cancellation prevents delayed fallback from speaking. */
export function playPronunciation(player: HTMLAudioElement, owner: object, item: SpeechItem, settings: AudioSettings,
  callbacks: {started:(source:AudioSource)=>void; ended:()=>void; failed:(message:string)=>void}) {
  stopPlayback()
  let stopped=false
  let clearCurrent=()=>{}
  const session={owner,cancel:()=>{stopped=true;clearCurrent();player.pause();callbacks.ended()}}
  active=session
  const finish=()=>{if(stopped)return;stopped=true;clearCurrent();if(active===session)active=null;callbacks.ended()}
  const sources=playbackSources(item,settings)
  const next=(index:number)=>{
    if(stopped)return
    clearCurrent(); player.pause()
    const candidate=sources[index]
    if(!candidate) {finish();callbacks.failed('Audio unavailable. Check your Mandarin browser voice or try again.');return}
    let settled=false
    const fail=()=>{if(settled || stopped)return;settled=true;clearCurrent();next(index+1)}
    if(candidate.path) {
      const began=()=>{if(stopped)return;clearTimeout(timer);timer=setTimeout(fail,15000);callbacks.started(candidate.source)}
      const ended=()=>finish()
      let timer=setTimeout(fail,5000)
      clearCurrent=()=>{clearTimeout(timer);player.removeEventListener('playing',began);player.removeEventListener('ended',ended);player.removeEventListener('error',fail);player.removeEventListener('stalled',fail)}
      player.addEventListener('playing',began);player.addEventListener('ended',ended);player.addEventListener('error',fail);player.addEventListener('stalled',fail)
      player.setAttribute('src',candidate.path);player.load();player.currentTime=0
      void player.play().catch(fail)
    } else {
      if(!('speechSynthesis' in globalThis) || !('SpeechSynthesisUtterance' in globalThis)) {fail();return}
      let utterance:SpeechSynthesisUtterance | null=null
      let timer:ReturnType<typeof setTimeout>
      let voiceTimer:ReturnType<typeof setTimeout>
      let delayTimer:ReturnType<typeof setTimeout>
      const say=(voice:SpeechSynthesisVoice|null)=>{
        if(stopped || settled || utterance)return
        clearTimeout(voiceTimer);speechSynthesis.removeEventListener('voiceschanged',onVoices)
        utterance=new SpeechSynthesisUtterance(item.text)
        // Home-screen apps on iPhone often list no voices at all, though the phone has a Mandarin one.
        // With no voice named, the phone picks its own voice for the language. Other devices that list
        // no voices usually have none, and asking them to speak can hang, so they skip to the next source.
        if(voice){utterance.voice=voice;utterance.lang=voice.lang} else utterance.lang='zh-CN'
        utterance.onstart=()=>{clearTimeout(timer);timer=setTimeout(fail,15000);if(!stopped)callbacks.started('browser')}
        utterance.onend=()=>finish();utterance.onerror=()=>fail()
        timer=setTimeout(fail,5000)
        const go=()=>{if(stopped || settled)return;try {speechSynthesis.speak(utterance!)} catch {fail()}}
        // iPhones drop an utterance that is started right after the previous one was cancelled.
        const wait=lastCancel+250-Date.now()
        if(wait>0) delayTimer=setTimeout(go,wait); else go()
      }
      const onVoices=()=>{const voice=mandarinVoices()[0];if(voice)say(voice)}
      clearCurrent=()=>{
        clearTimeout(timer);clearTimeout(voiceTimer);clearTimeout(delayTimer);speechSynthesis.removeEventListener('voiceschanged',onVoices)
        if(utterance){utterance.onstart=null;utterance.onend=null;utterance.onerror=null;cancelSpeech()}
      }
      let listed:SpeechSynthesisVoice[]=[]
      try {listed=speechSynthesis.getVoices()} catch {/* treated as an empty list */}
      const voice=mandarinVoices()[0]
      if(voice) say(voice)
      else if(!listed.length && appleMobile()) say(null)
      else {
        // Voices are listed but none is Mandarin yet: wait briefly for the list to finish loading.
        voiceTimer=setTimeout(fail,1000)
        speechSynthesis.addEventListener('voiceschanged',onVoices)
      }
    }
  }
  next(0)
}

const SILENT='data:audio/wav;base64,UklGRnQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YVAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA=='
/**
 * iPhones start sound only from a tap. When a card ends on its drawing, the next card appears from a timer,
 * so its sound was blocked. An audio element that has played once from a tap may play later from a timer too,
 * so the card's one element plays a silent clip on the first tap, and the phone's voice is woken the same way.
 */
export function unlockOnFirstTap(player:HTMLAudioElement) {
  const events=['touchend','pointerup','click','keydown'] as const
  const off=()=>events.forEach(e=>document.removeEventListener(e,go,true))
  function go() {
    off()
    if(player.paused){
      player.setAttribute('src',SILENT)
      void player.play().then(()=>{if(player.getAttribute('src')===SILENT){player.pause();player.removeAttribute('src')}}).catch(()=>{})
    }
    try {if('speechSynthesis' in globalThis&&'SpeechSynthesisUtterance' in globalThis){const u=new SpeechSynthesisUtterance(' ');u.volume=0;speechSynthesis.speak(u)}} catch {/* The voice is optional. */}
  }
  events.forEach(e=>document.addEventListener(e,go,true))
  return off
}
