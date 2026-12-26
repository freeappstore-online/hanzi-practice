import { useEffect, useRef, useState } from 'react'
import { Choice } from './Choice'
import { KNOWN } from './skills'
import { CLUE_CHOICES, FADE_OPTIONS, MASTERY_OPTIONS, PARTS_CHOICES, PARTS_SIZES, PRECISIONS, usePracticeOptions, type PartsShown, type RetireAfter } from './practice-options'
import type { FadeOver } from './hint-fade'
import { ANSWER_COUNTS, ANSWER_SIZES, GUIDES, useAppearance, type AnswerCount } from './appearance'
import { Avatar, PageHeader, ProfilePage, ThemeToggle, TextSizeToggle, useDocumentTitle } from '@freeappstore/sdk/ui'
import { useAuth } from '@freeappstore/sdk/hooks'
import { mountPwaUpdates } from '@freeappstore/sdk/pwa'
import type { FreeAppStore } from '@freeappstore/sdk'
import { Button } from './Button'
import { PracticeIcon } from './PracticeIcon'
import { SOURCE_NAMES, useAudioSettings, type AudioSource } from './audio-settings'
import { MODEL_CHARACTERS, appleMobile, mandarinVoices, playPronunciation, stopPlayback } from './playback'
import { EXAMPLES } from './examples'
import { exampleAudioPath, RECORDED } from './audio'
import { OfflineStatus } from './OfflineStatus'
const descriptions:Record<AudioSource,string>={
  recordings:`${RECORDED.size} characters · ${new Set(Object.values(EXAMPLES).filter(exampleAudioPath).map(example=>example.word)).size} words`,
  kokoro:`${MODEL_CHARACTERS.size} character clips · experimental; some readings may be inaccurate`,
  browser:'Mandarin voice on this device; some voices need internet',
}
function Arrow({down=false}:{down?:boolean}) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d={down?'M12 4v16m-7-7 7 7 7-7':'M12 20V4m-7 7 7-7 7 7'} /></svg>
}
function Go({href,label,detail,navigate}:{href:string;label:string;detail:string;navigate:(href:string)=>void}) {
  return <a href={href} onClick={e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;e.preventDefault();navigate(href)}}
    className="flex min-h-12 items-center justify-between gap-3 rounded border border-line bg-panel px-3 hover:bg-paper-deep">
    <span className="min-w-0 break-words"><span className="block font-bold">{label}</span><span className="block text-sm text-muted">{detail}</span></span><span aria-hidden="true">→</span>
  </a>
}
export function Profile({app,navigate}:{app:FreeAppStore;navigate:(href:string)=>void}) {
  useDocumentTitle('Settings — Hanzi')
  const [appearance,setAppearance]=useAppearance()
  const [practice,setPractice]=usePracticeOptions()
  const {user,signIn,signOut}=useAuth(app)
  const {settings,save,error}=useAudioSettings()
  const player=useRef<HTMLAudioElement>(null)
  const [status,setStatus]=useState('')
  const [voice,setVoice]=useState('')
  useEffect(()=>{
    const refresh=()=>{
      let listed=0
      try {listed='speechSynthesis' in globalThis ? speechSynthesis.getVoices().length : 0} catch {/* none listed */}
      setVoice(mandarinVoices()[0]?.name ?? (!listed && appleMobile() ? "The device's own Mandarin voice" : 'No Mandarin browser voice available'))
    }
    refresh()
    if('speechSynthesis' in globalThis) speechSynthesis.addEventListener('voiceschanged',refresh)
    return ()=>{if('speechSynthesis' in globalThis)speechSynthesis.removeEventListener('voiceschanged',refresh);stopPlayback(player)}
  },[])
  useEffect(()=>{stopPlayback(player);setStatus('')},[settings])
  const move=(index:number,delta:number)=>{
    const order=[...settings.order];[order[index],order[index+delta]]=[order[index+delta],order[index]]
    save({...settings,order})
  }
  const sections:[string,string][]=[['practice','Practice'],['drawing','Drawing'],['harder','Harder'],['appearance','Look'],['audio','Sound'],['app','App']]
  const jump=(id:string)=>document.getElementById(`${id}-heading`)?.scrollIntoView({behavior:'smooth',block:'start'})
  return <div className="mx-auto w-full min-w-0 max-w-xl pb-6">
    {/* On a phone the title is only for screen readers; the bottom bar already says Settings. */}
    <div className="max-sm:sr-only short:sr-only"><PageHeader title="Settings" /></div>
    {/* One short row of six equal buttons in pixels, not rem, so it stays small at a large text size. */}
    <nav aria-label="Settings sections" className="sticky top-0 z-10 -mx-1 mb-3 grid min-w-0 grid-cols-6 gap-[4px] bg-paper px-[4px] py-[4px]">
      {sections.map(([id,label])=><button key={id} type="button" onClick={()=>jump(id)} className="h-[32px] min-w-0 overflow-hidden text-ellipsis whitespace-nowrap rounded-full border border-line-strong bg-panel px-[2px] text-[12px] font-bold leading-none hover:bg-paper-deep">{label}</button>)}
    </nav>
    <div className="grid min-w-0 grid-cols-1 gap-4">
    <Section id="practice" title="Practice" note="What each card asks after you draw the character.">
      <fieldset className="grid min-w-0 grid-cols-1 gap-1">
        <legend className="mb-1 text-sm font-semibold">After drawing, also ask</legend>
        <p className="text-xs text-muted">Each is scored on its own for every character. Once you get one right {KNOWN} times in a row it stops being asked, and comes back now and then to check. When writing a character is going well, some cards show the meaning instead of the sound and you write it from the meaning.</p>
        <Toggle label="Meaning" checked={practice.meaning} onChange={()=>setPractice({meaning:!practice.meaning})}/>
        <Toggle label="Pronunciation (pinyin)" checked={practice.pinyin} onChange={()=>setPractice({pinyin:!practice.pinyin})}/>
      </fieldset>
      <Choice legend="Ask first" value={practice.first} options={[{value:'meaning',label:'Meaning'},{value:'pinyin',label:'Pronunciation'}]} onChange={first=>setPractice({first})}/>
      <Toggle label="Show the meaning during the pronunciation question" checked={practice.meaningOnPinyin} onChange={()=>setPractice({meaningOnPinyin:!practice.meaningOnPinyin})}/>
      <Toggle label="Two-character words" checked={practice.words} onChange={()=>setPractice({words:!practice.words})}/>
      <p className="text-xs text-muted">A word comes up once you know both of its characters. You draw it one character at a time, on two boards one above the other.</p>
      <Choice legend="Say the word" value={practice.sound} options={[{value:'start',label:'When the card appears'},{value:'meaning',label:'Once the meaning is shown'}]} onChange={sound=>setPractice({sound})}/>
    </Section>
    <Section id="drawing" title="Drawing" note="The board and what shows under it while you draw.">
      <Toggle label="Show outline while drawing" checked={practice.outline} onChange={()=>setPractice({outline:!practice.outline})}/>
      <Choice legend="Stroke checking" value={practice.precision} options={PRECISIONS} onChange={precision=>setPractice({precision})}/>
      <Choice legend="Parts shown while drawing" value={String(practice.parts)} options={PARTS_CHOICES.map(n=>({value:String(n),label:n?String(n):'None'}))} onChange={n=>setPractice({parts:Number(n) as PartsShown})}/>
      <p className="text-xs text-muted">The radicals and other parts the character is made of, main ones first. Fewer show as a character gets harder.</p>
      <Toggle label="Show pinyin and meaning once the outline is faint" checked={practice.faintCue} onChange={()=>setPractice({faintCue:!practice.faintCue})}/>
      <p className="text-xs text-muted">Once a character's outline and hints are too faint to read, its pinyin and meaning show while you draw. A question whose answer was showing is skipped for that card.</p>
      <Choice legend="Clue once the parts fade out" value={practice.clue} options={CLUE_CHOICES} onChange={clue=>setPractice({clue})}/>
      <p className="text-xs text-muted">When you also guess the meaning, one clue stays as a character gets harder, so you know which of the characters with that sound to draw. A part is picked at random each time. If the clue is the meaning, the meaning question is skipped for that card.</p>
      {(practice.parts>0||practice.clue==='part'||practice.clue==='either')&&<>
        <Choice legend="Parts text size" value={practice.partsSize} options={PARTS_SIZES} onChange={partsSize=>setPractice({partsSize})}/>
        <Toggle label="Show each part's meaning" checked={practice.partsMeaning} onChange={()=>setPractice({partsMeaning:!practice.partsMeaning})}/>
      </>}
    </Section>
    <Section id="harder" title="Getting harder and mastering" note="How fast a character gets harder, and when it counts as mastered.">
      <Choice legend="Each character gets harder after" value={String(practice.fadeOver)} options={FADE_OPTIONS} onChange={n=>setPractice({fadeOver:Number(n) as FadeOver})}/>
      <p className="text-xs text-muted">{practice.fadeOver?`Each fully right card makes the next one harder. The outline and stroke hints fade into a blurry fog and lose their shape, and the wrong answers for meaning and pronunciation get closer to the right one, like other tones or similar sounds. After ${practice.fadeOver} right in a row the hints are gone and every wrong answer is a near miss. A miss starts the character over.`:'Hints stay clear and wrong answers stay random.'}</p>
      <Choice legend="Mastered after this many right at the hardest level" value={String(practice.retireAfter)} options={MASTERY_OPTIONS} onChange={n=>setPractice({retireAfter:Number(n) as RetireAfter})}/>
      <p className="text-xs text-muted">{practice.retireAfter?`Right means no wrong strokes, no hints and every question right first time. ${practice.fadeOver?'Only cards with the hints fully gone count. ':''}Mastered characters stop coming up in Practice. Progress lists them and can bring them back.`:'Characters keep coming up however well you know them.'}</p>
    </Section>
    <section aria-labelledby="appearance-heading" className={BOX}>
      <div className="flex items-center gap-3"><h2 id="appearance-heading" className="min-w-0 flex-1 scroll-mt-14 text-lg font-bold">Appearance</h2><TextSizeToggle /><ThemeToggle /></div>
      <Choice legend="Answer text size" value={appearance.answerSize} options={ANSWER_SIZES} onChange={answerSize=>setAppearance({answerSize})}/>
      <Choice legend="Board guide lines" value={appearance.guides} options={GUIDES} onChange={guides=>setAppearance({guides})}/>
      <Choice legend="Number of answers" value={String(appearance.answerCount)} options={ANSWER_COUNTS.map(n=>({value:String(n),label:String(n)}))} onChange={n=>setAppearance({answerCount:Number(n) as AnswerCount})}/>
    </section>
    <section aria-labelledby="audio-heading" className={BOX}>
      <div className="flex items-center justify-between gap-3">
        <h2 id="audio-heading" className="scroll-mt-14 text-lg font-bold">Pronunciation</h2>
        <Button iconOnly aria-label="Preview pronunciation" title="Preview: 一 · yī" onClick={()=>{
          if(!player.current)return
          setStatus('')
          playPronunciation(player.current,player,{kind:'character',text:'一'},settings,{
            started:source=>setStatus(`Playing: ${SOURCE_NAMES[source]}`),ended:()=>setStatus(''),failed:setStatus,
          })
        }}><PracticeIcon name="play" /></Button>
      </div>
      <p className="text-sm text-muted">Top first. Missing or failed audio uses the next enabled source.</p>
      <ol aria-label="Audio fallback order" className="space-y-3">
        {settings.order.map((source,index)=>{
          const enabled=!settings.disabled.includes(source)
          return <li key={source} data-source={source} className="rounded border border-line p-3">
            <label className="flex items-center gap-3 font-bold">
              <input type="checkbox" className="h-5 w-5 accent-accent" checked={enabled} disabled={enabled && settings.disabled.length===settings.order.length-1} aria-label={`Use ${SOURCE_NAMES[source]}`} onChange={()=>save({...settings,disabled:enabled?[...settings.disabled,source]:settings.disabled.filter(s=>s!==source)})} />
              <span>{index+1}. {SOURCE_NAMES[source]}</span>
            </label>
            <p className="mt-1 text-sm text-muted">{descriptions[source]}</p>
            <div className="mt-2 flex justify-end gap-2">
              <Button iconOnly aria-label={`Move ${SOURCE_NAMES[source]} up`} disabled={index===0} onClick={()=>move(index,-1)}><Arrow /></Button>
              <Button iconOnly aria-label={`Move ${SOURCE_NAMES[source]} down`} disabled={index===settings.order.length-1} onClick={()=>move(index,1)}><Arrow down /></Button>
            </div>
          </li>
        })}
      </ol>
      <p className="text-xs text-muted">{voice}</p>
      <p role="status" className="text-sm">{status}</p>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <audio ref={player} preload="none" />
    </section>
    <Section id="app" title="App and account">
      <div className="flex items-center gap-3">
        <Avatar user={user} size={36} /><span className="min-w-0 flex-1 truncate font-bold">{user?.login ?? 'On this device'}</span>
        <Button iconOnly aria-label={user ? 'Sign out' : 'Sign in'} title={user ? 'Sign out' : 'Sign in'} onClick={user ? signOut : signIn}><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M10 4H4v16h6M10 12h11m-4-4 4 4-4 4" /></svg></Button>
      </div>
      {user && <details className="rounded border border-line p-3"><summary className="cursor-pointer font-bold">Account</summary><ProfilePage app={app} showThemeToggle={false} /></details>}
      <nav aria-label="More" className="grid min-w-0 grid-cols-1 gap-2">
        <Go href="/packs" label="Packs" detail="Study sets, filters, saved selections and recent practice" navigate={navigate}/>
        <Go href="/about" label="About" detail="How it works, backup and credits" navigate={navigate}/>
      </nav>
    </Section>
    <OfflineStatus/>
    <AppUpdates/>
    </div>
  </div>
}

const BOX='grid grid-cols-1 gap-3 rounded border border-line-strong bg-panel p-3 sm:p-4 min-w-0 [&>*]:min-w-0'
function Section({id,title,note,children}:{id:string;title:string;note?:string;children:React.ReactNode}) {
  return <section aria-labelledby={`${id}-heading`} className={BOX}>
    <div><h2 id={`${id}-heading`} className="scroll-mt-14 text-lg font-bold">{title}</h2>{note&&<p className="text-sm text-muted">{note}</p>}</div>
    {children}
  </section>
}
function Toggle({label,checked,onChange}:{label:string;checked:boolean;onChange:()=>void}) {
  return <label className="flex min-h-9 min-w-0 items-center justify-between gap-3 text-sm"><span className="min-w-0 flex-1 break-words">{label}</span><input type="checkbox" className="h-5 w-5 shrink-0 accent-accent" checked={checked} onChange={onChange}/></label>
}

// FreeAppStore update practice (#19): check for and activate updates here; the gear shows a dot when one is ready.
function AppUpdates() {
  const ref=useRef<HTMLDivElement>(null)
  useEffect(()=>ref.current?mountPwaUpdates(ref.current):undefined,[])
  return <div ref={ref} data-testid="app-updates"/>
}
