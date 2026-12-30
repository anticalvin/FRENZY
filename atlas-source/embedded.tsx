import { createRoot, type Root } from 'react-dom/client'
import { useEffect, useRef } from 'react'
import css from './styles.css?inline'
import { hydrate, set, get, openSheet, setPrefs, useStore } from './lib/store'
import { loadKey } from './lib/identity'
import { loadOps, startSync } from './lib/sync'
import { startMesh } from './lib/mesh'
import { startRelay } from './lib/relay'
import { sb, rpc } from './lib/cloud'
import { go, Btn, Icon, useRoute } from './ui/bits'
import { Home } from './views/Home'
import Atlas from './views/Atlas'
import { TopicView } from './views/Topic'
import { IdeaView } from './views/Idea'
import { You, PersonView } from './views/You'
import Nearby from './views/Nearby'
import { Sheets } from './views/Sheets'
import { NEARBY, slug } from './lib/words'
import type { Topic } from './lib/types'
import font400 from '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-400-normal.woff2?url'
import font700 from '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-normal.woff2?url'
export { sb }
let init: Promise<void> | undefined
export function boot() {
  return init ??= (async () => {
    await Promise.allSettled([hydrate(), loadKey(), loadOps()])
    set({ ready: true })
    startSync(); startMesh(); void startRelay()
  })()
}
export async function topics() {
  await boot()
  return Object.values(get().topics).filter(t => t.key !== NEARBY).sort((a,b) => a.title.localeCompare(b.title)).map(({key,title}) => ({key,title}))
}
export async function createLinkedTopic(title: string) {
  await boot()
  const key=slug(title).replace(/-+$/,'')
  if(!key||title.trim().length>80)throw new Error('Enter a valid topic name.')
  const topic=await rpc<Topic>('alive_start_topic',{p:{key,title:title.trim(),description:'',field:'other'}})
  if(!topic?.key)throw new Error('The topic could not be created.')
  set(s=>({topics:{...s.topics,[topic.key]:topic}}))
  return {key:topic.key,title:topic.title}
}
export function hide() { openSheet(null);root?.unmount();root=undefined;shadow?.replaceChildren(document.createElement('slot')) }
export function syncTheme(theme: 'dark' | 'light') { if (get().prefs.theme !== theme) setPrefs({theme}) }
let root: Root | undefined, shadow: ShadowRoot | undefined
export async function mount(host: HTMLElement) {
  await boot()
  if (root) return
  shadow = host.shadowRoot ?? host.attachShadow({mode:'open'});shadow.replaceChildren()
  const style = document.createElement('style')
  style.textContent = css.replaceAll(':root', ':host').replace(/:host(\[[^\]]+\](?:\[[^\]]+\])*)/g, ':host($1)').replace(/^html\s*\{/gm, ':host {').replace(/^body\s*\{/gm, ':host {').replace(/\[data-(kb|calm)\]/g, ':host([data-$1])') + `
    @font-face {font-family:'Atkinson Hyperlegible';src:url(${font400}) format('woff2');font-weight:400}
    @font-face {font-family:'Atkinson Hyperlegible';src:url(${font700}) format('woff2');font-weight:700}
    :host {display:block;position:absolute;inset:0;overflow:hidden;--sb:env(safe-area-inset-bottom,0px);}
    .app {position:absolute;inset:0;height:auto;transform:none}
    .stage {padding-bottom:calc(var(--sb) + 78px)}
    .atlasbar {padding-top:calc(var(--st) + 10px)}
    .atlas .card,.atlas .legend {bottom:12px}
    .view {padding-bottom:30px}
    .topic .compose {bottom:0} .topic .talk {padding-bottom:20px} .topic .compose {padding-bottom:8px}
    .embedded-tools {position:relative;z-index:5;display:flex;gap:6px;justify-content:space-between;align-items:center;padding:calc(var(--st) + 8px) 12px 0}
    .embedded-tools strong {font-size:1.05rem;letter-spacing:-.045em;white-space:nowrap} .embedded-tools .btnrow{gap:2px;flex-wrap:nowrap}
    .embedded-tools .btn {min-height:44px;padding:5px 10px;font-size:.82rem}
    .embedded-tools + main {--st:0px}
    .net {padding:6px 12px}
    .sheet {z-index:100}
    .toasts {z-index:110}
    @media(max-width:359px){.embedded-tools {gap:3px}.embedded-tools .btn {padding-inline:6px}}
  `
  const container = document.createElement('div'); container.id='atlas-root'; container.style.cssText='position:absolute;inset:0'
  shadow.append(style,container); root=createRoot(container); root.render(<Embedded host={host}/>)
}
function Embedded({host}:{host:HTMLElement}) {
  const route=useRoute(), [path]=route.split('?'), [,a='',b='',c='']=path.split('/').map(x=>{try{return decodeURIComponent(x)}catch{return x}})
  const prefs=useStore(s=>s.prefs), cloud=useStore(s=>s.cloud), ops=useStore(s=>s.ops.length), toast=useStore(s=>s.toast)
  const box=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const theme=prefs.theme==='auto' ? (matchMedia('(prefers-color-scheme:light)').matches?'light':'dark') : prefs.theme
    host.dataset.theme=theme; host.toggleAttribute('data-easy',prefs.easyFont);host.toggleAttribute('data-contrast',prefs.contrast);host.toggleAttribute('data-calm',prefs.calm)
    host.style.fontSize=prefs.text+'%'; host.dispatchEvent(new CustomEvent('atlas-theme',{detail:theme,bubbles:true}))
    dispatchEvent(new Event('alive-look'))
  },[prefs,host])
  useEffect(()=>{const b=box.current;if(!b?.showPopover)return;try{if(b.matches(':popover-open'))b.hidePopover();if(toast)b.showPopover()}catch{}},[toast])
  useEffect(()=>{const v=visualViewport;const f=()=>{host.style.setProperty('--vh', (v?.height??innerHeight)+'px');host.toggleAttribute('data-kb',!!v&&innerHeight-v.height>120)};f();v?.addEventListener('resize',f);return()=>v?.removeEventListener('resize',f)},[host])
  return <div className={'app'+(a==='t'||a==='i'?' deep':'')}><div className="stage">
    <header className="embedded-tools"><strong>alive / explore</strong><div className="btnrow">
      <Btn look="bare" icon="atlas" onClick={()=>go('/atlas')}>Atlas</Btn>
      <Btn look="bare" onClick={()=>{location.hash='#/posts'}}>Posts</Btn>
      <Btn look="bare" icon="plus" aria-label="New Atlas topic" onClick={()=>openSheet({name:'create'})}/ >
      <Btn look="bare" icon="gear" aria-label="Atlas settings" onClick={()=>go('/you')}/>
    </div></header>
    {cloud !== 'ok' && cloud !== 'checking' && <div className="net" role="status"><Icon n="clock" s={16}/><span>{cloud==='offline'?'Offline':'Cloud isn’t answering'}. {ops?ops+' items saved to send later.':'Your Atlas is still available.'}</span><a href="#/nearby">Nearby</a></div>}
    <main key={a+'/'+b} tabIndex={-1}>
     {a==='t'&&b?<TopicView k={b} tab={c}/>:a==='i'?<IdeaView id={b}/>:a==='p'?<PersonView handle={b}/>:a==='nearby'?<Nearby/>:a==='join'?<Nearby code={path.slice(6)}/>:a==='you'?<You/>:a==='search'?<Home searching/>:<Atlas focus={a==='atlas'?b:''}/>}
    </main></div><Sheets/><div ref={box} popover="manual" className="toasts" role="status" aria-live="polite">{toast&&<div className="toast" key={toast.n}>{toast.text}</div>}</div></div>
}
