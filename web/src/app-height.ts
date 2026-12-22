/**
 * The installed app's full screen height. On iPhone, a home-screen app can report a window
 * (100dvh, innerHeight, the fixed-position box) shorter than the screen, which left an empty band
 * under the status bar. When installed and upright, the screen's own height is used instead, so the
 * app reaches the bottom edge. Elsewhere --app-height is left unset and CSS falls back to the window.
 */
const installed=()=>matchMedia('(display-mode: standalone)').matches||(navigator as {standalone?:boolean}).standalone===true

export function appHeight(win:{innerWidth:number;innerHeight:number;screen:{width:number;height:number}},isInstalled:boolean):number|null {
  if(!isInstalled)return null
  // Same width as the screen means the screen's height is this window's full height (upright phone).
  if(Math.abs(win.screen.width-win.innerWidth)>1)return null
  return win.screen.height>win.innerHeight?win.screen.height:null
}

export function trackAppHeight() {
  const update=()=>{
    const h=appHeight(window,installed())
    if(h)document.documentElement.style.setProperty('--app-height',`${h}px`)
    else document.documentElement.style.removeProperty('--app-height')
  }
  update()
  addEventListener('resize',update);addEventListener('orientationchange',update);visualViewport?.addEventListener('resize',update)
}
