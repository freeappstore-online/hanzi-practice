import type { ShellNavContext } from '@freeappstore/sdk/ui'

/**
 * The main screens, as in the store's other apps: a dock fixed to the bottom up to tablet width
 * (icon over label, clear of the home indicator), and a plain row in the top bar on a computer.
 */
const PRACTICE_PATHS=['/','/packs','/pack','/session']

export function Dock({items,currentPath,onNavigate}:ShellNavContext) {
  const path=currentPath.split(/[?#]/)[0]!
  const current=PRACTICE_PATHS.includes(path)?'/':path
  return <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-panel/92 px-2 pt-1 pb-[calc(env(safe-area-inset-bottom)+0.25rem)] backdrop-blur-2xl lg:static lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
    <div className="mx-auto grid max-w-md grid-cols-4 lg:flex lg:max-w-none lg:gap-1">
      {items.map(item=>{
        const active=current===item.href
        return <a key={item.href} href={item.href} aria-current={active?'page':undefined}
          onClick={e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;e.preventDefault();onNavigate(item.href)}}
          className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-[11px] font-semibold lg:min-h-11 lg:flex-row lg:gap-2 lg:px-3 lg:text-sm ${active?'text-accent bg-accent-soft':'text-muted hover:text-ink'}`}>
          {item.icon}<span>{item.label}</span>
        </a>
      })}
    </div>
  </nav>
}
