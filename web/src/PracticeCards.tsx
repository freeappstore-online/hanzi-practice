import { BoardGuides } from './BoardGuides'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useAudioSettings } from './audio-settings'
import { playPronunciation, stopPlayback, unlockOnFirstTap } from './playback'
import { Button } from './Button'
import { audioPath } from './audio'
import { answerText, useAppearance } from './appearance'
import { roundOrder, usePracticeOptions, type PracticeOptions } from './practice-options'
import { planCard, readSkills, recordSkill, skillsOf, type CardPlan } from './skills'
import { DictionaryPopup } from './DictionaryPopup'
import { drawClue, partsOf, partsToShow } from './parts'
import { CATALOG, type StudyItem, type StudyStats } from './catalog'
import type { Attempt } from './progress'
import type { ReviewEvent } from './review'
import { isRetired, readCardStats, recordCardResult, unretire, useCardStats } from './card-stats'
import { readAdded } from './added'
import { RECENT_LIMIT, pickCard, practiceOrder, readRecent, saveRecent } from './progression'
import { setPracticeBusy } from './busy'
import { atHardest, hintFade, isFaint, type HintFade } from './hint-fade'
import { makeChoices, type ChoiceItem } from './choices'
import { useFitAnswers } from './fit-answers'
import { useBoardFit } from './board-fit'
import { useDrawQuiz } from './draw-quiz'
import { AnswerGrid, NO_CHOICE, type ChoiceState } from './AnswerGrid'
import { DrawFooter } from './DrawFooter'
import { CardToolbar } from './CardToolbar'

/**
 * Card practice, as in the Language app: one card at a time, the character hidden, you draw it,
 * the card turns green (or flashes red on a wrong stroke) and the next character comes up by itself.
 * Optional rounds after drawing: pick the meaning, pick the pinyin, from two to four choices (Settings > Appearance).
 * The sound plays once when a card appears. The whole screen fits the window: the board shrinks rather than the page scrolling.
 */
// Characters in learning order, each two-character word after its characters (progression.ts).
const ITEMS=practiceOrder(CATALOG)
const CHARS=ITEMS.filter(i=>i.kind==='character'),WORD_ITEMS=ITEMS.filter(i=>i.kind==='word')

// Due reviews, then new characters in HSK order, then the learning ones; see pickCard (#17, #20).
// With words off, only the words added from the dictionary come up.
const pick=(stats:StudyStats,recent:string[],retireAfter=0,words=true):StudyItem=>{
  const added=readAdded()
  return pickCard(words?ITEMS:[...CHARS,...WORD_ITEMS.filter(w=>added.includes(w.text))],stats.reviews,readCardStats(),stats.counts,recent,retireAfter,Date.now(),Math.random,added)
}

// Wrong answers get closer to the right one as the character gets harder (choices.ts). Words get other words.
const choiceItem=(i:StudyItem):ChoiceItem=>({text:i.text,pinyin:i.pinyin,meaning:i.meaning,strokes:i.strokes,topic:i.tags.find(t=>t.dimension==='topic')?.label})
const POOL:ChoiceItem[]=CHARS.map(choiceItem),WORD_POOL:ChoiceItem[]=WORD_ITEMS.map(choiceItem)
const choices=(item:StudyItem,field:'meaning'|'pinyin',count:number,closeness:number)=>{
  const pool=item.kind==='word'?WORD_POOL:POOL
  return makeChoices(pool.find(p=>p.text===item.text)??choiceItem(item),pool,field,count,closeness)
}
type Tile={done:number;total:number}
const NO_TILES:Tile[]=[{done:0,total:0},{done:0,total:0}]

type Phase='draw'|'meaning'|'pinyin'|'done'
type Result=null|'correct'|'wrong'
export function PracticeCards({stats,onCharacterComplete,onWordComplete,onReviewEvent}:{
  stats:StudyStats;onCharacterComplete:(a:Attempt)=>void;onWordComplete:(word:string)=>void;onReviewEvent:(e:ReviewEvent)=>void
}) {
  const recent=useRef<string[]>(readRecent())
  const [saved]=usePracticeOptions()
  const options=saved
  const [item,setItem]=useState<StudyItem>(()=>pick(stats,recent.current,options.retireAfter,options.words))
  const chars=[...item.text],word=chars.length>1
  const {settings:audioSettings}=useAudioSettings(),player=useRef<HTMLAudioElement>(null)
  const cardStats=useCardStats()
  const retired=options.retireAfter?CHARS.filter(i=>isRetired(cardStats,i.text,options.retireAfter)):[]
  const allRetired=retired.length===CHARS.length
  const [appearance]=useAppearance()
  const rootRef=useRef<HTMLDivElement>(null),boardRef=useRef<HTMLDivElement>(null),node=useRef<HTMLDivElement>(null),node2=useRef<HTMLDivElement>(null),answersRef=useRef<HTMLDivElement>(null),spacerRef=useRef<HTMLDivElement>(null)
  // A two-character word stacks its two boards, one above the other.
  const {boardSize,viewport}=useBoardFit(rootRef,boardRef,{count:chars.length,gap:8,spacerRef})
  const [round,setRound]=useState(0)
  const [phase,setPhase]=useState<Phase>('draw')
  const [result,setResult]=useState<Result>(null)
  // Strokes of each board; a word is drawn one character at a time, `part` is the one being drawn.
  const [tiles,setTiles]=useState<Tile[]>(NO_TILES),[part,setPart]=useState(0)
  const strokes=tiles[part]??NO_TILES[0]
  const setTile=(i:number,change:(t:Tile)=>Tile)=>setTiles(ts=>ts.map((t,j)=>j===i?change(t):t))
  const [choice,setChoice]=useState<ChoiceState>(NO_CHOICE)
  const [score,setScore]=useState({cards:0,clean:0,streak:0})
  const [failed,setFailed]=useState(false)
  const [dictionary,setDictionary]=useState(false)
  const restartKey=`${item.id}:${options.outline}:${options.meaning}:${options.pinyin}:${options.fadeOver}:${round}`
  // Each fully right card in a row makes this character harder (see hint-fade.ts).
  // Writing, meaning and pronunciation are scored apart (skills.ts): writing's right-in-a-row count sets the
  // hints, and the card asks only what still needs work, sometimes writing from the meaning instead of the sound.
  const fade=useMemo<HintFade>(()=>hintFade(skillsOf(readSkills(),item.text).write.run,options.fadeOver),[restartKey])
  const plan=useMemo<CardPlan>(()=>planCard(skillsOf(readSkills(),item.text),{meaning:options.meaning,pinyin:options.pinyin},options.fadeOver),[restartKey])
  const planRef=useRef(plan);planRef.current=plan
  const english=plan.prompt==='meaning'
  const fadeRef=useRef(fade);fadeRef.current=fade
  // Picked once per attempt, so the clue that stays at the hardest level can change each time.
  const clueSeed=useMemo(()=>Math.floor(Math.random()*1000),[restartKey])
  // The meaning question is skipped when the meaning was the clue while drawing.
  const meaningGiven=useRef(false),pinyinGiven=useRef(false)
  const attempt=useRef<ReviewEvent|null>(null),hints=useRef(0),missed=useRef(false),partMistakes=useRef([0,0]),lastDraw=useRef<{clean:boolean;mode:ReviewEvent['mode']}|null>(null)
  const advanceTimer=useRef<ReturnType<typeof setTimeout>>(undefined),flashTimer=useRef<ReturnType<typeof setTimeout>>(undefined)
  const live=useRef<{onCharacterComplete:typeof onCharacterComplete;onReviewEvent:typeof onReviewEvent;stats:StudyStats;options:PracticeOptions;item:StudyItem;appearance:typeof appearance}>({onCharacterComplete,onReviewEvent,stats,options,item,appearance})
  live.current={onCharacterComplete,onReviewEvent,stats,options,item,appearance}
  const wordDone=useRef(onWordComplete);wordDone.current=onWordComplete
  const mode=options.outline?'guided':'recall'
  // A new card starts hidden in the very render that shows it. Resetting only in an effect let the next
  // card paint once with the last card's finished state, which flashed its pinyin and meaning.
  const [shownKey,setShownKey]=useState(restartKey)
  if(shownKey!==restartKey){setShownKey(restartKey);setPhase('draw');setResult(null);setTiles(NO_TILES);setPart(0);setFailed(false);setChoice(NO_CHOICE)}
  const [drawn,setDrawn]=useState(0)

  // Straight to the next card: nothing of this card, or the next, shows in between.
  const goNext=(delay:number)=>{
    clearTimeout(advanceTimer.current)
    const next=()=>{const cur=live.current.item;recent.current=[cur.text,...recent.current.filter(t=>t!==cur.text)].slice(0,RECENT_LIMIT);saveRecent(recent.current);setItem(pick(live.current.stats,recent.current,live.current.options.retireAfter,live.current.options.words))}
    if(delay>0)advanceTimer.current=setTimeout(next,delay);else next()
  }
  const finish=(delay:number)=>{
    const clean=!missed.current
    recordCardResult(live.current.item.text,clean,Date.now(),atHardest(fadeRef.current))
    // A missed meaning or tone question brings the card back as soon as a drawing mistake would (#20).
    if(!clean&&lastDraw.current?.clean)live.current.onReviewEvent({id:crypto.randomUUID(),character:live.current.item.text,mode:lastDraw.current.mode,mistakes:1,hints:0,at:new Date().toISOString(),completed:true})
    setScore(s=>({cards:s.cards+1,clean:s.clean+Number(clean),streak:clean?s.streak+1:0}))
    goNext(delay)
  }
  // After drawing: meaning round, then pinyin round, then the next card.
  const nextRound=(from:Phase,delay:number)=>{
    const o=live.current.options,cur=live.current.item
    const order:Phase[]=roundOrder(o)
    const upcoming=order.slice(from==='draw'?0:order.indexOf(from)+1).find(p=>planRef.current.ask[p as 'meaning'|'pinyin']&&!(p==='meaning'&&meaningGiven.current)&&!(p==='pinyin'&&pinyinGiven.current))
    // Written from the meaning with no question after it: say the word as the card ends.
    if(!upcoming){if(planRef.current.prompt==='meaning'&&from==='draw')play(cur.text);finish(delay);return}
    clearTimeout(advanceTimer.current)
    // The wrong answers get closer as this question gets known for the character.
    const closeness=hintFade(skillsOf(readSkills(),cur.text)[upcoming as 'meaning'|'pinyin'].run,o.fadeOver).fraction
    const show=()=>{setResult(null);setChoice({list:choices(cur,upcoming as 'meaning'|'pinyin',live.current.appearance.answerCount,closeness),wrong:[],picked:null});setPhase(upcoming)}
    if(delay>0)advanceTimer.current=setTimeout(show,delay);else show()
  }
  // A character plays its recording if it has one; a word goes through the audio sources in Settings (recording, then the browser voice).
  const play=(text=item.text)=>{
    const cur=live.current.item
    if(cur.kind==='word'&&cur.word&&player.current){playPronunciation(player.current,player,{kind:'word',text,example:cur.word},audioSettings,{started:()=>{},ended:()=>{},failed:()=>{}});return}
    const path=audioPath(text)
    // A character with no recording goes through the other audio sources (the phone's voice).
    if(!path){if(player.current)playPronunciation(player.current,player,{kind:'character',text},audioSettings,{started:()=>{},ended:()=>{},failed:()=>{}});return}
    // Through the card's own audio element, which the first tap unlocks, so a sound started from a timer still plays on an iPhone.
    const el=player.current
    if(el){stopPlayback();el.setAttribute('src',path);el.currentTime=0;void el.play().catch(()=>{});return}
    try{void new Audio(path).play().catch(()=>{})}catch{/* Audio is optional. */}
  }

  useEffect(()=>player.current?unlockOnFirstTap(player.current):undefined,[])
  // A half-done card holds back an app update (#19).
  useEffect(()=>{setPracticeBusy(phase!=='done'&&(strokes.done>0||part>0||phase!=='draw'));return ()=>setPracticeBusy(false)},[phase,strokes.done,part])
  // Pronounce each card once (#9, #12): as it appears, or, if asked, once the meaning is shown.
  // English to Chinese (#18) keeps the sound until the tone is right.
  // A card shown by its meaning keeps the sound until the end.
  useEffect(()=>{const o=live.current.options,p=planRef.current;if(p.prompt!=='meaning'&&(o.sound==='start'||!p.ask.meaning))play(item.text)},[restartKey])
  // A fresh card: clear the last one's state before its drawing quiz starts.
  useEffect(()=>{
    setPhase('draw');setResult(null);setTiles(NO_TILES);setPart(0);setFailed(false);setChoice(NO_CHOICE)
    hints.current=0;missed.current=false;lastDraw.current=null;partMistakes.current=[0,0]
    attempt.current={id:crypto.randomUUID(),character:item.text,mode,mistakes:0,hints:0,at:new Date().toISOString(),completed:false}
    return ()=>{clearTimeout(advanceTimer.current);clearTimeout(flashTimer.current)}
  },[restartKey])
  const warm=useMemo(()=>pick(stats,[item.text,...recent.current],options.retireAfter,options.words).text[0],[restartKey])
  // One drawing quiz per board. The second board of a word waits (it takes no touches) until the first is drawn.
  const quizEvents=(p:number)=>({
    onStrokes:(total:number)=>setTile(p,()=>({done:0,total})),
    onCorrectStroke:(done:number)=>setTile(p,t=>({...t,done})),
    onMistake:(total:number)=>{
      if(!attempt.current)return
      missed.current=true;partMistakes.current[p]=total
      attempt.current={...attempt.current,mistakes:partMistakes.current[0]+partMistakes.current[1],at:new Date().toISOString()}
      setResult('wrong');live.current.onReviewEvent(attempt.current)
      clearTimeout(flashTimer.current);flashTimer.current=setTimeout(()=>setResult(r=>r==='wrong'?null:r),450)
    },
    onComplete:(total:number)=>{
      if(!attempt.current)return
      partMistakes.current[p]=total
      // The first character of a word is done: on to the second, the first stays drawn above it.
      if(p+1<[...live.current.item.text].length){setResult(null);setPart(p+1);return}
      const done={...attempt.current,mistakes:partMistakes.current[0]+partMistakes.current[1],hints:hints.current,completed:true,at:new Date().toISOString()}
      attempt.current=null;lastDraw.current={clean:!done.mistakes&&!done.hints,mode:done.mode}
      recordSkill(done.character,'write',lastDraw.current.clean)
      clearTimeout(flashTimer.current);setResult(null);setDrawn(n=>n+1)
      live.current.onReviewEvent(done)
      if(live.current.item.kind==='word')wordDone.current(done.character)
      else live.current.onCharacterComplete({character:done.character,mode:done.mode,mistakes:done.mistakes,hints:done.hints,at:done.at})
      // A short pause lets the last stroke land; then straight on, with no message.
      nextRound('draw',250)
    },
    onFailed:()=>setFailed(true),
  })
  const settingsFor=(text:string)=>({text,outline:options.outline,precision:options.precision,fade,restartKey,warm})
  const quizzes=[useDrawQuiz(node,settingsFor(chars[0]),quizEvents(0)),useDrawQuiz(node2,settingsFor(chars[1]??''),quizEvents(1))]
  const quiz=quizzes[part]??quizzes[0]

  const answer=(value:string)=>{
    if(choice.picked||choice.wrong.includes(value)||(phase!=='meaning'&&phase!=='pinyin'))return
    // A wrong pick stays on screen in red; the card waits until the right answer is tapped (#16).
    // Only the first pick counts toward the score for this question.
    if(value!==item[phase]){if(!choice.wrong.length)recordSkill(item.text,phase,false);missed.current=true;setChoice(c=>({...c,wrong:[...c.wrong,value]}));setResult('wrong');return}
    if(!choice.wrong.length)recordSkill(item.text,phase,true)
    if((phase==='meaning'&&options.sound==='meaning')||english)play()
    setChoice(c=>({...c,picked:value}));setResult(null)
    nextRound(phase,0)
  }
  const hint=()=>{
    if(!attempt.current||!quiz.ready())return
    hints.current++;missed.current=true;attempt.current={...attempt.current,hints:hints.current,at:new Date().toISOString()}
    live.current.onReviewEvent(attempt.current)
    quiz.highlightStroke(strokes.done)
  }
  // The dictionary gives the answer away, so opening it before the card is done counts as help.
  const openDictionary=()=>{if(phase!=='done'&&!missed.current){missed.current=true;hints.current++;if(attempt.current)attempt.current={...attempt.current,hints:hints.current}};setDictionary(true)}
  const skip=()=>{setScore(s=>({...s,streak:0}));goNext(0)}

  const drawing=phase==='draw'
  // A guessed item stays hidden until its own question has been answered, in the chosen order.
  const order=roundOrder(options)
  const hidden=(f:'meaning'|'pinyin')=>plan.ask[f]&&phase!=='done'&&(drawing||order.indexOf(f)>=order.indexOf(phase as 'meaning'|'pinyin'))
  // During the pronunciation question the meaning above the board is hidden too, unless Settings shows it.
  // Once the parts have faded out, one clue stays (Settings > Practice), so a character that sounds like
  // others can still be told apart: a part, or the meaning if it is hidden while drawing.
  const needsClue=!english&&hidden('meaning')
  const clue=drawClue(partsOf(chars[part]??item.text),partsToShow(options.parts,fade.fraction),needsClue?options.clue:'off',clueSeed+part,options.outline)
  // Once the outline and hints are too faint to read, the pinyin and the meaning show while drawing too,
  // so a character that sounds like others can still be told apart (Settings > Practice).
  // A question whose answer was on screen is skipped for this card, and not scored either way.
  // Worked out while drawing and kept for the rest of the card.
  const faint=options.faintCue&&isFaint(fade)
  if(drawing){
    meaningGiven.current=(needsClue&&clue.meaning)||(faint&&plan.ask.meaning)
    // Written from the meaning, the meaning is already the cue, so the pronunciation question stays.
    pinyinGiven.current=faint&&!english&&plan.ask.pinyin
  }
  const hideMeaning=!meaningGiven.current&&(hidden('meaning')||(!english&&phase==='pinyin'&&!options.meaningOnPinyin)),hidePinyin=!pinyinGiven.current&&(hidden('pinyin')||(english&&drawing))
  // The outer card has no frame (more room for the answers); a wrong stroke flashes the drawing box red.
  const tone=result==='wrong'?'border-danger bg-danger-soft ring-2 ring-danger':'border-line bg-paper'
  const question=phase==='meaning'?'What does it mean?':phase==='pinyin'?'How is it pronounced?':''
  // While drawing, the board takes all the room left (only the small parts row sits under it);
  // the question screens give part of it to the answers.
  const showPinyin=!hidePinyin&&!!item.pinyin,showMeaning=!hideMeaning&&!!item.meaning
  useFitAnswers(answersRef,[choice.list,choice.picked,choice.wrong.length,phase,appearance.answerSize,appearance.answerCount])
  if(allRetired)return <div data-testid="practice-screen" className="mx-auto flex w-full min-w-0 max-w-md flex-col items-center gap-3 py-10 text-center">
    <h1 className="text-xl font-bold">Every character is mastered</h1>
    <p className="text-sm text-muted">Each one has been right {options.retireAfter} time{options.retireAfter>1?'s':''} at its hardest level. Bring them back, or change this in Settings.</p>
    <Button onClick={()=>{unretire(retired.map(i=>i.text));setItem(pick(stats,[],0,options.words));setRound(r=>r+1)}}>Bring them all back</Button>
  </div>
  return <div ref={rootRef} data-testid="practice-screen" data-character={item.text} data-prompt={plan.prompt} data-ask={[plan.ask.meaning&&'meaning',plan.ask.pinyin&&'pinyin'].filter(Boolean).join(' ')} data-viewport={viewport} data-precision={options.precision} data-hint-fade={fade.level} data-hardest={fade.fraction>=1} data-phase={phase} data-strokes={`${strokes.done}/${strokes.total}`} data-part={part} data-drawn={drawn} className="mx-auto flex w-full min-w-0 max-w-md flex-1 flex-col gap-2 short:grid short:max-w-none short:grid-cols-[auto_minmax(0,1fr)] short:grid-rows-[auto_minmax(0,1fr)_auto_auto] short:items-center short:gap-x-4">
    <h1 className="sr-only">Practice</h1>
    <p className="sr-only" aria-live="polite">{score.cards} done, {score.clean} clean, streak {score.streak}</p>
    <div data-testid="practice-card" className="flex w-full min-w-0 flex-col items-center gap-1 text-center sm:gap-1.5 short:contents">
      {/* Pinyin as text only; the sound button is in the row below (more room for the board and answers). */}
      {/* A hidden line takes no room, so the board gets it. */}
      {/* On a phone on its side the board is on the left and the rest stacks on the right. */}
      {(showPinyin||showMeaning)&&<div className="flex w-full min-w-0 flex-col items-center gap-1 text-center sm:gap-1.5 short:col-start-2 short:row-start-1">
        {showPinyin&&<p data-testid="card-pinyin" className="display-font text-2xl leading-none text-ink">{item.pinyin}</p>}
        {showMeaning&&<p data-testid="card-meaning" className={`max-w-full break-words ${english?'text-lg font-semibold text-ink':'text-sm text-muted'}`}>{item.meaning}</p>}
      </div>}
      <div ref={boardRef} data-testid="boards" data-boards={chars.length} className="flex w-full flex-col items-center gap-2 short:col-start-1 short:row-span-4 short:row-start-1 short:w-auto short:flex-row">
        {chars.map((_,i)=>{
          const active=drawing&&i===part
          // A wrong stroke flashes the board being drawn; a word's waiting board is dimmed.
          const frame=active&&result==='wrong'?tone:word&&drawing&&i>part?'border-line bg-paper opacity-50':word&&active?'border-accent bg-paper':'border-line bg-paper'
          return <div key={i} data-testid="board" data-active={active} style={{width:`min(${boardSize}px, 100%)`}} className={`relative aspect-square max-w-full shrink-0 overflow-hidden rounded-2xl border transition-colors duration-200 ${frame}`}>
            <BoardGuides/>
            <div key={restartKey} ref={i===0?node:node2} role="img" aria-label={word?`Draw character ${i+1} of ${chars.length} of the word for ${english?item.meaning:hidePinyin?'this sound':item.pinyin}`:`Draw the character for ${english?item.meaning:hidePinyin?'this sound':item.pinyin}`} className={`relative aspect-square w-full touch-none select-none ${active?'':'pointer-events-none'}`}/>
          </div>
        })}
      </div>
      <div className="w-full min-w-0 short:col-start-2 short:row-start-2 short:self-center">{question
        ?<AnswerGrid gridRef={answersRef} label={question} choice={choice} count={appearance.answerCount} pinyin={phase==='pinyin'} textClass={phase==='pinyin'?answerText[appearance.answerSize].pinyin:answerText[appearance.answerSize].meaning} onAnswer={answer}/>
        :<DrawFooter parts={drawing?clue.parts:[]} partsSize={options.partsSize} partsMeaning={options.partsMeaning}/>}</div>
    </div>
    <audio ref={player} preload="none"/>
    {dictionary&&<DictionaryPopup text={item.text} pinyin={item.pinyin} stats={stats} onClose={()=>setDictionary(false)}/>}
    {failed&&<p role="alert" className="text-center text-sm text-danger short:col-start-2 short:row-start-4">Couldn't load this character. <button className="underline" onClick={()=>setRound(n=>n+1)}>Retry</button></p>}
    {/* Keeps the button row at the bottom on every screen, drawing included, when the board can't use all the height. */}
    <div ref={spacerRef} aria-hidden="true" className="min-h-0 flex-1 short:hidden"/>
    <div data-testid="card-toolbar" className="short:col-start-2 short:row-start-3"><CardToolbar
      canPlay={!english||phase==='done'||!!choice.picked} canHint={drawing} onPlay={()=>play()} onHint={hint} onRestart={()=>setRound(n=>n+1)} onSkip={skip} onDictionary={openDictionary}/></div>
  </div>
}
