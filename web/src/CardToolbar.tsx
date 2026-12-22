import { Button } from './Button'
import { PracticeIcon } from './PracticeIcon'

/** The one row of buttons under the card. Every card setting lives in Settings. */
export function CardToolbar({canPlay,canHint,onPlay,onHint,onRestart,onSkip,onDictionary}:{
  canPlay:boolean;canHint:boolean;onPlay:()=>void;onHint:()=>void;onRestart:()=>void;onSkip:()=>void;onDictionary:()=>void
}) {
  return <div className="flex justify-center gap-2">
    <Button iconOnly aria-label="Play sound" title="Play sound" disabled={!canPlay} onClick={onPlay}><PracticeIcon name="speaker"/></Button>
    <Button iconOnly aria-label="Show next stroke" title="Show next stroke" disabled={!canHint} onClick={onHint}><PracticeIcon name="hint"/></Button>
    <Button iconOnly aria-label="Start this card again" title="Start again" onClick={onRestart}><PracticeIcon name="restart"/></Button>
    <Button iconOnly aria-label="Skip to next character" title="Skip" onClick={onSkip}><PracticeIcon name="next"/></Button>
    <Button iconOnly aria-label="Dictionary" title="Dictionary" onClick={onDictionary}><PracticeIcon name="dictionary"/></Button>
  </div>
}
