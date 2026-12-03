import type { Weapon } from './journal'
import { frequency } from './score'
import type { Color, Tone } from './synth'

type Utility = 'tap' | 'back' | 'select' | 'depart' | 'pauseUI' | 'resumeUI' | 'claim' | 'equip' | 'vanguard' | 'pursuit' | 'watchWard' |
  'hit' | 'critical' | 'hurt' | 'shield' | 'block' | 'upgrade' | 'wave' | 'boss' | 'defeat' | 'over' |
  'loot' | 'evolve' | 'weather' | 'medal' | 'well' | 'slow' | 'seek' | 'reflect' | 'drain' | 'stereo' |
  'pilotCall' | 'pilotLight' | 'pilotHome' | 'forge' | 'haul' | 'interceptChain' | 'precision' | 'laneSwitch' | 'repairTide' | 'cleanTide' | 'surge' | 'crossfire' | 'overdrive' | 'relay' | 'relayCatch' | 'relayShift' | 'relayFull'
type BossCue = 'bossWarn' | 'bossCast' | 'bossEcho' | 'bossShift' | 'bossSplit'
export type Cue = Weapon | Utility | BossCue | 'enemy' | 'kill'
export type Emit = (tone: Tone, delay?: number, spread?: number) => void
type Gesture = (emit: Emit) => void

function sweep(e: Emit, color: Color, hz: number, end: number, duration: number, level: number,
  delay = 0, cutoff = 3000, spread = 0, attack = .004) {
  e({color,hz,end,duration,level,cutoff,attack},delay,spread)
}
function grain(e: Emit, from: number, to: number, duration: number, level: number, delay = 0) {
  e({color:'noise',hz:0,cutoff:from,close:to,filter:'bandpass',duration,level},delay)
}
function bells(e: Emit, midi: number[], gap: number, level: number, color: Color = 'glass', length = .33) {
  midi.forEach((n,i) => {
    const hz = frequency(n)
    e({color,hz,duration:length,level,attack:.007},i*gap, (i % 2 ? 1 : -1)*.08)
    if (i === midi.length-1)
      e({color:'sine',hz:hz*2.71,duration:.09,level:level*.25},i*gap)
  })
}
function impact(e: Emit, hz: number, floor: number, duration: number, grit: number) {
  sweep(e,'bass',hz,floor,duration,.23,0,620)
  grain(e,grit,grit*.24,duration*.78,.23)
}

// Recipes run once per accepted event, never once per sample or pellet.
const weapons: Record<Weapon, Gesture> = {
  shot(e) { sweep(e,'wire',840,355,.105,.10); grain(e,3200,1050,.043,.09) },
  satellite(e) { sweep(e,'glass',640,320,.12,.084); sweep(e,'sine',960,470,.095,.053,.017) },
  split(e) { sweep(e,'wire',800,395,.11,.085,0,2800,-.14); sweep(e,'wire',1060,517,.11,.078,.022,3200,.14) },
  prism(e) { bells(e,[83,90,87],.019,.083,'marimba',.12); grain(e,2800,5500,.13,.09) },
  pierce(e) { sweep(e,'reed',1380,270,.18,.11,0,3700); grain(e,5400,810,.096,.11) },
  return(e) { sweep(e,'wire',265,1190,.19,.12,0,3500,0,.022); sweep(e,'sine',540,1650,.13,.065,.05) },
  echo(e) { sweep(e,'wire',780,345,.095,.10); sweep(e,'wire',720,310,.105,.072,.075,2500,.18) },
  drone(e) { sweep(e,'reed',285,570,.078,.103,0,1950); sweep(e,'reed',445,295,.073,.084,.041) },
  hive(e) { sweep(e,'reed',350,730,.11,.1,0,2250,-.22); sweep(e,'wire',760,390,.13,.098,.035,2600,.22) },
  contact(e) { impact(e,235,83,.105,1610) },
  blade(e) { grain(e,820,4600,.19,.21); sweep(e,'wire',970,612,.15,.085,.025) },
  razor(e) { grain(e,3900,1050,.22,.22); [0,.047,.094].forEach((t,i)=>sweep(e,'glass',1620-i*210,620,.11,.087,t)) },
  blast(e) { impact(e,180,47,.25,2400) },
  quake(e) { impact(e,116,35,.42,820); sweep(e,'bow',154,59,.31,.10,.045,620) },
  arc(e) { grain(e,4500,880,.095,.23); sweep(e,'wire',1590,380,.071,.12); grain(e,3300,1500,.063,.13,.066) },
  storm(e) { grain(e,5200,600,.19,.25); sweep(e,'wire',1740,470,.09,.14,0,4100,-.2); sweep(e,'wire',970,170,.13,.12,.07,3100,.2) },
  wake(e) { grain(e,460,2350,.32,.18); sweep(e,'veil',215,510,.29,.16,0,1600,0,.026) },
  undertow(e) { sweep(e,'glass',1190,420,.37,.12); grain(e,3100,390,.39,.2); bells(e,[76,71],.08,.09) },
  burst(e) { impact(e,204,38,.72,3400); sweep(e,'veil',185,735,.45,.18,.035,2200,0,.04); bells(e,[62,69,76,81],.057,.13) },
  counter(e) { sweep(e,'wire',420,1010,.24,.14,0,2600); grain(e,1100,4100,.22,.13); bells(e,[73,80,85],.038,.105,'glass',.21) },
  riposte(e) { sweep(e,'glass',1080,470,.13,.12); grain(e,2300,820,.085,.1) },
  nova(e) { impact(e,240,34,.81,4100); sweep(e,'brass',156,520,.63,.19,.03,2400,0,.06); bells(e,[62,74,81,86],.08,.15) },
  ember(e) { impact(e,139,44,.53,1600); grain(e,3200,600,.37,.12,.08); bells(e,[74,69],.04,.075,'wire') },
  fuse(e) { grain(e,4800,570,.26,.26); sweep(e,'bass',198,51,.26,.19,.02,790) },
}
const utility: Record<Utility,Gesture> = {
  vanguard(e) { sweep(e,'wire',355,1450,.095,.15); sweep(e,'glass',1420,730,.17,.12,.04) },
  pursuit(e) { bells(e,[67,74,79],.038,.18,'glass',.16) },
  watchWard(e) { sweep(e,'veil',185,420,.16,.18); sweep(e,'glass',790,540,.14,.09,.035) },
  stereo(e) { weapons.pierce((tone,t=0)=>e(tone,t,-.84)); weapons.return((tone,t=0)=>e(tone,.31+t,.84)) },
  tap(e) { grain(e,1800,1040,.035,.105); sweep(e,'felt',520,691,.095,.105) },
  back(e) { bells(e,[72,65],.038,.103,'felt',.15) },
  select(e) { bells(e,[67,74],.028,.10,'marimba',.16) },
  depart(e) { sweep(e,'veil',155,311,.36,.15,0,1200,0,.035); bells(e,[62,69,76],.07,.11,'wire') },
  pauseUI(e) { bells(e,[72,67],.058,.11,'marimba',.21) },
  resumeUI(e) { bells(e,[67,72],.05,.11,'wire',.20) },
  claim(e) { bells(e,[78,85,90],.043,.12,'glass') },
  equip(e) { grain(e,1900,880,.05,.2); bells(e,[64,71,76],.05,.115,'marimba') },
  hit(e) { grain(e,2350,730,.056,.16); sweep(e,'triangle',310,120,.055,.074) },
  critical(e) { grain(e,3400,860,.08,.19); bells(e,[88,83],.022,.10,'wire',.15) },
  hurt(e) { impact(e,210,62,.32,1300); sweep(e,'brass',133,84,.26,.14,.055,950) },
  shield(e) { sweep(e,'glass',635,203,.32,.14); grain(e,3950,820,.18,.17) },
  block(e) { sweep(e,'glass',715,1540,.13,.13); grain(e,2800,1300,.05,.12) },
  interceptChain(e) { bells(e,[73,80,85],.043,.125,'glass',.24) },
  precision(e) { bells(e,[84,91],.035,.09,'glass',.18) },
  laneSwitch(e) { bells(e,[79,86,93],.04,.14,'glass',.18) },
  relay(e) { bells(e,[79,74,67],.055,.13,'marimba',.27); sweep(e,'veil',420,230,.28,.10) },
  relayShift(e) { bells(e,[67,76,81],.045,.12,'marimba',.24); sweep(e,'veil',260,510,.19,.08) },
  relayCatch(e) { sweep(e,'glass',970,610,.16,.11); grain(e,1700,620,.075,.10) },
  relayFull(e) { bells(e,[62,69,74],.055,.23,'glass',.18); sweep(e,'veil',510,280,.24,.09) },
  overdrive(e) { bells(e,[60,67,72,76],.048,.16,'glass',.21) },
  repairTide(e) {
    sweep(e,'veil',184,368,.37,.17,0,1600,0,.032)
    bells(e,[57,64,69],.076,.13,'felt',.42)
  },
  upgrade(e) { bells(e,[62,69,73,80],.07,.135,'felt',.45) },
  cleanTide(e) {
    sweep(e,'veil',196,392,.36,.10,0,1500,0,.032)
    bells(e,[64,71,76,83],.07,.11,'glass',.44)
  },
  wave(e) { bells(e,[62,69,74],.085,.11,'reed',.27) },
  surge(e) {
    grain(e,660,2600,.28,.13)
    sweep(e,'brass',145,246,.32,.14,0,1350,0,.022)
    bells(e,[62,65,69,77],.058,.12,'reed',.24)
  },
  crossfire(e) {
    sweep(e,'bow',270,141,.31,.14,0,1250,-.6,.02)
    sweep(e,'brass',142,286,.35,.13,.12,1700,.6,.02)
    bells(e,[62,68,74],.075,.094,'wire',.24)
  },
  boss(e) { sweep(e,'brass',125,89,.58,.18,0,900,0,.055); sweep(e,'bow',190,133,.52,.15,.18,1030,0,.065) },
  defeat(e) { impact(e,182,47,.47,2400); bells(e,[62,69,76,81],.083,.145,'glass',.52) },
  over(e) { bells(e,[72,67,63,60],.14,.13,'felt',.56) },
  loot(e) { bells(e,[81,88],.045,.09,'marimba',.23) },
  pilotCall(e) { sweep(e,'reed',392,440,.18,.10); sweep(e,'reed',494,494,.26,.09,.21) },
  pilotLight(e) { bells(e,[74,81],.105,.12,'glass') },
  pilotHome(e) { bells(e,[74,78,81,86],.085,.13,'marimba',.42) },
  forge(e) { grain(e,2400,800,.09,.12); bells(e,[69,76,81],.085,.12,'glass',.32) },
  haul(e) { sweep(e,'wire',294,440,.16,.095); bells(e,[69,74,78,85],.074,.12,'marimba',.34) },
  evolve(e) { sweep(e,'bow',174,349,.58,.16,0,1900,0,.05); bells(e,[65,72,77,81,88],.074,.14,'glass',.47) },
  weather(e) { sweep(e,'reed',452,358,.24,.12); sweep(e,'reed',481,405,.26,.12,.20) },
  medal(e) { bells(e,[65,72,77,81,84],.089,.145,'glass',.58); sweep(e,'felt',262,262,.64,.12) },
  well(e) { sweep(e,'bass',245,91,.49,.16,0,900,0,.055); sweep(e,'veil',380,170,.44,.095,.04) },
  slow(e) { sweep(e,'glass',984,302,.53,.105,0,1450,0,.026); grain(e,2250,460,.40,.12) },
  seek(e) { sweep(e,'reed',570,940,.10,.09); sweep(e,'wire',900,480,.10,.074,.043) },
  reflect(e) { bells(e,[85,78,85],.032,.105,'glass',.17) },
  drain(e) { sweep(e,'reed',520,155,.32,.12,0,1250,0,.04); grain(e,950,350,.21,.11) },
}

// Each creature has a material, resonant body, register and call rhythm.
const species: readonly [Color, number, number, number, number][] = [
  ['reed',380,.58,1700,.12], ['glass',850,1.55,3200,.08], ['bass',165,.41,720,.24],
  ['wire',487,1.43,2120,.16], ['marimba',635,.73,3120,.19], ['veil',515,.49,1450,.32],
  ['glass',322,1.63,2560,.22], ['brass',231,.42,3460,.15], ['wire',910,.32,4700,.18],
  ['reed',645,1.27,2400,.29], ['bow',173,1.38,820,.24], ['marimba',739,.81,3040,.095],
]
function creature(e: Emit, kind: number, killed: boolean) {
  const [color,hz,ratio,grit,length] = species[kind] ?? species[0]
  if (killed) {
    grain(e,grit,grit*.41,length*.82,.13)
    sweep(e,color,hz*.84,hz*.52,length,.093,0,grit)
  } else {
    sweep(e,color,hz,hz*ratio,length,.13,0,grit,0,.013)
    if (kind === 2 || kind === 7 || kind === 10) grain(e,grit,grit*.45,length,.20,.035)
    else sweep(e,color,hz*ratio,hz*(kind%2 ? .88 : 1.2),length*.79,.083,length*.47,grit)
  }
}

const bossColors: readonly [Color, number, number][] = [
  ['reed',350,1.52], ['glass',590,1.76], ['brass',133,.54], ['bow',252,1.32],
  ['glass',246,2.39], ['wire',630,.45], ['veil',160,1.87], ['brass',323,1.51],
]
function captain(e: Emit, cue: BossCue, id: number, stage: number) {
  const [color, base, ratio] = bossColors[id] ?? bossColors[0]
  const hz = base*(1+.07*(stage-1))
  if (cue === 'bossWarn') {
    sweep(e,color,hz*.62,hz,.48,.13,0,1800,0,.075)
    grain(e,400,1670,.33,.09,.08)
  } else if (cue === 'bossShift') {
    sweep(e,'brass',hz*.45,hz*.72,.38,.14)
    sweep(e,color,hz,hz*ratio,.4,.13,.13)
  } else if (cue === 'bossSplit') {
    bells(e,[81,88,84],.044,.15,'glass')
    grain(e,3200,450,.21,.22)
  } else {
    const echo = cue === 'bossEcho'
    if (echo && id === 2) {
      sweep(e,'wire',549,225,.15,.11,0,2250,-.15)
      sweep(e,'wire',673,270,.15,.11,.021,2400,.15)
      return
    }
    if (echo && id === 6) {
      grain(e,820,4250,.25,.24)
      sweep(e,'reed',920,1460,.18,.11,.035)
      return
    }
    const pitch = hz*(echo ? .76 : 1)
    sweep(e,color,pitch,pitch*ratio,id === 6 ? .55 : .30,.17,0,2700,0,id===6 ? .05 : .004)
    switch (id) {
      case 0:
        bells(e,stage === 3 ? [81,77,74] : [74,77,81],stage > 1 ? .028 : .054,.085,'reed',.2)
        break
      case 1: bells(e,[84,91,87],.027,.11,'glass',.31); break
      case 2: impact(e,172,48,.39,1700); break
      case 3:
        sweep(e,'reed',363,560,.24,.14,.13)
        if (stage >= 2) bells(e,stage === 2 ? [64,71] : [72,76,79],.049,.085,'glass',.21)
        break
      case 4: sweep(e,'sine',pitch*2.67,pitch*2.64,.65,.14); break
      case 5:
        grain(e,4600,1150,.12,.19)
        if (stage > 1) sweep(e,'wire',810,260,.14,.085,.024)
        break
      case 6: grain(e,360,2800,.49,.24); break
      case 7:
        sweep(e,'wire',pitch*1.5,pitch*.84,.27,.14,.06)
        if (stage >= (echo ? 3 : 2)) bells(e,[70,77,82],.036,.083,'brass',.22)
        break
    }
  }
}
export function effect(name: Cue, e: Emit, detail: number, stage: number) {
  if (name === 'kill' || name === 'enemy') creature(e,detail,name === 'kill')
  else if (name === 'bossCast' || name === 'bossEcho' || name === 'bossWarn' || name === 'bossShift' || name === 'bossSplit')
    captain(e,name,detail,stage)
  else if (Object.hasOwn(weapons,name)) weapons[name as Weapon](e)
  else utility[name as Utility](e)
}
