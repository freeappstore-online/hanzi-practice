import type { ReactNode } from 'react'

export type DockItem={label:string;href:string;icon:ReactNode}
/**
 * The main screens, as in the store's other apps: a dock fixed to the bottom up to tablet width
 * (icon over label, clear of the home indicator), and a plain row at the top on a computer.
 */
const PACK_PATHS=['/','/pack','/session']

export function Dock({items,currentPath,onNavigate}:{items:DockItem[];currentPath:string;onNavigate:(href:string)=>void}) {
  const path=currentPath.split(/[?#]/)[0]!
  const current=PACK_PATHS.includes(path)?'/':path
  return <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-panel-glass px-2 pt-1 pb-[calc(env(safe-area-inset-bottom)+0.25rem)] backdrop-blur-2xl lg:static lg:mb-4 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
    <div className="mx-auto grid max-w-md grid-cols-5 lg:flex lg:max-w-none lg:gap-1">
      {items.map(item=>{
        const active=current===item.href
        return <a key={item.href} href={item.href} aria-current={active?'page':undefined}
          onClick={e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;e.preventDefault();onNavigate(item.href)}}
          className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-semibold lg:min-h-11 lg:flex-row lg:gap-2 lg:px-3 lg:text-sm ${active?'text-accent bg-accent-soft':'text-muted hover:text-ink'}`}>
          {item.icon}<span>{item.label}</span>
        </a>
      })}
    </div>
  </nav>
}
