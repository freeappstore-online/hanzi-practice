import { useAppearance, type Guides } from './appearance'

/** The dashed cross and diagonals on the drawing board. Drawn in the text colour, so they show in light and dark. Faint is how they looked before (Dec 24). */
const LOOK:Record<Exclude<Guides,'off'>,{opacity:number;width:number}>={faint:{opacity:.14,width:.4},clear:{opacity:.3,width:.6},strong:{opacity:.55,width:.9}}
export function BoardGuides() {
  const [{guides}]=useAppearance()
  if(guides==='off')return null
  const look=LOOK[guides]
  return <svg aria-hidden="true" data-testid="board-guides" data-guides={guides} className="pointer-events-none absolute inset-0 h-full w-full text-ink" viewBox="0 0 100 100"><path d="M50 0V100 M0 50H100 M0 0L100 100 M100 0L0 100" stroke="currentColor" strokeOpacity={look.opacity} strokeWidth={look.width} strokeDasharray="2 2"/></svg>
}
