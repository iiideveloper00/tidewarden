import { RIPOSTE_COLOR, type Game } from './game'
import { CAPTAINS, SPECIES } from './encounters'
import { CORES } from './data'
import { lantern } from './lanterns'
import { CX, CY, H, W, clamp } from './space'
import { type Sprites } from './sprites'
import { voyageName } from './voyages'
import { Seascape } from './seascape'
import { towerKit, Watchtower, type TowerKit } from './watchtower'
import { KEEPERS, SECTORS } from './campaign'
import { drawPilotLights, type PilotView } from './pilot-lights'
import { drawSalvage, type SalvageView } from './salvage'
import { creaturePose, hitExposure } from './creature-art'
import { drawRelay, type RelayLight } from './relay'
import { BREACH_WINDOW, drawCounterArc, drawRepairWard, type CounterArc } from './interception'
import { VANGUARD_GOLD, traceVanguard } from './shot-art'

// Fifteen state samples per second, plus room for both ends of a partial interval.
const interval = 1/15, capacity = 153
const kinds = [...SPECIES.map(s=>s.art), ...CAPTAINS.map((_,i)=>'boss'+i),
  ...CORES.map((_,i)=>'core'+i),'drone','chest','repair','tide']
const coreOffset = SPECIES.length+CAPTAINS.length
const drone = coreOffset+CORES.length
interface Frame {
  time:number; hp:number; wave:number; kills:number; combo:number; boss:number; bossHp:number
  aimX:number; aimY:number; aiming:boolean; tide:number; burst:number; finish:number; fx:number; fy:number
  actors:Int16Array; ids:Int32Array; shots:Int16Array; lines:Int16Array; rings:Int16Array
  warning:number | null
  sector?:number; evolutionMask?:number; looks?:Uint8Array
  pilot?: PilotView
  salvage?: SalvageView
  relay?: RelayLight
  ward?: number
  counter?: CounterArc
  breach?: number
}
const momentNames = { breach: '反潮破綻', boss: '首領擊破', burst: '破潮爆發' } as const
type MomentKind = keyof typeof momentNames
interface Moment { kind: MomentKind; time: number; wave: number; opening?: number }
type Highlight = Clip & { moment: Moment }
export interface Clip { version:1; title:string; savedAt:number; seed:number; sector?:number; kit?:TowerKit; zen:boolean; start:number; end:number; frames:Frame[]; moment?:Moment }
export type VoyageClip = Clip & { highlight?: Highlight }
export function momentName(moment: Moment) { return momentNames[moment.kind] }

const momentPriority = { breach: 1, boss: 2, burst: 3 }
const leadIn = 6, followThrough = 3
function packed(size:number, previous?:Int16Array) {
  if (previous && previous.buffer.byteLength>=size*2) return new Int16Array(previous.buffer,0,size)
  const buffer=new Int16Array(Math.ceil(size/32)*32)
  return buffer.subarray(0,size)
}
function sample(g:Game, previous?:Frame): Frame {
  const boss = g.boss
  const twin = boss?.alive && boss.boss===7 && boss.age>1.6
  const actorSize = g.enemies.items.length+g.cores.length+g.drones.length+g.drops.items.length+(g.sea?.lights.length ?? 0)+(twin ? 1 : 0)
  const actors = packed(actorSize*5,previous?.actors)
  const ids = previous && previous.ids.buffer.byteLength>=actorSize*4 ? new Int32Array(previous.ids.buffer,0,actorSize) : new Int32Array(actorSize)
  const looks = previous?.looks && previous.looks.buffer.byteLength>=actorSize ?
    new Uint8Array(previous.looks.buffer,0,actorSize) : new Uint8Array(actorSize)
  let n=0
  function actor(id:number,kind:number,x:number,y:number,angle:number,size:number,look=0) {
    looks[n/5]=look
    ids[n/5]=id
    actors[n++]=kind; actors[n++]=Math.round(x); actors[n++]=Math.round(y)
    actors[n++]=Math.round((angle%(Math.PI*2))*100); actors[n++]=Math.round(size)
  }
  for (const e of g.enemies.items) if (e.alive && !e.submerged) {
    const exposure=hitExposure(e.flash,g.save.quietLight ? 0 : g.save.intensity)
    const look=creaturePose(e.age,e.id) | (exposure<<3) | (e.hidden ? 32 : 0)
    actor(e.id,e.boss>=0 ? SPECIES.length+e.boss : e.kind,e.x,e.y,e.boss>=0 && e.boss!==2 ? Math.sin(e.age)*.1 : e.angle,e.boss>=0 ? 62 : e.r*3,look)
  }
  if (twin) actor(-201,SPECIES.length+7,boss.anchorX,boss.anchorY,-boss.age*.2,40)
  for (const p of g.drops.items) if (p.alive) actor(0,drone+({chest:1,repair:2,tide:3}[p.kind]),p.x,p.y,0,p.kind==='chest' ? 31 : 22)
  g.drones.forEach((p,i)=>actor(-101-i,drone,p.x,p.y,g.time*1.6,19))
  for (const p of g.sea?.lights ?? []) actor(p.id,kinds.length+p.hue,p.x,p.y,g.time+p.id,16)
  g.cores.forEach((p,i)=>actor(-1-i,coreOffset+g.skin,p.x,p.y,g.time*.6,24))
  const shots = packed(g.bullets.items.length*5,previous?.shots)
  let s=0
  for (const p of g.bullets.items) if (p.alive) {
    shots[s++]=p.enemy ? 1 : p.weapon === 'riposte' ? 2 : p.vanguard ? 3 : 0
    shots[s++]=Math.round(p.x); shots[s++]=Math.round(p.y)
    shots[s++]=Math.round(p.vx); shots[s++]=Math.round(p.vy)
  }
  const lines = packed(g.bolts.items.length*4,previous?.lines), rings = packed(g.rings.items.length*3,previous?.rings)
  let l=0,r=0
  for (const b of g.bolts.items) { lines[l++]=b.x; lines[l++]=b.y; lines[l++]=b.tx; lines[l++]=b.ty }
  for (const b of g.rings.items) { rings[r++]=b.x; rings[r++]=b.y; rings[r++]=b.r }
  return { time:g.time,hp:Math.ceil(g.hp),wave:g.wave,kills:g.sea?.count ?? g.kills,combo:g.combo,
    boss:boss?.boss ?? -1,bossHp:boss ? boss.hp/boss.max : 0,aiming:g.aiming,
    aimX:CX+Math.cos(g.targetAngle)*g.targetRadius,aimY:CY+Math.sin(g.targetAngle)*g.targetRadius,
    tide:Math.floor(g.tide),burst:g.sea?.call ?? g.burstFlash,finish:g.cinema>0 && g.finisher==='boss' ? g.defeatedBoss : -1,
    fx:g.focusX,fy:g.focusY,actors:actors.subarray(0,n),ids:ids.subarray(0,n/5),shots:shots.subarray(0,s),lines,rings,
    sector:g.visualSector, evolutionMask:g.evolutionMask, looks:looks.subarray(0,n/5),
    relay:g.relay && { ...g.relay },
    ward:g.repairWardTime || undefined,
    counter:g.counterCurrent && g.counterCurrent.until > g.time ? g.counterCurrent : undefined,
    breach:g.bossBreach || undefined,
    pilot:g.pilot && g.pilot.stage !== 'waiting' && g.pilot.farewell < 1 ? {
      first:g.pilot.first, second:g.pilot.second, stage:g.pilot.stage, hold:g.pilot.hold,
      crossing:g.pilot.crossing, farewell:g.pilot.farewell,
    } : undefined,
    salvage:g.salvage?.stage === 'working' ? { kind:g.salvage.kind, stage:g.salvage.stage, progress:g.salvage.progress,
      x:g.salvage.x, y:g.salvage.y, angle:g.salvage.angle, turn:g.salvage.turn, close:g.salvage.close } : undefined,
    warning:g.trial?.barrage && g.barrageIn<1.35 ? g.barrageAngle : null }
}
export class VoyageRecorder {
  private frames:Frame[] = []
  private head = 0
  private next = 0
  private breaches = 0
  private bursts = 0
  private bosses = 0
  private opening?: Moment
  private pending?: Moment
  private highlight?: Highlight
  private protectedFrames = new WeakSet<Frame>()
  capture(g:Game, final=false) {
    if (g.canCounterCurrent) {
      if (g.bossBreaches > this.breaches) this.opening = { kind: 'breach', time: g.time, wave: g.wave }
      const kind = g.breachBursts > this.bursts ? 'burst'
        : g.bosses > this.bosses ? 'boss'
        : g.bossBreaches > this.breaches ? 'breach' : undefined
      this.breaches = g.bossBreaches
      this.bursts = g.breachBursts
      this.bosses = g.bosses
      if (kind && (!this.pending || momentPriority[kind] > momentPriority[this.pending.kind])
        && (!this.highlight || momentPriority[kind] > momentPriority[this.highlight.moment.kind])) {
        const opening = this.opening?.wave === g.wave && g.time - this.opening.time <= leadIn && this.opening.time < g.time
          ? this.opening.time : undefined
        this.pending = { kind, time: g.time, wave: g.wave, opening }
        final = true
      }
    }
    const moment = this.pending
    const closeMoment = moment && (g.phase !== 'battle' || g.time >= moment.time + followThrough)
    this.sampleFrame(g, final || !!closeMoment)
    if (closeMoment) this.saveHighlight(g, moment)
  }
  private sampleFrame(g:Game, final:boolean) {
    if (!final && g.time+1e-7<this.next) return
    const lastIndex = (this.head+capacity-1)%capacity
    const last = this.frames[lastIndex]
    if (last && Math.abs(last.time-g.time)<1e-7) {
      if (final) this.frames[lastIndex]=sample(g,this.protectedFrames.has(last) ? undefined : last)
      return
    }
    const recycled = this.frames[this.head]
    this.frames[this.head]=sample(g,recycled && !this.protectedFrames.has(recycled) ? recycled : undefined)
    this.head=(this.head+1)%capacity
    this.next=g.time+interval
  }
  private clip(g:Game, since:number):Clip {
    const frames = this.frames.slice(this.head).concat(this.frames.slice(0,this.head))
    const start = Math.max(frames[0].time,since)
    const first = frames.findIndex(f=>f.time>=start)
    return {version:1,title:voyageName(g.mode),savedAt:Date.now(),seed:g.seed,sector:g.passage?.sector,
      kit:towerKit(g.talents,g.keeper ? KEEPERS.indexOf(g.keeper) : 0),
      zen:!!g.sea,start,end:g.time,frames:frames.slice(Math.max(0,first-1))}
  }
  private saveHighlight(g:Game, moment:Moment) {
    const clip = this.clip(g,moment.time-leadIn)
    // Keep the excerpt's buffers alive and allocate replacements only when the ring reaches them.
    this.protectedFrames = new WeakSet(clip.frames)
    this.highlight = { ...clip, moment }
    this.pending = undefined
  }
  finish(g:Game):VoyageClip {
    this.capture(g,true)
    if (this.pending) this.saveHighlight(g,this.pending)
    return { ...this.clip(g,g.time-10), highlight:this.highlight }
  }
}

// Store the large binary samples outside the frequently rewritten profile.
function withStore<T>(mode:IDBTransactionMode, work:(store:IDBObjectStore)=>IDBRequest<T>) {
  return new Promise<T>((resolve,reject)=>{
    const open = indexedDB.open('tidewarden.clips',1)
    open.onupgradeneeded=()=>open.result.createObjectStore('voyages')
    open.onerror=()=>reject(open.error)
    open.onblocked=()=>reject(new Error('回放資料庫忙碌中'))
    open.onsuccess=()=>{
      const db = open.result
      const tx = db.transaction('voyages',mode)
      const request = work(tx.objectStore('voyages'))
      tx.oncomplete=()=>{ db.close(); resolve(request.result) }
      tx.onabort=tx.onerror=()=>{ db.close(); reject(tx.error) }
    }
  })
}
export async function storeClip(clip:VoyageClip) {
  try { await withStore('readwrite',s=>s.put(clip,'latest')); return true }
  catch { return false }
}
function validClip(c: Clip | undefined): c is Clip {
  return c?.version===1 && Array.isArray(c.frames) && c.frames.length>0 && c.frames.length<=capacity
    && Number.isFinite(c.start) && Number.isFinite(c.end) && c.end>=c.start && c.end-c.start<=10.001
    && c.frames.every(f=>f?.actors instanceof Int16Array && f.ids instanceof Int32Array && f.shots instanceof Int16Array)
}
export async function loadClip():Promise<VoyageClip | undefined> {
  try {
    const c = await withStore('readonly',s=>s.get('latest')) as VoyageClip | undefined
    if (!validClip(c)) return
    const highlight = c.highlight, moment = highlight?.moment
    if (validClip(highlight) && moment && Object.hasOwn(momentNames,moment.kind)
      && moment.time >= highlight.start && moment.time <= highlight.end && Number.isInteger(moment.wave)
      && (moment.opening === undefined || moment.opening >= highlight.start && moment.opening <= moment.time)) return c
    return { ...c, highlight: undefined }
  } catch { /* The live report can still play its in-memory clip. */ }
}

export function playClip(host:HTMLElement, clip:Clip, sprites:Sprites, assist:boolean, quiet=false, low=false) {
  const canvas = host.querySelector('canvas')!, c = canvas.getContext('2d')!
  const seek = host.querySelector<HTMLInputElement>('input')!, stamp = host.querySelector('output')!
  const toggle = host.querySelector<HTMLButtonElement>('[data-playback]')!, rate = host.querySelector<HTMLButtonElement>('[data-rate]')!
  const status = host.querySelector<HTMLElement>('.clip-stats')!
  const review = host.querySelector<HTMLButtonElement>('[data-review]')
  const moment = clip.moment
  const duration=clip.end-clip.start
  let sky:Seascape | undefined
  const tower=new Watchtower(sprites,clip.kit ?? {hull:0,lens:0,keeper:0})
  const nextPositions=new Map<number,number>()
  let cachedFrame=-1
  const reviewStart = moment ? clamp((moment.opening ?? moment.time) - clip.start - 1.8,0,duration) : 0
  let at=reviewStart, speed=moment ? .5 : 1, playing=duration>0, raf=0, previous=0
  seek.max=String(duration)
  if (moment && review) {
    const offset = moment.time - clip.start
    review.setAttribute('aria-label', '重看交鋒，'+momentName(moment)+'位於 '+offset.toFixed(1)+' 秒')
    const timeline = seek.closest('label')
    if (timeline && duration > 0) {
      timeline.classList.add('clip-timeline-marked')
      timeline.style.setProperty('--moment-position', (offset / duration * 100) + '%')
    }
  }
  function draw() {
    const t = clip.start+at
    let index = 0
    while (index+1<clip.frames.length && clip.frames[index+1].time<=t+1e-7) index++
    const f=clip.frames[index], next=clip.frames[Math.min(index+1,clip.frames.length-1)]
    const age=clamp(t-f.time,0,interval), blend=next===f ? 0 : clamp(age/(next.time-f.time),0,1)
    if(cachedFrame!==index) {
      nextPositions.clear()
      for(let i=0;i<next.ids.length;i++) if(next.ids[i]) nextPositions.set(next.ids[i],i*5)
      cachedFrame=index
    }
    const k=canvas.width/W
    c.setTransform(k,0,0,k,0,0)
    const sector=f.sector ?? clip.sector ?? (clip.zen ? 2 : 0)
    if (!sky || sky.sector!==sector) sky=new Seascape(clip.seed,sector)
    let coreX=CX, coreY=CY
    for(let i=0;i<f.ids.length;i++) if(f.ids[i]===-1) {
      coreX=f.actors[i*5+1]; coreY=f.actors[i*5+2]; break
    }
    sky.draw(c,0,0,quiet ? 0 : t,quiet ? 0 : (coreX-CX)*.047,quiet ? 0 : (coreY-CY)*.047,low ? 0 : 1)
    function circle(x:number,y:number,r:number,color:string) {
      c.strokeStyle=color; c.beginPath(); c.arc(x,y,Math.max(0,r),0,Math.PI*2); c.stroke()
    }
    for (const r of [46,100,151]) circle(CX,CY,r,'#3d5c64')
    if(f.warning!==null) {
      const x=CX+Math.cos(f.warning)*172, y=CY+Math.sin(f.warning)*172
      c.setLineDash([5,6]); c.strokeStyle='#ffcb70'; c.beginPath();c.moveTo(x,y);c.lineTo(CX,CY);c.stroke()
      c.setLineDash([]);circle(x,y,11,'#ffcb70')
    }
    tower.draw(c,f.evolutionMask ?? 0,t,Math.atan2(coreY-CY,coreX-CX),quiet)
    drawRepairWard(c, f.ward ?? 0)
    if (f.pilot) drawPilotLights(c,f.pilot,t,quiet,SECTORS[sector].color)
    if (f.salvage) drawSalvage(c, f.salvage)
    if (f.relay) drawRelay(c, f.relay)
    const a=f.actors
    for (let i=0;i<a.length;i+=5) {
      const id=a[i]
      const j=nextPositions.get(f.ids[i/5])
      let x=a[i+1], y=a[i+2]
      if(j!==undefined && next.actors[j]===id) {
        const dx=next.actors[j+1]-x,dy=next.actors[j+2]-y
        if(dx*dx+dy*dy<70**2) { x+=dx*blend; y+=dy*blend }
      }
      if (id>=kinds.length) lantern(c,x,y,id-kinds.length,a[i+3]/100)
      else {
        const look=f.looks?.[i/5] ?? creaturePose(t,f.ids[i/5])
        c.globalAlpha=look & 32 ? .21 : 1
        sprites.draw(c,kinds[id],x,y,a[i+4],a[i+3]/100,-1,0,look & 7,quiet ? 0 : (look>>3)&3)
        c.globalAlpha=1
      }
    }
    const s=f.shots
    for(let side=0;side<4;side++) {
      c.strokeStyle=side === 3 ? VANGUARD_GOLD : side === 2 ? RIPOSTE_COLOR : side ? (assist ? '#ffcb70' : '#ff9aad') : (assist ? '#8edfff' : '#92f3d8')
      c.lineWidth=side === 1 ? 3.5 : 2.3
      c.beginPath()
      for(let i=0;i<s.length;i+=5) if(s[i]===side) {
        const x=s[i+1]+s[i+3]*age,y=s[i+2]+s[i+4]*age
        if (side === 3) traceVanguard(c, x, y, s[i+3], s[i+4])
        else if (side === 2) {
          const dx = s[i+3] * .022, dy = s[i+4] * .022
          c.moveTo(x-dx-dy*.42,y-dy+dx*.42);c.lineTo(x,y);c.lineTo(x-dx+dy*.42,y-dy-dx*.42)
        } else if (assist && side) {
          c.lineWidth=1.5
          c.moveTo(x,y-5);c.lineTo(x+4,y);c.lineTo(x,y+5);c.lineTo(x-4,y);c.closePath()
        } else {
          c.moveTo(x-s[i+3]*.035,y-s[i+4]*.035); c.lineTo(x,y)
        }
      }
      c.stroke()
    }
    c.strokeStyle='#cfbaff'; c.lineWidth=1.6; c.beginPath()
    for(let i=0;i<f.lines.length;i+=4) {c.moveTo(f.lines[i],f.lines[i+1]);c.lineTo(f.lines[i+2],f.lines[i+3])}
    c.stroke()
    if (f.counter) drawCounterArc(c, f.counter, t, quiet)
    for(let i=0;i<f.rings.length;i+=3) circle(f.rings[i],f.rings[i+1],f.rings[i+2],'#f3cd8daa')
    if (f.aiming) {c.setLineDash([4,3]);circle(f.aimX,f.aimY,15,'#c0efdd');c.setLineDash([])}
    if (clip.zen && f.burst>0) circle(a[a.length-4],a[a.length-3],20+68*(1-f.burst/2.4),'#b5e5d1')
    if (f.finish>=0 || f.burst>0 && !clip.zen) {
      c.fillStyle='#f6d898'; c.textAlign='center'; c.font='bold 16px system-ui'
      if(f.finish>=0) circle(f.fx,f.fy,32,'#efd597')
      const breachBurst = moment?.kind === 'burst' && t >= moment.time && t - moment.time < .8
      c.fillText(f.finish>=0 ? CAPTAINS[f.finish].name+' · 擊破' : breachBurst ? '破潮爆發' : '星潮爆發',CX,CY+87)
    }
    if (f.boss>=0) {
      const breach = Math.max(0, (f.breach ?? 0) - age)
      const label = CAPTAINS[f.boss].name + (breach ? ' · 破綻 ' + Math.ceil(breach) + ' 秒' : '')
      c.fillStyle='#e7c99c'; c.textAlign='center'; c.font='bold 15px system-ui'; c.fillText(label,CX,28,246)
      c.fillRect(90,36,220*clamp(f.bossHp,0,1),3)
      if (breach) {
        c.fillStyle='#ffdc8a'
        c.fillRect(90,41,220*breach/BREACH_WINDOW,2)
      }
    }
    if (f.combo>1) {
      c.textAlign='right';c.font='bold 14px system-ui';c.fillStyle='#f3ddac'
      c.fillText(f.combo+' 連擊',W-12,H-17)
    }
    const info=clip.zen ? '拾燈 '+f.kills+' 盞' : '第 '+f.wave+' 波　耐久 '+f.hp+'　擊破 '+f.kills+'　蓄潮 '+f.tide+'%'
    if(status.textContent!==info) status.textContent=info
    stamp.textContent=at.toFixed(1)+' / '+duration.toFixed(1)+' 秒'
    seek.value=String(at)
    toggle.textContent=playing ? '暫停回放' : at>=duration ? '重新播放' : '繼續回放'
  }
  function tick(now:number) {
    if(previous) at=Math.min(duration,at+(now-previous)/1000*speed)
    previous=now
    if(at>=duration) playing=false
    draw()
    if(playing) raf=requestAnimationFrame(tick)
  }
  function stop(){cancelAnimationFrame(raf);playing=false;previous=0;draw()}
  toggle.onclick=()=>{
    if(playing) {stop();return}
    if(at>=duration) at=reviewStart
    playing=true; previous=0; raf=requestAnimationFrame(tick)
  }
  if (review) review.onclick=()=>{
    stop()
    at=reviewStart
    speed=.5
    rate.textContent='慢速 ×0.5'
    playing=duration>0
    draw()
    if(playing) raf=requestAnimationFrame(tick)
  }
  rate.onclick=()=>{speed=speed===1 ? .5 : 1;rate.textContent=speed===1 ? '原速 ×1' : '慢速 ×0.5'}
  seek.oninput=()=>{at=Number(seek.value);stop()}
  function visibility(){if(document.hidden) stop()}
  document.addEventListener('visibilitychange',visibility)
  draw()
  if(playing) raf=requestAnimationFrame(tick)
  return ()=>{cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',visibility)}
}
