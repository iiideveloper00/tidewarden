import './style.css'
import './atlas.css'
import './journal.css'
import './harbor.css'
import './voyages.css'
import './pilot-dock.css'
import './salvage.css'
import './tide-briefing.css'
import { dailyOrders, settleOrders } from './daily-orders'
import { openingBriefing, openingBudget, openingSelection, orderCards, orderSignal, orderStats, tideBriefing } from './tide-briefing'
import { afterwaveText, laneSwitchText, hullDamageText, watchComparison, watchReport, splitRecap, nextWatchFocus, vanguardText } from './watch-report'
import { shelveTide, tideSeed, timedSplit, watchScore, type WatchScore } from './watch-record'
import { deckTide, tideBookMarkup, tideCodeMarkup } from './tide-book'
import { departureStatus, salvageCollection, supplyDock, watchRecap } from './salvage-dock'
import { oathBattleStatus, oathDock, oathSelection } from './oath-dock'
import { FIND_DUST, FIND_ORDER, FINDS } from './salvage'
import { forgeBench, forgeDock, routeFlags } from './pilot-dock'
import { battleMarkup, updateHud, loadoutMarkup, pad, clock, bearingAt } from './battle-hud'
import { draftPreview } from './draft-preview'
import { harborMarkup, sprintDeckLabel, stat, format, compactNumber } from './harbor'
import { bestSprintPlan, boardKey, enterRecord, names, sprintPlanRecord, stopwatch, voyageName, type Entry, type Special } from './voyages'
import { boardMarkup, dockArt, rules, specialDock, specialModes } from './voyage-dock'
import { isSprintKit, isSprintWave, readSprintKit, readSprintPlans, readSprintPractice, SPRINT_KITS, SPRINT_WAVES, sprintDelta, sprintPaceTarget, sprintPracticeKey, sprintPracticeLoadout, storeSprintKit, storeSprintPlan, storeSprintPractice, validSprintPicks, type SprintWave } from './sprint'
import { sprintPlanMarkup, sprintPracticeBrief, sprintReport } from './sprint-dock'
import { VoyageRecorder, playClip, storeClip, loadClip, momentName, type VoyageClip } from './replay'
import { bindConstellation, constellationMarkup } from './constellation'
import { ARCHIVE_SIZE, archiveMarkup, bookMarkup, combatChips, damageChart, drawEngraving, type ArchiveTab, type BookTab } from './logbook'
import { claim, renew, MEDALS, settleJournal, unlockMedals, type Medal, type Period } from './journal'
import { KEEPERS, ROUTE_FLAGS, SECTORS, depthLimit, keeperOpen, nextSector, recordPassage, sectorOpen, type Passage } from './campaign'
import { crewMarkup, depthsMarkup, mapMarkup, routeActions, routeDetails } from './atlas'
import { paintArt, paintChart } from './atlas-art'
import { CORES, cardName, dateKey, daily, FAMILIES, persist, RARITIES, readSave, SAVE_KEY, TALENTS } from './data'
import { CAPTAINS, ROTATION } from './encounters'
import { Soundscape } from './audio'
import type { TrackId } from './score'
import { bindSettings, controlTips, settingsMarkup, syncSettings, updateAudition } from './settings'
import type { Cue } from './cues'
import { CLEAN_TIDE, CLEAN_WAVES, Game, type Voyage } from './game'
import { icon, logo } from './icons'
import { Renderer } from './render'
import { Sprites } from './sprites'
import { bindBattleButtons, bindSteering, steerKey } from './steering'
import { trainingMarkup, train } from './training'
import { DRILLS, drillMarkup, drillsMarkup, runDrill, type Drill } from './drills'
import { drawVoyageCard, cardFile, downloadCard, type CardVoyage } from './voyage-card'

const $ = <T extends Element = HTMLElement>(s: string, parent: ParentNode = document) =>
  parent.querySelector<T>(s)!
const save = readSave(),
  sound = new Soundscape(),
  sprites = new Sprites()
sound.setMuted(save.muted)
sound.setVolumes(save.musicVolume, save.effectsVolume)
// Touching the title artwork can start the harbor score before opening a menu.
const wakeAudio = () => { if (!sound.audioRunning) sound.unlock() }
document.addEventListener('pointerup', wakeAudio, { passive: true })
document.addEventListener('touchend', wakeAudio, { passive: true })
document.addEventListener('keydown', wakeAudio)
let stored = true
let bookTab: BookTab = 'missions', bookPeriod: Period = 'day', medalGroup = '全部'
let archiveTab: ArchiveTab = 'tides'
let starChart: ReturnType<typeof bindConstellation> | undefined
let game: Game | undefined, paint: Renderer | undefined
const draftSections = ['.tide-brief', '.opening-brief', '.oath-dock', '.draft-debrief', '.supply-shop']
let stagedUpgrade: { id: string; level: number } | undefined
let draftView = { scroll: 0, open: [] as string[] }
let mode: Voyage = 'standard',
  page = '',
  paused = false,
  evaluated = false,
  frameId = 0
let selectedCore = save.skin,
  prevTime = 0,
  accumulator = 0,
  hudTick = 0,
  lastHud = ''
let rejoinTime = 0
const PRE_AIM_SECONDS = 1.15
let departureAim = false
let activeDay = dateKey()
let route: Passage = { sector: nextSector(save.campaign), depth: 0 }
let mapScroll = 0, crewFromMap = false, previewKeeper = save.campaign.keeper
let previewDepth = 0
let lesson: ReturnType<typeof train> | undefined
let drillsFrom: 'settings' | 'guide' = 'settings'
let voyageCard: CardVoyage | undefined, preparedCard: File | undefined
let reportView: { eyebrow: string; title: string; html: string; scroll: number; logOpen?: boolean; paceOpen?: boolean } | undefined
let previousWatch: WatchScore | undefined
let watchFromDeck = false
let opener: HTMLButtonElement | undefined
let special: Special = 'rush', shownBoard = 'rush'
let sprintKit = readSprintKit()
let sprintPlan: readonly string[] = []
let sprintReference: Entry | undefined
const sameSprintPlan = (picks: readonly string[]) => sprintReference !== undefined && picks.every((card, i) => card === sprintPlan[i])
const practiceTimes = readSprintPractice()
const sprintPlans = readSprintPlans()
let sprintPlanReturnScroll = 0
let practiceSetup: { wave: SprintWave; picks: string[] } | undefined
let recorder:VoyageRecorder | undefined, lastClip:VoyageClip | undefined, stopReplay:(()=>void) | undefined
let clipTrigger = 'report-clip'
let clipFromBoard = false, boardFromReport = false
const root = $('#app')
root.innerHTML = `<header class="topbar"><div class="top-inner"><div class="identity">${logo}<strong>TIDEWARDEN</strong><span class="identity-divider"></span><span class="terminal-title">守夜終端</span></div>
<div class="tools"><div class="wallet">${icon('gem', 17)}<b data-dust></b><span>星塵</span></div><i></i><button class="iconbtn" data-action="mute" aria-label="靜音"></button><button class="iconbtn" data-action="settings" aria-label="設定">${icon('settings', 19)}</button></div></div></header>
<main id="deck"></main><section id="battle" hidden aria-label="燈塔防線"></section>
<dialog id="dialog" aria-labelledby="dialog-title"><div id="dialog-body"></div></dialog><div id="toast" role="status"></div><div id="medal-toast" role="status" aria-live="polite"></div>`
const deck = $('#deck'),
  battle = $('#battle'),
  dialog = $<HTMLDialogElement>('#dialog'),
  body = $('#dialog-body')
bindBattleButtons(body, () => page === 'upgrade' || page === 'result' || page === 'training')
// Reload under the origin lock so simultaneous voyages and claims share one wallet.
async function editProfile<T>(change: () => T) {
  const edit = () => {
    if (stored) Object.assign(save, readSave())
    const value = change()
    const medals = unlockMedals(save)
    stored = persist(save)
    refreshTools()
    announceMedals(medals)
    return value
  }
  return navigator.locks ? navigator.locks.request(SAVE_KEY, edit) : edit()
}
const comboMedals = MEDALS.filter(m => m.metric === 'combo')
function catalog(g: Game) {
  if (g.sprintPractice !== undefined) return
  const newCombo = g.bestCombo > save.journal.combo && comboMedals.some(m =>
    m.goal <= g.bestCombo && m.goal > save.journal.combo)
  if (!g.discoveries.size && !newCombo) return
  const fresh = [...g.discoveries].filter(id => !save.journal.seen.includes(id))
  g.discoveries.clear()
  if (fresh.length || newCombo) return editProfile(() => {
    if (newCombo) save.journal.combo = Math.max(save.journal.combo,g.bestCombo)
    for (const id of fresh) if (!save.journal.seen.includes(id)) save.journal.seen.push(id)
  })
}
function refreshTools() {
  document.documentElement.dataset.typeSize = save.typeSize
  document.documentElement.classList.toggle('quiet-light', save.quietLight)
  document.documentElement.classList.toggle('color-assist', save.colorAssist)
  document.querySelectorAll<HTMLElement>('[data-dust]').forEach(el => {
    el.title = format(save.dust) + ' 星塵'
    el.textContent = el.closest('.wallet') && save.dust >= 10_000 ? compactNumber.format(save.dust) : format(save.dust)
  })
  const mute = $('[data-action="mute"]')
  mute.innerHTML = icon(save.muted ? 'mute' : 'sound', 19)
  mute.setAttribute('aria-label', save.muted ? '開啟聲音' : '靜音')
  mute.setAttribute('aria-pressed', String(save.muted))
  mute.title = save.muted ? '開啟聲音' : '靜音'
}
function home() {
  deck.hidden = false
  battle.hidden = true
  document.body.classList.remove('playing')
  const day = daily()
  renew(save.journal)
  activeDay = day.key
  deck.innerHTML = harborMarkup(save, stored, day, sprintKit)
  refreshTools()
  drawTiles(deck)
  paintArt(deck)
  nextMedal()
}
function mapPanel(center = false) {
  const log = save.campaign
  const flags = log.flags.reduce((n, mask) => n + ROUTE_FLAGS.filter(f => f.bit & mask).length, 0)
  modal('map', '已通航 ' + log.clears.filter(d => d >= 0).length + '／' + SECTORS.length + '　·　航旗 ' + flags + '／' + (SECTORS.length * ROUTE_FLAGS.length), '星域戰役', mapMarkup(save, route))
  paintChart($('.chart-paper'), log.clears)
  paintArt(body)
  drawTiles(body)
  const scroller = $('.chart-scroll')
  if (center) {
    const node = $<HTMLButtonElement>('.star-node[aria-pressed=true]')
    scroller.scrollTop = node.offsetTop - scroller.clientHeight / 2
  } else scroller.scrollTop = mapScroll
}
function specialPanel(id = special) {
  special = id
  modal('special','漂流燈塔 · 特別航線',names[id],specialDock(id,save,sprintKit))
  dockArt($<HTMLCanvasElement>('.voyage-hero canvas'),id,sprites)
}
function boards(key=shownBoard) {
  shownBoard=key
  modal('boards','本機航海誌','航線排行榜',boardMarkup(key,save))
}
function replay(voyage:VoyageClip, highlight = false) {
  const clip = highlight && voyage.highlight ? voyage.highlight : voyage
  const moment = clip.moment
  const duration = (clip.end-clip.start).toFixed(1)
  modal('replay','航跡記錄 · '+duration+' 秒',moment ? momentName(moment) : '精彩回放',
    `<div class="clip-stage"><canvas width="600" height="930" aria-label="光核、彈道與拖曳目標的航跡回放"></canvas></div>
    <div class="clip-dock"><p class="clip-stats"></p><label>回放進度 <output></output><input type="range" min="0" step="0.0167" aria-label="回放進度"></label>
    ${voyage.highlight ? `<div class="clip-moments">${moment ? '<button class="secondary" data-review>重看交鋒</button>' : ''}<button class="secondary" data-clip-switch>${moment ? '看返航前航跡' : '看關鍵交鋒'}</button></div>` : ''}
    <div><button class="secondary" data-action="back">返回${clipFromBoard?'紀錄':'戰報'}</button><button class="secondary" data-rate>${moment ? '慢速 ×0.5' : '原速 ×1'}</button><button class="primary" data-playback>暫停回放</button></div></div>`)
  stopReplay=playClip(body,clip,sprites,save.colorAssist,save.quietLight || !save.intensity,save.quality==='low')
  body.querySelector('.modal-head .micro')!.textContent=clip.title + (moment ? ' · 第 '+moment.wave+' 波' : ' · 最後 '+duration+' 秒')
  const clipSwitch = body.querySelector<HTMLButtonElement>('[data-clip-switch]')
  if (clipSwitch) clipSwitch.onclick=()=>{
    replay(voyage,!moment)
    body.querySelector<HTMLButtonElement>('[data-clip-switch]')?.focus({ preventScroll:true })
  }
}
function crewPanel(id: number) {
  previewKeeper = id
  modal('keepers', '戰役與無盡守夜共用派任', '守夜人名冊', crewMarkup(save, id))
  paintArt(body)
}
function depthPanel(depth: number) {
  previewDepth = depth
  modal('depths', '逐級累加規則', '深潮等級', depthsMarkup(save, depth))
  if (depth > 0) $('.depth-list li:nth-child(' + depth + ')').scrollIntoView({ block: 'nearest' })
}
function closeCrew() {
  if (crewFromMap) mapPanel()
  else { shut(); home() }
}
function drawTiles(parent: HTMLElement) {
  for (const tile of parent.querySelectorAll<HTMLCanvasElement>('canvas[data-tile]')) {
    sprites.draw(tile.getContext('2d')!, tile.dataset.tile!, tile.width / 2, tile.height / 2, tile.width * 0.92)
  }
}
function archive(tab: ArchiveTab = 'tides') {
  archiveTab = tab
  modal('archive', '守夜觀測誌 · 已登錄 ' + save.journal.seen.length + '／' + ARCHIVE_SIZE, '暗潮圖鑑', archiveMarkup(save,tab))
  drawTiles(body)
}
function recipesPanel() {
  const g = game
  if (!g) return
  const canTrack = g.mode === 'standard'
  const recipes = g.recipes.filter(e => canTrack || g.lv(e.base) || g.lv(e.partner))
  const tracker = canTrack ? `<label class="recipe-track"><strong>指定進化航向</strong><small>${g.resupplied ? '撤回換補後可立即調整牌面，或從下次補給起採用新航向。' : '將下一件所需零件排入本波牌面。黃金進化優先保留。'}</small>
    <select id="recipe-track"><option value="">依現有裝配自動推薦</option>${recipes.filter(e => !g.lv(e.id)).map(e =>
      '<option value="'+e.id+'"'+(e.id === g.trackedRecipe ? ' selected' : '')+'>'+cardName(e.base)+' ＋ '+cardName(e.partner)+'</option>').join('')}</select></label>` : ''
  const damage = (g.baseShotDamage() * g.mainShotShare(g.lv('split'))).toFixed(1)
  const fireRate = (1 / g.shotInterval()).toFixed(2)
  const gear = `<section class="draft-gear"><h3>本局裝配</h3><dl>
    <div><dt>主光核基準火力</dt><dd>${damage} 傷害／發 · ${fireRate} 輪／秒</dd></div>
    <div><dt>塔身耐久</dt><dd>${Math.ceil(g.hp)}／${g.maxHp}</dd></div>
    <div><dt>剩餘護盾</dt><dd>${g.shield} 格</dd></div>
    <div><dt>可用潮汐</dt><dd>${Math.floor(g.tide)}%</dd></div>
    </dl><div class="draft-gear-items">${loadoutMarkup(g)}</div></section>`
  modal('recipes','第 '+pad(g.wave)+' 波補給','裝配與配方', '<div class="folio">'+tracker+gear+'<p class="folio-intro">主武器五級、搭配一級即可在清場後選取進化。</p>'+(recipes.map(e => {
    const known = e.id === g.signature?.id || save.journal.seen.includes('evo/'+e.id)
    return `<article class="archive-recipe"><div class="recipe-head">${icon(e.icon)}<h3>${known ? e.name : '待辨識進化'}</h3><small>${g.lv(e.id) ? '已進化' : '配方'}</small></div><div class="ingredients"><span>${cardName(e.base)} <b>${Math.min(5,g.lv(e.base))}/5</b></span><span>${cardName(e.partner)} <b>${Math.min(1,g.lv(e.partner))}/1</b></span></div></article>`
  }).join('') || '<p class="muted">裝配第一張主武器或搭配裝備後，這裡會出現線索。</p>')+'</div>')
}
function book(tab = bookTab) {
  bookTab = tab
  renew(save.journal)
  modal('book','漂流燈塔 · 守夜手帳', {missions:'港務委託',medals:'成就勳章',career:'生涯統計'}[tab],bookMarkup(save,tab,bookPeriod,medalGroup))
  drawEngraving(body)
}
function modal(name: string, eyebrow: string, title: string, content: string, close = true) {
  const wasOpen = dialog.open, previous = page
  stopReplay?.()
  stopReplay=undefined
  if (previous === 'settings' && name !== 'settings') sound.audition()
  const focused = document.activeElement instanceof HTMLButtonElement ? document.activeElement : undefined
  if (!wasOpen) opener = focused
  const scrollBefore = dialog.scrollTop
  page = name
  starChart = undefined
  dialog.className = name === 'map' ? 'atlas-screen' : name === 'depths' ? 'depth-screen' : ['book','talents','archive'].includes(name) ? 'log-screen ' + name + '-screen' : name === 'result' ? 'report-screen sheet' : name === 'training' ? 'training-screen' : name === 'share' || name === 'replay' ? 'share-screen' : 'sheet'
  dialog.dataset.page = name
  const bottomBack = close && !['map','depths','share','replay','drills'].includes(name) && !(name === 'guide' && game)
  const backLabel = name === 'sprint-plan' || name === 'sprint-practice' ? (game ? '返回戰報' : '返回疾潮短航') : name==='boards' ? (boardFromReport?'返回戰報':'返回特別航線') : name === 'keepers' && crewFromMap ? '返回星圖' : game?.phase === 'upgrade' ? '返回選卡' : game ? '返回暫停選單' : '返回甲板'
  body.innerHTML = `<div class="modal-head"><div><span class="micro">${eyebrow}</span><h2 id="dialog-title" tabindex="-1">${title}</h2></div>${close ? `<button class="iconbtn" data-action="back" aria-label="返回">${icon('close', 18)}</button>` : ''}</div>${content}${bottomBack ? `<div class="sheet-return"><button data-action="back">${icon('chevron',15)}${backLabel}</button></div>` : ''}`
  if (!dialog.open) dialog.showModal()
  if ($('#medal-toast').parentElement !== dialog) dialog.append($('#medal-toast'), $('#toast'))
  if (previous === name && focused?.dataset.action) {
    const equivalent = Array.from(body.querySelectorAll<HTMLButtonElement>('button')).find(b =>
      b.dataset.action === focused.dataset.action && b.dataset.id === focused.dataset.id)
    equivalent?.focus({ preventScroll:true })
  } else $('#dialog-title').focus({ preventScroll:true })
  dialog.scrollTop = previous === name ? scrollBefore : 0
  if (!save.quietLight && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const entering = previous !== name ? body : body.querySelector('.book-scroll,.folio,.crew-art,.core-preview')
    const anchored = name === 'result'
    const transition = anchored || name === 'replay' || name === 'upgrade' ? [{opacity:.65},{opacity:1}] :
      [{opacity:.65,transform:'translateY(8px)'},{opacity:1,transform:'none'}]
    entering?.animate(transition, { duration:180, easing:'ease-out' })
  }
  if (name === 'result') {
    reportView = { eyebrow,title,html:content,scroll:0 }
    nextMedal()
  }
}
function shut() {
  if (page === 'settings') sound.audition()
  page = ''
  starChart = undefined
  if ($('#medal-toast').parentElement !== root) root.append($('#medal-toast'), $('#toast'))
  if (dialog.open) dialog.close()
}
let toastId = 0
function toast(msg: string) {
  const el = $('#toast')
  el.textContent = msg
  el.classList.add('shown')
  clearTimeout(toastId)
  toastId = window.setTimeout(() => el.classList.remove('shown'), 2300)
}
let tideCodeReturn: { seed: number; scroll: number } | undefined
function tideBook() {
  modal('tide-book', '漂流燈塔 · 無盡守夜', '來潮簿', tideBookMarkup(save))
}
function showTideCode(seed: number) {
  tideCodeReturn = page === 'tide-book' ? { seed, scroll: dialog.scrollTop } : undefined
  rememberReport()
  modal('tide-code', '無盡守夜', '分享這條來潮', tideCodeMarkup(seed))
  $('.sheet-return button').textContent = tideCodeReturn ? '返回來潮簿' : '返回戰報'
}
body.addEventListener('submit', event => {
  const form = event.target
  if (!(form instanceof HTMLFormElement) || !form.matches('.tide-code-form') || game || page !== 'tide-book') return
  event.preventDefault()
  const input = $<HTMLInputElement>('#tide-code-entry')
  const seed = tideSeed(input.value)
  if (seed === undefined) {
    $('#tide-code-error').textContent = '請輸入 TW-1234-ABCD 格式的潮碼。'
    input.setAttribute('aria-invalid', 'true')
    input.focus()
    return
  }
  const rematch = save.tideBook.find(tide => tide.seed === seed)
  launch('standard', { seed, rematch, fromDeck: true })
})
body.addEventListener('input', event => {
  if (event.target instanceof HTMLInputElement && event.target.id === 'tide-code-entry') {
    event.target.removeAttribute('aria-invalid')
    $('#tide-code-error').textContent = ''
  }
})
const medalQueue: Medal[][] = []
let activeMedal: Medal[] | undefined
let medalTimer = 0
let voyageMedals: Medal[] = []
function announceMedals(medals: Medal[]) {
  if (!medals.length) return
  if (game) voyageMedals.push(...medals)
  if (medals.length <= 3) medalQueue.push(...medals.map(m=>[m]))
  else medalQueue.push(medals)
  nextMedal()
}
function nextMedal() {
  if (activeMedal || (game && page !== 'result')) return
  const group = medalQueue.shift()
  if (!group) return
  activeMedal = group
  const medal = group.find(m=>m.skin) ?? group[0]
  const el = $('#medal-toast')
  el.innerHTML = `<i class="seal">${icon(medal.icon,24)}</i><div><small>成就解鎖${group.length>1 ? ' · 共 '+group.length+' 枚' : ''}</small><strong>${medal.title}</strong><span>${medal.skin ? CORES[medal.skin].name+'光核 · ' : ''}星塵 ＋${group.reduce((n,m)=>n+m.dust,0)}</span></div><b class="medal-flare" aria-hidden="true">✦<i></i><i></i><i></i></b>`
  el.className = 'ringing' + (save.intensity===0 ? ' still' : '')
  sound.play('medal')
  medalTimer = window.setTimeout(() => {
    el.className = ''
    activeMedal = undefined
    medalTimer = window.setTimeout(nextMedal, 200)
  }, 3100)
}
function holdMedal() {
  clearTimeout(medalTimer)
  if (!activeMedal) return
  medalQueue.unshift(activeMedal)
  activeMedal = undefined
  $('#medal-toast').className = ''
}
function guide() {
  const rows = [
    [
      'hand',
      '拖曳光核',
      controlTips[save.control] + '可在設定切換操作方式、相對拖曳速度與慣用手。',
    ],
    ['aim', '沿金箭頭攔彈', '金箭頭標出來彈的攔截點。攔下一發後有 4 秒續攔，每湊滿 3 發額外蓄 12% 潮汐。星域與無盡的第三攔還會朝來彈方向打出扇形反潮。'],
    ['bolt', '掃彈取得潮印', '星域與無盡中，精準反潮掃掉後續來彈可存一枚潮印。下一次爆發可多削首領最大耐久的 6% 並回流 12% 潮汐，回護可多補最多 6 點耐久並擴大清彈範圍。潮印可留到下波。'],
    ['bolt', '滿潮如何出手', '面對一般敵群，爆發按鈕會預告能清掉的敵人與敵彈數，包含隱蔽的敵人。首領戰會顯示可削去的首領耐久。回護可修復最多 22 點耐久並清除塔身附近的敵彈。星域與無盡另有 2.5 秒護環，可擋住下一發命中塔身的敵彈。兩招共用滿潮。'],
    ['bolt', '開場戰術', '星域與無盡清場後，可花 20% 潮汐部署突擊或潮幕。有方位預報的增援抵達前，可以先拖曳迎擊。'],
    ['pause', '回場先接舵', '暫停後回到戰場時，可先拖曳瞄準。提示消失後，光核移動，戰鬥及技能接著恢復。'],
    ['aim', '迎潮先手', '戰役與無盡出航時，拖向邊緣箭頭即可蓄先手炮。金色箭頭會保留原來向與剩餘時間。開打後 5 秒內回到這一側，首發會優先追蹤該側射程內的敵人，造成雙倍傷害。'],
    ['aim', '讀懂首領戰況', '反潮打出破綻時，拖向首領一側並進入射程，看到「集火」即可用每輪首發及折潮箭集中追擊。滿潮時，血條上的三角標出爆發擊破線。首領倒下後，繼續看護衛、增援與餘彈，暫停可查看首領招式。'],
    ['time', '同潮競速', '重挑同一來潮時，無盡會沿用記錄中的接戰指令，出航前仍可改選。接戰相同且有清場時間時，戰場會顯示距上次清場還有幾秒，逐波戰報則精確到 0.1 秒。'],
    [
      'layers',
      '每波選擇升級',
      game?.mode==='rush' ? '每席擊破後可選一次升級。挑卡期間停錶，下一席將沿用目前耐久與裝配。' :
        game?.trial ? '本週共五波。清場後可選一次升級，第五波迎戰'+CAPTAINS[game.trial.boss].name+'。' :
        '每波結束可從三張卡中選一張。同類可疊加，不同系統可組合。每五波將遭遇一隻首領。',
    ],
  ]
  if (!game || game.canCounterCurrent) rows.splice(1, 0,
    ['aim', '接彈、留燈與反潮', '金箭頭標出外圈來彈，斷開的小箭頭提示另一側。箭頭加上藍色虛線圈，代表目前彈道經過仍會亮著的留燈，可以先照顧另一邊。攔到兩發後，虛線扇面預估第三攔的反潮方向，首領在扇內時會被圈起。'],
    ['aim', '折潮箭與餘潮', '外圈精準攔截多蓄 3%，並存一發折潮箭，最多兩發，各保留四秒。箭形變成虛線代表剩一秒。折潮箭在首領破綻內造成傷害可多爭取 0.45 秒，剩餘時間最多三秒。光核攔彈、三連攔及滿燈的溢出潮汐全額存為餘潮，上限 18%。爆發與回護會補回餘潮。'])
  if (!game || game.mode === 'standard' || game.passage) rows.splice(2, 0,
    ['aim', '換線精準攔截', '星域戰役與無盡守夜中，精準接彈後 4 秒內從相隔至少 60° 的方向再精準接彈，可多蓄 4% 潮汐。帶短線的紫箭頭標出能接成換線的彈道。接到後就能繼續換線。'])
  if (!game || game.canCounterCurrent) rows.splice(3, 0,
    ['shield', '近塔急彈', '粉色圈標出一秒內即將打中塔身的內圈敵彈。可迅速往來向收近光核攔下，或依潮汐與耐久決定是否出手救塔。'])
  if (!game || game.canCounterCurrent) rows.splice(2, 0, ['bolt', '滿潮與首領斬殺線', '反潮打開破綻後，爆發按鈕會顯示還差多少潮汐。滿潮時，破潮爆發額外削去首領最大耐久的 8%。血條上的小三角標出可擊破的耐久線，按鈕轉金即可收尾。返航後可在戰報慢速重看關鍵交鋒。'])
  if (!game || game.canCounterCurrent) rows.splice(3, 0, ['shield', '收尾攔彈與燈船', '清場後，金色箭頭會指向仍可能打中塔的餘彈，底部顯示方向和倒數。用光核精準攔下餘彈且收尾期間塔身無新增損傷，可存最多 4% 餘潮，並帶一發折潮箭接戰。開打後 6 秒內主炮開火即可射出。清場時仍在路上的燈船最多再等 3.2 秒。'])
  if (!game || game.canCounterCurrent) rows.push(
    ['shield', '塔身告急時回護', '耐久剩 25% 或以下時，每波可用 80% 至未滿 100% 的潮汐緊急回護一次。仍可清除塔身附近敵彈並展開護環。受傷時塔旁的粉色箭頭會指出來向，整備和戰報會列出塔損來源。'],
    ['flag', '留燈與移燈', '花 30% 蓄潮把燈放在光核位置。每波可放一盞，持續 5 秒，擋滿 3 發便回潮 12%。光核移到燈圈外後，可點「移燈續亮」免費搬動一次，保留攔彈容量並延長 1.5 秒，剩餘時間最多 5 秒。戰役與無盡中，光核旁的藍色點圈和按鈕會預估現有敵彈能接幾發。到期或清場時，接一至兩發每發回潮 3%；接滿三發會再裝填一支折潮箭，下次主炮鎖敵時射出。引力潮象中暫停落點預報。'],
    ['bolt', '雙線合防', '星域戰役與無盡守夜中，留燈攔下撞塔來彈後會出現 4 秒合防倒數。沿藍色雙菱形提示換線，用光核在外圈精準攔截另一路，就能啟動 3 秒超頻。每波可成功一次。'],
    ['aim', '外圈截鋒', '星域戰役與無盡守夜中，待首批暗潮抵達後，循邊緣箭頭把光核帶往下一批來向的外圈。箭頭變金時站好位置，待金框先鋒入場，4 秒內擊破可蓄 8% 潮汐，溢出存入餘潮。星潮爆發擊破金框先鋒時不發截鋒獎勵，每波可領一次。'],
    ['shield', '預護', '回護尚無法施放、燈塔沒有護盾或潮幕，且有即將撞塔的敵彈時，回護鍵會亮起預護。花 25% 潮汐張開短暫護層，擋一發撞塔敵彈。星域戰役與無盡守夜每波可施放一次。'],
    ['bolt', '接力與超頻', '清空當前敵群且還有增援時，連擊最多暫停 1.25 秒，可先換邊迎敵。每累積 8 連擊，主光核射速提升 30%，持續 3 秒。精準攔彈可延長仍在計時的連擊 0.7 秒。'],
    ['wave', '看增援換邊', '戰場邊緣的箭頭和讀秒會預告下一批第一隻敵人的來向。藍色單箭頭是一般增援，紫色雙箭頭是裂潮。'],
    ['aim', '掃尾接連擊', '剩 1–3 隻時，準星會指向距光核最近的可見敵人。虛線代表要靠近，實線代表已在主炮射程內。掃尾與增援空檔共用每次擊破最多 1.25 秒的連擊寬限。'],
  )
  if (!game || game.mode === 'standard') rows.push(['archive', '無盡打撈', '每五波的第二、四波有打撈訊號。在上一波補給點「接單」，再裝配並出航。接住信筒、切開繩網或伴游採光，每件藏品給一張換補券和八星塵。換補時可挑光束、星域或守備。'])
  if (!game || game.mode === 'standard') rows.push(['wave', '急潮與裂潮', '補給有接戰機會時，從「出航指令」擇一接戰。急潮加快增援，裂潮從兩側輪攻，可循紫色雙箭頭換邊。清場時，無損或精準攔截達標都能領取額外星塵。急潮需攔 1 發，裂潮需攔 2 發。再點一次可取消接戰。'])
  if (!game || game.passage) rows.push(['flag', '替燈船引航', '戰役第一、三波有船求援。把主光核依序停在①和②的燈圈，每救回一艘可取得一枚燈芯。波間可用燈芯精鍛派任武器，再從三張卡選一張。'])
  if (!game || game.earnsCleanTide) rows.push(['shield', '連守蓄潮', '戰役與無盡中，每連續 '+CLEAN_WAVES+' 波無損清場，補給時最多額外蓄 '+CLEAN_TIDE+'% 潮汐。護盾擋下的傷害仍算無損。'])
  if (!game || game.mode === 'sprint') rows.push(['time', '疾潮短航', '三波全清才入榜。安排補給可查看九組正式紀錄。帶有紀錄的補給出航會追同組時間；改卡後改追配裝榜。前兩波顯示燈牌配速，斬冠顯示實際燈牌期限。'])
  modal(
    'guide',
    '漂流燈塔',
    '操作指南',
    `${!game || game.canCounterCurrent ? '<button class="practice-entry" data-action="drills">'+icon('aim',22)+'守夜演練'+icon('chevron',16)+'</button>' : ''}
    <div class="guide-list">${rows.map(([ic, t, d]) => `<div>${icon(ic, 24)}<article><h3>${t}</h3><p>${d}</p></article></div>`).join('')}</div><button class="primary wide" data-action="${game ? 'back' : 'map'}">${icon(game ? 'check' : 'branch', 16)}${game ? '回到暫停選單' : '前往戰役星圖'}</button>`,
  )
}
function dailyPanel() {
  const day = daily()
  modal(
    'daily',
    '每日換發',
    '每日挑戰',
    `<div class="feature-banner daily"><img src="/art/daily.png" alt=""><div><small>${day.key.replaceAll('-', ' / ')}</small><h3>${day.name}</h3></div></div><p class="lead">${day.text}</p><div class="panel-line"><span>今日最佳抵達</span><b>${save.dailyKey === day.key ? save.dailyBest : 0} 波</b></div>${orderCards(day.key, save.records.dailyOrders[day.key] ?? 0)}<p class="muted">採標準光核數值。同日同配裝的補給可重現。每項獎金一天入帳一次，可分多局完成。</p><button class="primary wide" data-action="daily-start">${icon('play', 16)}進入今日挑戰</button>`,
  )
}
function refreshTalentCount() {
  const subtitle = body.querySelector('.modal-head .micro')
  if (subtitle) subtitle.textContent = '戰役與無盡守夜 · '+Object.values(save.talents).filter(Boolean).length+'／'+TALENTS.length+' 星點'
}
function talents() {
  modal('talents','戰役與無盡守夜 · '+Object.values(save.talents).filter(Boolean).length+'／'+TALENTS.length+' 星點','天賦星圖',constellationMarkup(save))
  starChart = bindConstellation(body,save,()=>sound.play('select'))
}
function corePanel() {
  const current = CORES[selectedCore],
    owned = save.skins.includes(selectedCore)
  modal(
    'cores',
    '光核外型與裝配',
    '光核工坊',
    `<div class="core-preview" style="--glow:${current.color}"><div class="orbit-line"></div><canvas class="core-display" width="160" height="160"></canvas></div>
    <div class="skin-heading"><div><small>光核 ／ ${pad(selectedCore + 1)}</small><h3>${current.name}</h3></div><b class="currency">${icon('gem', 15)} ${save.dust}</b></div><p class="muted">${current.desc}</p>
    <div class="skin-tabs">${CORES.map((s, i) => `<button data-action="pick-core" data-id="${i}" class="${i === selectedCore ? 'selected' : ''}" style="--glow:${s.color}">${icon('crystal', 19)}${s.name}</button>`).join('')}</div>
    <button class="primary wide" data-action="equip" ${selectedCore === save.skin || (!owned && (current.medal || save.dust < current.cost)) ? 'disabled' : ''}>${icon(owned ? 'check' : 'gem', 16)}${selectedCore === save.skin ? '已裝配' : owned ? '裝配光核' : current.medal ? '成就限定 · ' + current.medal : '以 ' + current.cost + ' 星塵解鎖'}${!owned && save.dust < current.cost ? ' · 星塵不足' : ''}</button>`,
  )
  const c = $<HTMLCanvasElement>('.core-display').getContext('2d')!
  sprites.draw(c, 'core' + selectedCore, 80, 80, 112)
}
function settings() {
  modal('settings', '守夜終端', '終端設定', settingsMarkup(save, sound.trackId))
  bindSettings(body, save, sound, editProfile, () => {
    battle.dataset.hand = save.hand
    if (!save.haptics) game?.haptics.cancel()
    paint?.draw()
  })
}
function pause() {
  if (!game || evaluated || game.phase !== 'battle') return
  paused = true
  cancelAnimationFrame(frameId)
  resetTouch()
  showRejoin(false)
  game.haptics.cancel()
  sound.setScene('pause')
  const practice = game.sprintPractice !== undefined
  const captain = game.boss?.alive ? CAPTAINS[game.boss.boss] : undefined
  modal(
    'pause',
    practice ? '短航演練 · ' + SPRINT_KITS[game.sprintKit].name : game.keeper ? game.keeper.role + ' · ' + game.keeper.name : '標準配裝',
    '守夜暫停',
    `<div class="panel-line"><span>${voyageName(mode)}</span><b>${game.sea ? '拾燈 '+game.sea.count+' 盞' : '第 '+pad(game.wave)+' 波'} · ${clock(game.time)}</b></div>
    ${captain ? '<div class="pause-captain"><strong>'+captain.name+' · '+captain.stages[game.boss!.stage - 1]+'</strong><p>'+captain.tip+'</p></div>' : ''}
    ${game.trial ? '<p class="muted">'+game.trial.name+'　'+rules(game.trial).map(([name])=>name).join('、')+'</p>' : ''}
    ${game.dailyKey ? '<details class="tide-brief"><summary>今日值勤進度</summary>'+orderCards(game.dailyKey, save.records.dailyOrders[game.dailyKey] ?? 0, orderStats(game))+'</details>' : ''}
    ${game.weather ? '<p class="muted">' + game.weather.sector.weather + '　' + game.weather.sector.tip + '</p>' : ''}
    ${game.oath ? '<p class="pause-order">'+oathBattleStatus(game)+'</p>' : ''}
    ${game.surgeSeal ? '<p class="pause-order">潮印就緒 · 爆發加傷並回潮，回護增加修復與清彈範圍。</p>' : ''}
    ${game.relay ? '<p class="pause-order">留燈 · 還可擋 '+game.relay.capacity+' 發 · '+Math.ceil(game.relay.remaining)+' 秒 · '+(game.relayShifted ? '已移燈' : '可移一次')+'</p>' : ''}
    ${game.relayLinkTime ? '<p class="pause-order">雙線合防 · '+Math.ceil(game.relayLinkTime)+' 秒內沿雙菱形提示換線，精準攔截可啟動超頻。</p>' : ''}
    ${game.salvage?.stage === 'working' ? '<p class="pause-order">'+FINDS[game.salvage.kind].name+' · '+FINDS[game.salvage.kind].hint+'</p>' : ''}
    ${game.sea ? '' : `<details class="pause-gear"><summary>本局裝配與戰況</summary><p>擊破 ${format(game.kills)}　·　護盾 ${game.shield} 格　·　最高連擊 ×${game.bestCombo}</p>${game.mode === 'standard' ? '<p>本局最長無損 '+game.bestClean+' 波 · 打撈 '+game.findsTotal+' 件 · 換補券 '+game.vouchers+' 張</p>' : ''}${game.passage ? '<p>燈船入港 '+game.escorted+'／2　·　待用燈芯 '+game.wicks+'</p>' : ''}<div>${loadoutMarkup(game)}</div></details>`}
    <div class="stack"><button class="primary" data-action="resume">${icon('play', 16)}繼續守夜</button>${practice ? '<button class="secondary" data-action="sprint-practice-retry">重練這一波</button>' : ''}${game.sea?'':'<button class="secondary" data-action="archive">'+icon('archive',16)+'暗潮圖鑑</button><button class="secondary" data-action="guide">'+icon('book',16)+'操作指南</button>'}<button class="secondary" data-action="settings">${icon('settings', 16)}終端設定</button><button class="quiet" data-action="${practice ? 'sprint-rig' : 'retire'}">${practice ? '返回疾潮短航' : '結算並返航'}</button></div>`,
    false,
  )
}
function readDraftView() {
  return { scroll: dialog.scrollTop, open: draftSections.filter(selector =>
    body.querySelector<HTMLDetailsElement>(selector)?.open) }
}
function restoreDraftView(view: typeof draftView) {
  for (const selector of view.open) {
    const section = body.querySelector<HTMLDetailsElement>(selector)
    if (section) section.open = true
  }
  dialog.scrollTop = view.scroll
}
function updateReserveButtons(g: Game) {
  for (const button of body.querySelectorAll<HTMLButtonElement>('[data-action="reserve-card"]')) {
    const held = button.dataset.id === g.queuedUpgrade
    button.setAttribute('aria-pressed', String(held))
    button.closest('.draft-card-row')?.classList.toggle('reserved', held)
  }
  const status = body.querySelector('.draft-reserve-status')
  if (status) status.textContent = g.queuedUpgrade
    ? '已保留'+cardName(g.queuedUpgrade)+' · 選另一張出航'
    : '點卡片旁的「保留」可留待下波裝配。'
}
function updateDeparture(g: Game) {
  const card = g.offers.find(c => c.id === stagedUpgrade?.id && g.lv(c.id) === stagedUpgrade.level)
  if (!card) stagedUpgrade = undefined
  for (const button of body.querySelectorAll<HTMLButtonElement>('[data-action="choose"]'))
    button.setAttribute('aria-pressed', String(button.dataset.id === card?.id))

  const launch = $<HTMLButtonElement>('#draft-launch')
  launch.disabled = !card
  const next = g.nextThreat
  launch.textContent = card ? '裝配並前往第 ' + next.wave + (g.mode === 'rush' ? ' 席' : ' 波') : '先選一張升級卡'
  const tactic = g.queuedOpening === 'rush' ? '突擊' : g.queuedOpening === 'guard' ? '潮幕' : ''
  const tide = Math.floor(g.tide - (tactic ? g.openingTideCost : 0))
  const reserve = Math.floor(g.tideReserve - (tactic ? g.openingReserveCost : 0))
  const orders = [
    next.order === 'crossfire' ? '裂潮' : next.order === 'rapid' ? '急潮' : '',
    g.takeSignal && g.signalOffer ? FINDS[g.signalOffer].name : '',
    g.queuedOath ? oathSelection(g.queuedOath) : '',
    tactic,
  ].filter(Boolean)
  const kept = !g.queuedUpgrade ? '' : card?.id === g.queuedUpgrade
    ? '出航時取消保留'
    : '保留' + cardName(g.queuedUpgrade)
  const forged = g.forgedPart
  const loadout = card?.name ?? (forged ? forged.name + '已精鍛至 ' + g.lv(forged.id) + ' 級' : '')
  $('#draft-plan').textContent = [loadout, kept].filter(Boolean).join(' · ')
  const spentBurst = g.tide >= 100 && tide < 100
  const forecast = $('#draft-forecast')
  if (g.canCounterCurrent) orders.push('潮汐 ' + tide + '% · 餘潮 ' + reserve + '%')
  if (g.openingArrowReady) orders.push('開場折潮箭 ×1')
  if (spentBurst) orders.push('爆發待補 ' + (100 - tide) + '%')
  const baseline = previousWatch?.splits.find(split => split.wave === next.wave)
  const target = timedSplit(baseline, next.order)
  if (g.mode === 'sprint') {
    const time = g.sprintSplits.at(-1)!
    const matching = sameSprintPlan(g.sprintDraftPicks)
    const mark = (matching ? sprintReference : save.records.boards['sprint/' + g.sprintKit]?.[0])?.splits?.[g.wave - 1]
    const gold = sprintPaceTarget(0, g.wave)!
    orders.unshift(stopwatch(time) + (mark === undefined ? '' : (matching ? ' · 較同補給 ' : ' · 較最佳 ') + sprintDelta(time - mark)),
      gold.name + '配速 · ' + sprintDelta(time - gold.ms))
    if (matching && card && card.id !== sprintPlan[g.wave - 1]) orders.push('改裝後追配裝榜')
    else if (matching) orders.push('下一波同補給基準 ' + stopwatch(sprintReference!.splits![g.wave]))
  }
  if (target !== undefined) orders.push((baseline?.combatMs === undefined ? '全波追速 ' : '清敵追速 ') + (target / 1000).toFixed(1) + ' 秒')
  else if (baseline?.ms !== undefined || baseline?.combatMs !== undefined) orders.push('指令不同 · 暫停追速')
  forecast.classList.toggle('tide-spent', spentBurst)
  forecast.textContent = orders.join(' · ')
}
function upgrades(reforged = false) {
  if (!game) return
  paint?.preparePassage()
  paused = true
  cancelAnimationFrame(frameId)
  resetTouch()
  const g = game
  if (!reforged) {
    const planned = g.mode === 'sprint' ? sprintPlan[g.wave - 1] : undefined
    stagedUpgrade = planned && g.offers.some(card => card.id === planned)
      ? { id: planned, level: g.lv(planned) } : undefined
    const order = previousWatch?.splits.find(split => split.wave === g.wave + 1)?.order
    if (order && !g.isSurgeQueued(order)) g.toggleSurge(order)
  }
  const comparison = splitRecap(g, previousWatch)
  const previousView = page === 'upgrade' ? readDraftView() : undefined
  const trackedPart = g.trackedPart
  const recipe = g.activeRecipe
  let trackLine = ''
  if (recipe) {
    const supply = g.offers.some(c => c.id === trackedPart) ? '本波已供應' : '等候下波補給'
    const remaining = Math.max(0, 5 - g.lv(recipe.base)) + Number(!g.lv(recipe.partner))
    const progress = remaining ? '離進化還差 '+remaining+' 次裝配' : '進化就緒'
    trackLine = `<p class="draft-track-line"><b>${cardName(recipe.base)} ＋ ${cardName(recipe.partner)}</b>
      <span>${supply} · ${progress}</span></p>`
  }
  const duty = g.dailyKey ? orderSignal(g, save.records.dailyOrders[g.dailyKey] ?? 0) : undefined
  const departure = departureStatus(g)
  const reserveChoices = g.reservableUpgrades
  const reserve = reserveChoices.length ? '<p class="draft-reserve-status mode-note" role="status"></p>' : ''
  const readiness = g.canCounterCurrent ? `<dl class="draft-readiness" aria-label="出航狀態">
    <div><dt>耐久</dt><dd>${Math.ceil(g.hp)}／${g.maxHp}</dd><small>${g.waveRecovered > 0 ? '整備 ＋' + Math.ceil(g.waveRecovered) : g.hp >= g.maxHp ? '目前全滿' : '尚缺 ' + Math.ceil(g.maxHp - g.hp)}</small></div>
    <div><dt>潮汐</dt><dd>${Math.floor(g.tide)}%</dd><small>餘潮 ${Math.floor(g.tideReserve)}%</small></div>
    <div><dt>護盾</dt><dd>${g.shield} 格</dd><small>${g.lv('shield') ? '上限 ' + g.lv('shield') + ' 格' : '可藉裝配取得'}</small></div></dl>` : ''
  const damage = hullDamageText(g.hullDamage)
  const entry = g.watchEntries(false).at(-1)
  const combat = entry?.combatSeconds === undefined ? '' : '清敵 '+entry.combatSeconds.toFixed(1)+' 秒'
  const afterwave = [vanguardText(entry), afterwaveText(entry), laneSwitchText(entry)].filter(Boolean).join(' · ')
  const debrief = `<details class="tide-brief draft-debrief"><summary>本波戰況 <b>${g.hullLoss ? '塔損 '+Math.ceil(g.hullLoss) : '無損'} · ${combat || Math.ceil(g.waveTime)+' 秒'}</b></summary>${watchRecap(g)}${afterwave ? '<p class="draft-afterwave">'+afterwave+'</p>' : ''}${damage ? '<p class="draft-damage">'+damage+'</p>' : ''}</details>`
  const draftNote = g.trial?.beam ? '本週僅提供光束升級。' : ''
  const time=g.splits.at(-1), best=save.records.boards.rush?.[0]?.splits?.[g.wave-1]
  const split=time===undefined ? '' : '<div class="personal-line"><span>'+CAPTAINS[ROTATION[g.wave-1]].name+' 已擊破</span><b>'+stopwatch(time)+'</b></div>'+
    (best===undefined ? '' : '<p class="mode-note">'+(time===best?'與個人最佳航次同速。':'比個人最佳航次'+(time<best?'快 ':'慢 ')+stopwatch(Math.abs(time-best))+'。')+'</p>')
  modal(
    'upgrade',
    '第 ' + pad(g.wave) + ' 波　／　防線穩固',
    '選擇升級',
    `${split}<div class="draft-controls"><div class="draft-heading">${tideBriefing(g)}<button data-action="recipes">${icon('book',15)}裝配與配方</button></div>${draftNote ? '<p class="mode-note">'+draftNote+'</p>' : ''}${g.mode === 'sprint' && sprintPlan[g.wave - 1] ? '<p class="mode-note">已預選航次補給，可改選後再確認。</p>' : ''}${trackLine}<div class="upgrade-list ${reforged || save.intensity === 0 ? 'still' : ''}">${g.offers.map((c, i) => {
      const recipe = g.recipes.find(e => e.base === c.id || e.id === c.id)
      const hint = recipe && !g.lv(recipe.id) ? (c.rarity === 'evolved' ? cardName(recipe.base) + ' → ' + recipe.name :
        '進化 ' + Math.min(5, g.lv(recipe.base) + 1) + '／5 · ' + cardName(recipe.partner) + (g.lv(recipe.partner) ? ' ✓' : ' 未裝配')) : ''
      const disabled = reforged ? '' : 'disabled'
      const hold = reserveChoices.includes(c) ? `<button class="reserve-card" data-action="reserve-card" data-id="${c.id}"
        aria-label="保留${c.name}到下波" aria-pressed="false" ${disabled}><span class="reserve-idle">保留</span><span class="reserve-held">已留</span></button>` : ''
      return `<div class="draft-card-row"><button class="card-slot ${c.rarity}" data-action="choose" data-id="${c.id}" aria-pressed="false" ${disabled} style="--delay:${i * 75}ms"><span class="card-turn">
      <span class="card-back" aria-hidden="true">${logo}</span>
      <span class="upgrade"><i class="card-emblem">${icon(c.icon, 29)}</i><span class="card-copy">
      <small><b>${RARITIES[c.rarity]}</b> · ${i === 0 && g.signatureCard?.id === c.id ? '專武補給' : FAMILIES[c.family]}${c.rarity === 'evolved' ? '' : ' · ' + (g.lv(c.id) ? g.lv(c.id) + ' → ' : '') + (g.lv(c.id) + 1) + ' 級'}</small><strong>${c.name}</strong><em class="draft-preview">${draftPreview(g, c)}</em>${hint ? '<span class="recipe-hint">'+hint+'</span>' : ''}${trackedPart === c.id ? '<span class="recipe-hint tracked-part">指定進化零件</span>' : ''}${g.isSuppliedCard(c.id) ? '<span class="recipe-hint supplied-part">本次換入</span>' : ''}
    ${g.isCarriedUpgrade(c) ? '<span class="recipe-hint carried-upgrade">上波保留</span>' : ''}</span>${icon('chevron', 14)}</span></span></button>${hold}</div>`}).join('')}</div>${reserve}
    ${readiness}${departure ? `<button class="draft-orders secondary" data-action="draft-orders">${icon('flag',16)}<span>出航指令</span><b>${departure}</b>${icon('chevron',14)}</button>` : ''}${openingBriefing(g)}${oathDock(g)}
    ${forgeBench(g)}${comparison}${debrief}${duty ? '<p class="mode-note">'+duty.join(' · ')+'</p>' : ''}${supplyDock(g)}<div class="draft-footer"><button class="quiet" data-action="draft-retire">結算並返航</button></div>
    <section class="departure-dock" aria-label="出航確認">${forgeDock(g)}
      <div class="departure-plan" role="status"><strong id="draft-plan"></strong><small id="draft-forecast"></small></div>
      <button class="primary" id="draft-launch" data-action="launch-wave" disabled>先選一張升級卡</button>
    </section></div>`,
    false,
  )
  updateReserveButtons(g)
  updateDeparture(g)
  if (!reforged) {
    // Give the last steering tap a moment to finish before a new card can accept touch.
    const cards = body.querySelectorAll<HTMLButtonElement>('.card-slot, .reserve-card')
    window.setTimeout(() => cards.forEach(card => { card.disabled = false }), 160)
  }
  if (previousView) restoreDraftView(previousView)
}
function confirmDraftReturn() {
  if (page !== 'upgrade' || game?.phase !== 'upgrade') return
  draftView = readDraftView()
  modal('draft-return', '第 '+pad(game.wave)+' 波已清場', '結算這次航行？',
    `<p class="lead">返航會結算已獲得的星塵與航行進度。</p><div class="stack">
      <button class="primary" data-action="back">繼續選卡</button>
      <button class="secondary" data-action="retire">確認結算並返航</button>
    </div>`, false)
}
function showSprintPractice(wave: SprintWave, choices: readonly string[]) {
  const picks = sprintPracticeLoadout(sprintKit, wave, choices)
  const compareOpen = page === 'sprint-practice' && body.querySelector<HTMLDetailsElement>('.sprint-comparison')?.open === true
  practiceSetup = { wave, picks }
  modal('sprint-practice', '疾潮短航 · 單段演練', SPRINT_WAVES[wave - 1].name,
    sprintPracticeBrief(sprintKit, wave, picks, practiceTimes, compareOpen))
}
function finishSprintPractice(g: Game, wave: SprintWave) {
  const key = sprintPracticeKey(g.sprintKit, wave, g.sprintDraftPicks)
  const previous = practiceTimes.get(key)
  const clear = g.phase === 'victory'
  const ms = clear ? g.sprintSplits[0] : Math.round(g.time * 1000)
  const improved = clear && storeSprintPractice(practiceTimes, key, ms)
  const best = practiceTimes.get(key)
  const name = SPRINT_WAVES[wave - 1].name
  modal('result', '短航演練 · ' + SPRINT_KITS[g.sprintKit].name, name + (clear ? '清場' : '演練結束'),
    `<div class="personal-line"><span>${clear ? '清場用時' : '堅守時間'}</span><b>${stopwatch(ms)}</b></div>
    <p class="mode-note">${improved ? '這套裝備的新紀錄' + (previous === undefined ? '' : ' · ' + sprintDelta(ms - previous)) : best === undefined ? SPRINT_WAVES[wave - 1].hint : '這套最佳 ' + stopwatch(best) + (clear ? ' · ' + sprintDelta(ms - best) : '')}</p>
    <div class="dock-pair sprint-actions"><button class="secondary" data-action="sprint-rig">返回短航</button><button class="primary" data-action="sprint-practice-retry">${icon('play', 16)}重練這一波</button></div>
    ${wave > 1 ? `<button class="secondary wide sprint-practice-link" data-action="sprint-practice" data-id="${wave}">調整補給再練</button>` : ''}
    <button class="secondary wide sprint-practice-link" data-action="sprint-full">${wave > 1 ? '帶這套補給跑全程' : '同配裝跑全程'}</button>`, false)
}
async function finish(retired = false) {
  if (!game || evaluated) return
  // Once the last guard falls, a pause during the finale must still award the clear.
  if (retired && game.phase==='battle' && game.finishingPassage) {
    resume()
    return
  }
  evaluated = true
  resetTouch()
  paused = true
  cancelAnimationFrame(frameId)
  sound.setScene('result')
  if (game.sprintPractice !== undefined) {
    finishSprintPractice(game, game.sprintPractice)
    return
  }
  const r = game.result()
  const won = game.phase === 'victory' && !retired
  const voyage = game
  const score = voyage.mode === 'standard' ? watchScore(voyage) : undefined
  const comparison = previousWatch ? watchComparison(score ?? watchScore(voyage), previousWatch, watchFromDeck) : ''
  let newWatchBest = false
  const place = voyageName(mode)
  const sprint = mode === 'sprint'
  const recordKey = sprint ? 'sprint/' + voyage.sprintKit : boardKey(mode,voyage.trial?.key ?? voyage.dailyKey)
  const sprintBest = sprint ? save.records.boards[recordKey]?.[0] : undefined
  let sprintPreviousSegments: readonly number[] | undefined
  let sprintPreviousPlan: Entry | undefined
  const ms = won && (mode === 'rush' || sprint)
    ? (sprint ? voyage.sprintSplits : voyage.splits).at(-1)! : Math.round(r.time*1000)
  const entry = {day:dateKey(),ms,cleared:won,waves:mode==='rush'?r.bosses:r.waves,kills:voyage.sea?.count ?? r.kills,
    ...(won && (mode === 'rush' || sprint) ? {splits:[...(sprint ? voyage.sprintSplits : voyage.splits)]} : {}),
    ...(won && sprint ? { sprintPicks: [...voyage.sprintDraftPicks] } : {})}
  const clip = recorder?.finish(voyage)
  recorder = undefined
  lastClip = clip
  if (clip) void storeClip(clip).then(ok=>{if(!ok && clip===lastClip) toast('此裝置目前僅可在本次開啟期間回放')})
  const notices: string[] = []
  let freshFlags = 0
  let freshOrders = 0
  await catalog(voyage)
  const ranked = await editProfile(() => {
    if (sprint) {
      sprintPreviousSegments = save.records.sprintSegments[voyage.sprintKit]
      sprintPreviousPlan = sprintPlanRecord(save.records, voyage.sprintKit, voyage.sprintDraftPicks)
    }
    const rank = enterRecord(save.records,recordKey,entry)
    if (voyage.sea) {save.records.zenVisits++; return rank}
    const log = save.campaign
    const previousDepth = depthLimit(log)
    const crewBefore = KEEPERS.map((_, i) => keeperOpen(log, save.kills, i))
    if (voyage.passage && won) {
      const { sector } = voyage.passage
      const first = log.clears[sector] < 0
      for (const f of recordPassage(log, voyage.passage, voyage.escorted, !!voyage.signature && !!voyage.lv(voyage.signature.id))) {
        freshFlags |= f.bit
        save.dust += f.dust
      }
      if (first) notices.push(SECTORS[sector + 1] ? '新航線開放 · ' + SECTORS[sector + 1].name : '五個星域全線通航')
      if (depthLimit(log) > previousDepth) notices.push('深潮 ' + depthLimit(log) + ' 已開放')
    }
    if (score) {
      const best = save.tideBook.find(tide => tide.seed === score.seed)
      save.tideBook = shelveTide(save.tideBook, score, save.pinnedTide)
      save.bestTide = save.tideBook[0]
      newWatchBest = best !== undefined && save.bestTide === score
      save.records.bestWatch = Math.max(save.records.bestWatch, voyage.bestClean)
      for (const kind of FIND_ORDER) save.records.finds[kind] += voyage.finds[kind]
    }
    save.dust += r.dust
    save.kills += r.kills
    KEEPERS.forEach((k,i) => {
      if (!crewBefore[i] && keeperOpen(log, save.kills, i)) notices.push('守夜人加入 · ' + k.name)
    })
    save.runs++
    save.best = Math.max(save.best, r.wave)
    if (r.dailyKey && r.dailyKey >= save.dailyKey) {
      if (save.dailyKey !== r.dailyKey) save.dailyBest = 0
      save.dailyKey = r.dailyKey
      save.dailyBest = Math.max(save.dailyBest, r.wave)
    }
    if (r.dailyKey) for (const order of settleOrders(save.records.dailyOrders, r.dailyKey, orderStats(voyage))) {
      freshOrders |= order.bit
      save.dust += order.dust
    }
    settleJournal(save.journal,r,voyage.weather?.sector.name ?? place)
    return rank
  })
  const outcome = voyage.sea ? '靜海返航' : won ? mode==='rush' ? '八席全破' : mode==='weekly' ? '試煉通關'
    : sprint ? '短航通關' : '星域通航' : retired ? '守夜返航' : '守夜結算'
  voyageCard = { report:r, outcome, serial:voyage.sea ? save.records.zenVisits : save.runs, seed:voyage.seed, skin:voyage.skin,
    date:r.dailyKey || dateKey(), keeper:sprint ? SPRINT_KITS[voyage.sprintKit].name : voyage.keeper?.name ?? '標準配裝',
    place:place+(voyage.trial?' · '+voyage.trial.name:''), lights:voyage.sea?.count, rushMs:mode==='rush' && won ? ms : undefined,
    accent:voyage.weather?.sector.color ?? (r.dailyKey ? '#91b8d5' : '#80cbb8') }
  const scoreLine = voyage.sea ? '拾燈 '+entry.kills+' 盞 · 停留 '+clock(r.time) : mode==='rush' ? r.bosses+'／8 席　'+stopwatch(ms) :
    (won?'通關':'清場 '+r.waves+' 波')+' · '+r.kills+' 擊破'
  const recordLine = ranked?.best ? '個人新紀錄' : ranked && ranked.place<=10 ? '本機第 '+ranked.place+' 名' : mode==='rush' && !won ? '連戰進度' : '本次航行'
  const ribbons = `<section class="voyage-result"><small>${recordLine}</small><strong>${scoreLine}</strong><div>
    ${clip ? '<button class="secondary" data-action="report-clip">'+icon('play',16)+'精彩回放</button>' : ''}
    <button class="secondary" data-action="boards" data-key="${recordKey}">${icon('flag',16)}本機紀錄</button></div>
    ${clip?.highlight ? `<button class="secondary watch-moment" data-action="report-moment">${icon('play',16)}<span>第 ${clip.highlight.moment.wave} 波 · ${momentName(clip.highlight.moment)}</span></button>` : ''}</section>`
  const splits = voyage.splits.length ? '<details class="route-list"><summary>各席累計時間</summary><ol class="split-list">'+voyage.splits.map((t,i)=>'<li>'+CAPTAINS[ROTATION[i]].name+'<b>'+stopwatch(t)+'</b></li>').join('')+'</ol></details>' : ''
  const next = voyage.passage && won && sectorOpen(save.campaign, voyage.passage.sector + 1)
    ? SECTORS[voyage.passage.sector + 1] : undefined
  const replayLabel = voyage.passage ? '重挑同一來潮' : voyage.sea ? '再聽一程' : '再次守夜'
  const share = `<button class="share-entry secondary" data-action="share-card">${icon('share',18)}${mode === 'standard' ? '製作分享圖' : '製作戰績分享圖'}</button>`
  const rematch = mode === 'standard' ? '<button class="secondary" data-action="rematch">'+icon('flag',16)+'重挑同一來潮</button>' : ''
  const homeAction = '<button class="secondary" data-action="home">返回甲板</button>'
  const retry = `<button class="${next ? 'secondary' : 'primary'}" data-action="again">${icon('play',15)}${mode === 'standard' ? '迎戰新來潮' : replayLabel}</button>`
  const actions = sprint ? `<div class="report-extras">${share}${homeAction}</div>
    <div class="result-actions sprint-repeat"><button class="secondary" data-action="sprint-rig">更換配裝</button><button class="primary" data-action="again">${icon('play',16)}再跑一航</button></div>` : `<div class="report-extras">${share}
    ${voyage.passage || score ? homeAction : ''}${next ? retry : ''}</div>
    <nav class="result-actions report-dock" aria-label="返航後操作">${voyage.passage
    ? `<button class="secondary" data-action="result-map">${icon('branch',16)}返回星圖</button>${next
      ? `<button class="primary" data-action="next-passage">${icon('play',15)}前往${next.name}</button>` : retry}`
    : (score ? rematch : homeAction) + retry}</nav>`
  if (voyage.sea) {
    modal('result','禪模式 · 水面拾燈',outcome,ribbons+'<p class="voyage-lead">燈火已靠岸。這是你第 '+save.records.zenVisits+' 次靜海航行。</p>'+actions,false)
    return
  }
  modal(
    'result',
    place+(voyage.trial?'　／　'+voyage.trial.key:'')+(sprint?' · '+SPRINT_KITS[voyage.sprintKit].name:''),
    outcome,
    `${sprint ? sprintReport(voyage.sprintSplits, sprintBest, voyage.sprintDraftPicks, save.records.sprintSegments[voyage.sprintKit], sprintPreviousSegments, sprintPreviousPlan) + ribbons : ribbons + nextWatchFocus(voyage, won, retired)}${newWatchBest ? '<p class="watch-split watch-personal-best">刷新同潮最佳航次</p>' : ''}${comparison}${splits}${game.passage || notices.length ? '<div class="passage-report">' + (game.passage ? '<strong>' + (won ? CAPTAINS[game.weather!.sector.boss].name + ' 已擊破 · 五波清場' : '航線未完成 · 第 ' + r.wave + '／5 波') + '</strong>' : '') + notices.map(n => '<span>' + n + '</span>').join('') + '</div>' : ''}
    <div class="reward">${icon('gem', 32)}<div><small>本局航行星塵</small><strong>+${format(r.dust)}</strong></div></div><div class="result-grid">${stat('wave', '抵達波次', pad(r.wave))}${stat('aim', '擊破暗潮', format(r.kills))}${stat('flag', '首領擊破', String(r.bosses))}${stat('time', '守夜時間', clock(r.time))}</div>
    ${watchReport(voyage, previousWatch)}
    ${voyage.oathDust ? '<p class="oath-recap"><strong>守夜誓約</strong><span>已計入航行星塵 ＋'+voyage.oathDust+'</span></p>' : ''}
    ${r.dailyKey ? orderCards(r.dailyKey, save.records.dailyOrders[r.dailyKey] ?? 0, orderStats(voyage), freshOrders) : ''}
    ${voyage.passage ? '<div class="pilot-report"><p>本航次護送 <b>'+voyage.escorted+'／2</b> 艘燈船'+(voyage.signature && voyage.lv(voyage.signature.id) ? ' · 已裝配'+voyage.signature.name : '')+'</p>'+(voyage.wicks ? '<p>帶回 '+voyage.wicks+' 枚燈芯 · 已計入航行星塵 ＋'+voyage.wickDust+'</p>' : '')+routeFlags(save.campaign.flags[voyage.passage.sector], freshFlags)+'</div>' : ''}
    ${voyage.mode === 'standard' ? '<p class="haul-summary">本航次打撈 '+voyage.findsTotal+'／'+voyage.acceptedSignals+' 件 · 已計入 '+voyage.findsTotal*FIND_DUST+' 星塵<br>本局最長連續無損 '+voyage.bestClean+' 波</p>'+salvageCollection(save.records.finds,save.records.bestWatch) : ''}
    <p class="salvage-line">${icon('archive', 16)}擊破 ${r.elites} 隻菁英 · 收入含寶箱星塵 ${r.lootDust}</p>
    <div class="report-chips">${combatChips(r)}</div>${damageChart(r.weapons,'本局武器傷害')}
    ${voyageMedals.length ? '<details class="awards-report"><summary>'+icon('star',17)+' 本航次獲得 '+voyageMedals.length+' 枚勳章<span>＋'+voyageMedals.reduce((sum,m)=>sum+m.dust,0)+' 星塵</span></summary>'+voyageMedals.map(m=>'<p>'+icon(m.icon,16)+m.title+'<b>'+(m.skin ? CORES[m.skin].name+'光核 · ' : '')+'＋'+m.dust+'</b></p>').join('')+'</details>' : ''}
    ${score ? '<button class="secondary report-tide-code" data-action="report-tide-code">'+icon('share',16)+'分享來潮潮碼</button>' : ''}${actions}`,
    false,
  )
}
function rememberReport() {
  if (page !== 'result' || !reportView) return
  reportView.scroll = dialog.scrollTop
  reportView.logOpen = body.querySelector<HTMLDetailsElement>('.watch-log')?.open
  reportView.paceOpen = body.querySelector<HTMLDetailsElement>('.pace-breakdown')?.open
}
async function previewCard() {
  if (!voyageCard || !reportView) return
  rememberReport()
  const v = voyageCard
  modal('share','返航紀念 · 直式圖卡','戰績分享圖',
    `<figure class="share-proof"><canvas role="img"></canvas></figure><div class="share-dock"><p role="status">正在製作圖卡…</p><div class="share-buttons">
    <button class="secondary" data-action="back">返回戰報</button>
    <button class="secondary" data-action="download" disabled>${icon('download',16)}下載</button>
    <button class="primary" data-action="native-share" hidden>${icon('share',16)}分享</button></div></div>`)
  const canvas = $<HTMLCanvasElement>('.share-proof canvas')
  try {
    drawVoyageCard(canvas,v,sprites)
    const file = preparedCard ?? await cardFile(canvas,v)
    if (!canvas.isConnected) return
    preparedCard = file
    let share = false
    try { share = !!navigator.share && !!navigator.canShare?.({ files:[file] }) }
    catch { /* A restrictive embed can still download the file. */ }
    $('.share-dock p').textContent = 'PNG　／　1080 × 1350'
    const download = $<HTMLButtonElement>('[data-action="download"]')
    download.disabled = false
    if (!share) download.className = 'primary'
    $('[data-action="native-share"]').hidden = !share
  } catch {
    if (!canvas.isConnected) return
    $('.share-dock p').textContent = '圖卡產生失敗，可再試一次。'
    const retry = $<HTMLButtonElement>('[data-action="download"]')
    retry.disabled = false
    retry.textContent = '重新製作'
    retry.dataset.action = 'share-card'
  }
}
function currentSprintPlan() {
  return sprintPlans[sprintKit] ?? sprintPracticeLoadout(sprintKit, 3, bestSprintPlan(save.records, sprintKit)?.sprintPicks)
}
function showSprintPlan() {
  const comparison = page === 'sprint-plan' && body.querySelector<HTMLDetailsElement>('.sprint-comparison')?.open === true
  modal('sprint-plan', '疾潮短航 · ' + SPRINT_KITS[sprintKit].name, '安排補給',
    sprintPlanMarkup(sprintKit, currentSprintPlan(), practiceTimes, save.records, comparison))
}
function back() {
  if (page === 'sprint-plan') {
    specialPanel('sprint')
    dialog.scrollTop = sprintPlanReturnScroll
    body.querySelector<HTMLElement>('[data-action="sprint-plan"]')?.focus({ preventScroll: true })
    return
  }
  if (page === 'sprint-practice') {
    if (game) restoreReport('sprint-practice')
    else {
      specialPanel('sprint')
      const picker = body.querySelector<HTMLDetailsElement>('.sprint-practice-menu')!
      picker.open = true
      picker.querySelector('summary')?.focus()
    }
    return
  }
  if (page === 'tide-code') {
    const previous = tideCodeReturn
    tideCodeReturn = undefined
    if (game && reportView) restoreReport('report-tide-code')
    else {
      tideBook()
      if (previous) {
        dialog.scrollTop = previous.scroll
        $('[data-action="book-code"][data-id="'+previous.seed+'"]')?.focus({ preventScroll:true })
      }
    }
    return
  }
  if (page === 'draft-return' && game?.phase === 'upgrade') {
    upgrades(true)
    restoreDraftView(draftView)
    $('[data-action="draft-retire"]').focus({ preventScroll: true })
    return
  }
  if (page === 'training') { lesson?.exit(); return }
  if (page === 'drills') {
    if (drillsFrom === 'guide') guide()
    else settings()
    const trigger = $('[data-action="drills"]')
    trigger.focus({ preventScroll: true })
    trigger.scrollIntoView({ block: 'nearest' })
    return
  }
  if (page==='replay' && clipFromBoard) { boards(); return }
  if (page==='boards' && !boardFromReport) { specialPanel(); return }
  if (['share','boards','replay'].includes(page) && reportView) {
    const trigger=page==='share' ? 'share-card' : page==='boards' ? 'boards' : clipTrigger
    restoreReport(trigger)
    return
  }
  if (page === 'keepers') { closeCrew(); return }
  if (page === 'depths') { mapPanel(); return }
  if ((page === 'archive' || page === 'recipes') && game?.phase === 'upgrade') {
    const fromRecipes = page === 'recipes'
    upgrades(true)
    if (fromRecipes) {
      restoreDraftView(draftView)
      $('[data-action="recipes"]').focus({ preventScroll: true })
    }
    return
  }
  if (page === 'result' || page === 'upgrade') return
  if (page === 'pause') {
    resume()
    return
  }
  if (game && paused) {
    pause()
    return
  }
  shut()
  if (!game) {
    home()
    const trigger = opener?.isConnected ? opener : Array.from(deck.querySelectorAll<HTMLButtonElement>('button')).find(b =>
      b.dataset.action === opener?.dataset.action && b.dataset.id === opener?.dataset.id)
    trigger?.focus({preventScroll:true})
  }
}
function resume(rejoin = page === 'pause', departure = false) {
  if (!game || evaluated || game.phase !== 'battle') return
  shut()
  paused = false
  prevTime = performance.now()
  accumulator = 0
  if (departure || rejoinTime === 0) {
    departureAim = departure
    rejoinTime = rejoin && !game.sea ? PRE_AIM_SECONDS : 0
  }
  showRejoin(rejoinTime > 0)
  if (rejoinTime === 0) game.scoreBattle()
  hud(true)
  cancelAnimationFrame(frameId)
  frameId = requestAnimationFrame(loop)
  $('#arena').focus({ preventScroll: true })
}
function leave() {
  cancelAnimationFrame(frameId)
  rejoinTime = 0
  departureAim = false
  resetTouch()
  resetTouch = () => {}
  game?.haptics.cancel()
  paint?.destroy()
  game = undefined
  previousWatch = undefined
  recorder = undefined
  paint = undefined
  preparedCard = voyageCard = reportView = undefined
  paused = false
  battle.innerHTML = ''
  sound.setScene('deck')
  shut()
  home()
  sprites.warmInHarbor(() => !game && !lesson)
}
function hud(force = false) {
  const g = game
  if (!g) return
  void catalog(g)
  const split = previousWatch?.splits.find(split => split.wave === g.wave)
  const pace = split?.order === g.waveOrder ? split : undefined
  const matching = g.mode === 'sprint' && g.sprintPractice === undefined && sameSprintPlan(g.sprintDraftPicks)
  const sprintMark = g.sprintPracticeRecord !== undefined ? practiceTimes.get(g.sprintPracticeRecord)
    : g.mode === 'sprint' ? (matching ? sprintReference : save.records.boards['sprint/' + g.sprintKit]?.[0])?.splits?.[g.wave - 1] : undefined
  lastHud = updateHud(g, lastHud, force, save.records.dailyOrders[g.dailyKey] ?? 0, rejoinTime > 0, pace, sprintMark, matching)
}
function loop(t: number) {
  if (!game || !paint || evaluated) return
  const interval = t - prevTime
  const elapsed = Math.min(0.1, Math.max(0, interval / 1000))
  prevTime = t
  if (!paused && rejoinTime > 0) {
    if (departureAim && game.armVanguard()) sound.play('select')
    rejoinTime = Math.max(0, rejoinTime - elapsed)
    if (rejoinTime === 0) {
      departureAim = false
      showRejoin(false)
      game.scoreBattle()
      hud(true)
    } else showRejoin(true)
    paint.draw(rejoinTime > 0, departureAim)
    frameId = requestAnimationFrame(loop)
    return
  }
  if (!paused) {
    const started = performance.now()
    sound.beginFrame(game.quality.tier)
    accumulator += elapsed
    while (accumulator >= 1 / 60 && game.phase === 'battle') {
      game.step(1 / 60)
      recorder?.capture(game)
      accumulator -= 1 / 60
    }
    sound.endFrame()
    paint.draw()
    hudTick -= elapsed
    if (hudTick <= 0) {
      hud()
      hudTick = 0.1
    }
    game.quality.observe(interval, performance.now() - started, game.bullets.items.length + game.enemies.items.length)
    if (game.phase === 'upgrade') {
      hud(true)
      upgrades()
    }
    if (game.phase === 'over' || game.phase === 'victory') {
      hud(true)
      void finish()
      return
    }
  }
  if (!paused) frameId = requestAnimationFrame(loop)
}
let resetTouch = () => {}
function showRejoin(active: boolean) {
  const signal = $('#rejoin-signal')
  signal.hidden = !active
  const angle = active && departureAim ? game?.reinforcementAngle : undefined
  const aligned = angle !== undefined && game!.vanguardStatus === 'ready'
  const label = !active ? '' : angle !== undefined
    ? bearingAt(angle) + '方來潮 · ' + (aligned ? '先手炮就緒' : '拖曳迎擊')
    : '接回光核 · 可先拖曳瞄準'
  if (signal.textContent !== label) signal.textContent = label
  signal.classList.toggle('aligned', aligned)
  if (active) signal.style.setProperty('--aim-progress', String(rejoinTime / PRE_AIM_SECONDS))
}
function wireArena() {
  const canvas = $<HTMLCanvasElement>('#arena')
  bindBattleButtons($('.thumb-bar'))
  if (game?.canCounterCurrent) bindBattleButtons($('.defense-bar'))
  resetTouch = bindSteering(canvas, game!, paint!, () => !paused, () => {
    game?.burst()
    hud(true)
  }, undefined, () => rejoinTime === 0)
}
function practice(next?: Voyage) {
  if (lesson) return
  modal('training','漂流燈塔 · 練習海域','初航訓練',trainingMarkup(),false)
  const restoreScore = next ? undefined : sound.holdScore()
  lesson = train(body,save,sound,sprites,next ? '開始守夜' : '返回設定',
    () => { void editProfile(()=>{ save.training = 'complete' }) },
    complete => {
      lesson = undefined
      if (!complete && save.training === 'new') void editProfile(()=>{ if (save.training === 'new') save.training = 'skipped' })
      if (next) launch(next)
      else { restoreScore?.(); settings(); $('[data-action="practice"]').focus() }
    })
}
function drillsPanel() {
  modal('drills', '漂流燈塔 · 練習海域', '守夜演練', drillsMarkup())
}
function restoreReport(trigger: string) {
  if (!reportView) return
  const view = reportView
  modal('result', view.eyebrow, view.title, view.html, false)
  const log = body.querySelector<HTMLDetailsElement>('.watch-log')
  if (log) log.open = !!view.logOpen
  const pace = body.querySelector<HTMLDetailsElement>('.pace-breakdown')
  if (pace && view.paceOpen !== undefined) pace.open = view.paceOpen
  dialog.scrollTop = view.scroll
  body.querySelector<HTMLElement>('[data-action="'+trigger+'"]')?.focus({ preventScroll:true })
}
function startDrill(id: Drill, fromReport = false) {
  if (lesson) return
  modal('training', '守夜演練', DRILLS[id].name, drillMarkup(), false)
  const restoreScore = sound.holdScore()
  lesson = runDrill(body, save, sound, sprites, id, () => {
    lesson = undefined
    restoreScore()
    if (fromReport) {
      restoreReport('report-drill')
      return
    }
    drillsPanel()
    body.querySelector<HTMLElement>(`[data-id="${id}"]`)?.focus({ preventScroll: true })
  })
}
function start(m: Voyage) {
  if (save.training === 'new' && m!=='zen') practice(m)
  else launch(m)
}
function launch(m: Voyage, { rematch, fromDeck = false, seed, practice, practicePicks, plan = [] }: {
  rematch?: WatchScore; fromDeck?: boolean; seed?: number; practice?: SprintWave; practicePicks?: readonly string[]; plan?: readonly string[]
} = {}) {
  if (typeof m === 'object' && (!sectorOpen(save.campaign, m.sector) || m.depth < 0 || m.depth > depthLimit(save.campaign))) return
  if (typeof m === 'object') route = { ...m }
  holdMedal()
  cancelAnimationFrame(frameId)
  resetTouch()
  game?.haptics.cancel()
  paint?.destroy()
  shut()
  mode = m
  sprintPlan = m === 'sprint' && practice === undefined ? [...plan] : []
  sprintReference = sprintPlanRecord(save.records, sprintKit, sprintPlan)
  if (!sprintReference?.splits) sprintReference = undefined
  previousWatch = rematch
  watchFromDeck = fromDeck
  paused = false
  rejoinTime = 0
  departureAim = false
  evaluated = false
  lastHud = ''
  voyageMedals = []
  preparedCard = voyageCard = reportView = undefined
  game = new Game(save, sound, m, rematch?.seed ?? seed, undefined, sprintKit, practice, practicePicks)
  recorder = practice === undefined ? new VoyageRecorder() : undefined
  recorder?.capture(game)
  deck.hidden = true
  battle.hidden = false
  battle.dataset.hand = save.hand
  document.body.classList.add('playing')
  battle.innerHTML = battleMarkup(game)
  paint = new Renderer($<HTMLCanvasElement>('#arena'), sprites, game, $('.wavefront'), false, true)
  if(game.sea) {
    $('.burst-text strong').textContent='呼喚漂燈'
    $('.burst-icon').innerHTML=icon('sun',22)
    $('#arena').setAttribute('aria-label','靜海。拖曳光核拾燈，按底部按鈕呼喚漂燈。')
  }
  wireArena()
  $('#loadout').innerHTML = loadoutMarkup(game)
  hudTick = 0
  if (game.reinforcementAngle !== undefined) {
    resume(true, true)
    return
  }
  hud(true)
  $('#arena').focus({ preventScroll: true })
  prevTime = performance.now()
  accumulator = 0
  frameId = requestAnimationFrame(loop)
}
const navigationSounds: Record<string, Cue> = {
  back:'back', home:'back', 'map-back':'back', 'result-map':'back', sector:'select', 'depth-step':'select',
  'pick-core':'select', 'preview-keeper':'select', 'archive-tab':'select', period:'select', 'medal-group':'select',
  start:'depart', again:'depart', 'next-passage':'depart', 'campaign-start':'depart', 'daily-start':'depart', pause:'pauseUI', resume:'resumeUI',
}
const ownFeedback = new Set(['mute','burst','repair-tide','watch-ward','relay','launch-wave','forge','resupply','equip','buy-talent','equip-keeper','claim','audition','audition-effects'])
document.addEventListener('click', async (e) => {
  const btn = (e.target as Element).closest<HTMLButtonElement>('button[data-action]')
  if (!btn || btn.disabled) return
  const a = btn.dataset.action,
    id = btn.dataset.id || ''
  const unlocked = sound.unlock()
  if (a && !ownFeedback.has(a)) {
    const box = btn.getBoundingClientRect()
    sound.play(navigationSounds[a] ?? 'tap', (box.left + box.width / 2) / innerWidth * 400)
  }
  switch (a) {
    case 'sprint-dock':
      if (!game) specialPanel('sprint')
      break
    case 'special':
      specialPanel(specialModes.includes(id as Special) ? id as Special : special)
      break
    case 'special-start':
      if (specialModes.includes(id as Special)) start(id as Special)
      break
    case 'sprint-best': {
      const plan = bestSprintPlan(save.records, sprintKit)?.sprintPicks
      if (page === 'special' && special === 'sprint' && plan) launch('sprint', { plan })
      break
    }
    case 'sprint-plan':
      if (page === 'special' && special === 'sprint') {
        sprintPlanReturnScroll = dialog.scrollTop
        showSprintPlan()
      }
      break
    case 'sprint-plan-pick':
    case 'sprint-plan-combo': {
      if (page !== 'sprint-plan') break
      const [stage, card] = id.split('/')
      const picks = id.split('/')
      if (a === 'sprint-plan-pick') {
        if (stage !== '0' && stage !== '1') break
        picks.splice(0, picks.length, ...currentSprintPlan())
        picks[Number(stage)] = card
      }
      if (!validSprintPicks(sprintKit, picks)) break
      const scroll = dialog.scrollTop
      sprintPlans[sprintKit] = picks
      storeSprintPlan(sprintKit, picks)
      showSprintPlan()
      dialog.scrollTop = scroll
      body.querySelector<HTMLElement>(`[data-action="${a}"][data-id="${id}"]`)?.focus({ preventScroll: true })
      break
    }
    case 'sprint-plan-start':
      if (page === 'sprint-plan') launch('sprint', { plan: currentSprintPlan() })
      break
    case 'sprint-kit':
      if (page === 'special' && special === 'sprint' && isSprintKit(id) && sprintKit !== id) {
        sprintKit = id
        storeSprintKit(id)
        $('.sprint-deck-entry small').textContent = sprintDeckLabel(save, sprintKit)
        const scroll = dialog.scrollTop
        const practiceOpen = $<HTMLDetailsElement>('.sprint-practice-menu').open
        specialPanel('sprint')
        $<HTMLDetailsElement>('.sprint-practice-menu').open = practiceOpen
        dialog.scrollTop = scroll
        $<HTMLButtonElement>('[data-action="sprint-kit"][aria-pressed="true"]').focus({ preventScroll: true })
      }
      break
    case 'sprint-rig':
      if (game?.mode === 'sprint' && (page === 'result' || page === 'pause' && game.sprintPractice !== undefined)) {
        leave()
        specialPanel('sprint')
      }
      break
    case 'sprint-practice': {
      const wave = Number(id)
      if (isSprintWave(wave) && (page === 'special' && special === 'sprint' || page === 'result' && game?.mode === 'sprint')) {
        rememberReport()
        showSprintPractice(wave, game?.sprintDraftPicks ?? [])
      }
      break
    }
    case 'sprint-practice-pick': {
      if (page !== 'sprint-practice' || !practiceSetup) break
      const [index, card] = id.split('/')
      const slot = Number(index)
      if (!Number.isInteger(slot) || slot < 0 || slot >= practiceSetup.picks.length) break
      const { wave, picks } = practiceSetup
      showSprintPractice(wave, picks.map((pick, i) => i === slot ? card : pick))
      break
    }
    case 'sprint-compare-pick':
      if (page === 'sprint-practice' && practiceSetup) showSprintPractice(practiceSetup.wave, id.split('/'))
      break
    case 'sprint-practice-start':
      if (page === 'sprint-practice' && practiceSetup?.wave === Number(id)) {
        launch('sprint', { practice: practiceSetup.wave, practicePicks: practiceSetup.picks })
      }
      break
    case 'sprint-practice-retry':
      if ((page === 'pause' || page === 'result') && game?.sprintPractice !== undefined) {
        launch('sprint', { practice: game.sprintPractice, practicePicks: game.sprintDraftPicks })
      }
      break
    case 'sprint-full':
      if (page === 'result' && game?.sprintPractice !== undefined) launch('sprint', { plan: game.sprintDraftPicks })
      break
    case 'boards':
      boardFromReport=page==='result'
      rememberReport()
      boards(btn.dataset.key)
      break
    case 'report-moment':
    case 'report-clip':
      if (lastClip && reportView) {
        rememberReport()
        clipFromBoard=false
        clipTrigger=a
        replay(lastClip,a==='report-moment')
      }
      break
    case 'latest-clip': {
      const clip=await loadClip()
      if(page!=='boards') break
      const latest=lastClip && (!clip || lastClip.savedAt>=clip.savedAt) ? lastClip : clip
      if (latest) {clipFromBoard=true;replay(latest)}
      else toast('完成航行並返航後，這裡會保存最近一段航跡')
      break
    }
    case 'audition':
    case 'audition-effects': {
      if (a === 'audition' && sound.auditioning) sound.audition()
      else if (!unlocked) toast('此瀏覽器未能啟動音訊')
      else if (save.muted) toast('請先關閉「全部靜音」')
      else if (a === 'audition-effects' && !save.effectsVolume) toast('請先調高音效音量')
      else if (a === 'audition' && !save.musicVolume) toast('請先調高配樂音量')
      else if (a === 'audition-effects') sound.play('stereo')
      else sound.audition($<HTMLSelectElement>('#score-select').value as TrackId)
      updateAudition(body, sound)
      break
    }
    case 'practice':
      practice()
      break
    case 'drills':
      drillsFrom = page === 'guide' ? 'guide' : 'settings'
      drillsPanel()
      break
    case 'drill-start':
      if (page === 'drills' && Object.hasOwn(DRILLS, id)) startDrill(id as Drill)
      break
    case 'report-drill':
      if (page === 'result' && Object.hasOwn(DRILLS, id)) {
        rememberReport()
        startDrill(id as Drill, true)
      }
      break
    case 'share-card':
      await previewCard()
      break
    case 'download':
      if (preparedCard) downloadCard(preparedCard)
      break
    case 'native-share':
      if (!preparedCard) break
      btn.disabled = true
      $('.share-dock p').textContent = 'PNG　／　1080 × 1350'
      try {
        await navigator.share({ files:[preparedCard], title:'星潮守夜人 · 航行戰報' })
      } catch (error) {
        if (btn.isConnected && !(error instanceof DOMException && error.name === 'AbortError'))
          $('.share-dock p').textContent = '此裝置未能開啟分享，可點「下載」儲存。'
      } finally { btn.disabled = false }
      break
    case 'map':
      mapPanel(true)
      break
    case 'result-map':
      if (game?.passage && game.phase === 'victory') {
        const { sector, depth } = game.passage
        route = { sector: Math.min(SECTORS.length - 1, sector + 1), depth }
      }
      leave()
      mapPanel(true)
      break
    case 'sector':
      route.sector = Number(id)
      body.querySelectorAll<HTMLButtonElement>('.star-node').forEach(b => b.setAttribute('aria-pressed', String(b === btn)))
      $('#route-detail').innerHTML = routeDetails(save, route)
      $('#route-actions').innerHTML = routeActions(save, route)
      paintArt($('#route-detail'))
      drawTiles($('#route-detail'))
      break
    case 'keepers':
      crewFromMap = page === 'map'
      if (crewFromMap) mapScroll = $('.chart-scroll').scrollTop
      crewPanel(save.campaign.keeper)
      break
    case 'preview-keeper':
      crewPanel(Number(id))
      break
    case 'equip-keeper':
      if (keeperOpen(save.campaign, save.kills, previewKeeper)) {
        const selected = previewKeeper
        btn.disabled = true
        await editProfile(()=>{ if (keeperOpen(save.campaign,save.kills,selected)) save.campaign.keeper = selected })
        if (!btn.isConnected) break
        sound.play('equip')
        home()
        if (crewFromMap) mapPanel()
        else shut()
      }
      break
    case 'depths':
      mapScroll = $('.chart-scroll').scrollTop
      depthPanel(route.depth)
      break
    case 'depth-step':
      depthPanel(Math.max(0, Math.min(depthLimit(save.campaign), previewDepth + Number(id))))
      break
    case 'map-back':
      route.depth = previewDepth
      mapPanel()
      break
    case 'campaign-start':
      start({ ...route })
      break
    case 'start':
      start('standard')
      break
    case 'daily-start':
      start('daily')
      break
    case 'again':
      if (page === 'result' && game) {
        if (game.passage) launch(game.passage, { rematch: watchScore(game) })
        else if (mode === 'sprint') {
          const picks = game.sprintDraftPicks
          launch('sprint', { plan: [...picks, ...sprintPlan.slice(picks.length)] })
        }
        else start(mode)
      }
      break
    case 'saved-tide':
      if (!game) {
        const rematch = deckTide(save)
        if (rematch) launch('standard', { rematch, fromDeck: true })
      }
      break
    case 'tide-book':
      if (!game) tideBook()
      break
    case 'book-retry':
    case 'book-pin':
    case 'book-code': {
      if (game || page !== 'tide-book') break
      const entry = save.tideBook.find(tide => String(tide.seed) === id)
      if (!entry) break
      if (a === 'book-retry') launch('standard', { rematch: entry, fromDeck: true })
      else if (a === 'book-code') showTideCode(entry.seed)
      else {
        await editProfile(() => {
          if (save.tideBook.some(tide => tide.seed === entry.seed))
            save.pinnedTide = save.pinnedTide === entry.seed ? undefined : entry.seed
        })
        if (page === 'tide-book') {
          tideBook()
          $('[data-action="book-pin"][data-id="'+id+'"]')?.scrollIntoView({ block:'nearest' })
        }
      }
      break
    }
    case 'report-tide-code':
      if (page === 'result' && game?.mode === 'standard') showTideCode(game.seed)
      break
    case 'copy-tide-code': {
      if (page !== 'tide-code') break
      const input = $<HTMLInputElement>('#tide-code-value')
      const status = $('#tide-copy-status')
      try {
        await navigator.clipboard.writeText(input.value)
        status.textContent = '已複製潮碼'
      } catch {
        if (input.isConnected) {
          input.focus()
          input.select()
          status.textContent = '潮碼已選取，可手動複製。'
        }
      }
      break
    }
    case 'retry-baseline':
      if (page === 'result' && game?.canCounterCurrent && previousWatch)
        launch(game.passage ?? 'standard', { rematch: previousWatch, fromDeck: watchFromDeck })
      break
    case 'rematch':
      if (page === 'result' && game?.mode === 'standard') launch('standard', { rematch: watchScore(game) })
      break
    case 'next-passage':
      if (page === 'result' && game?.passage && game.phase === 'victory') {
        const { sector, depth } = game.passage
        start({ sector: sector + 1, depth })
      }
      break
    case 'home':
      leave()
      break
    case 'daily':
      dailyPanel()
      break
    case 'guide':
      guide()
      break
    case 'archive':
      if (game) await catalog(game)
      archive()
      break
    case 'recipes':
      if (page === 'upgrade') {
        draftView = readDraftView()
        recipesPanel()
      }
      break
    case 'archive-tab':
      archive(id as ArchiveTab)
      break
    case 'book':
      book(id as BookTab)
      break
    case 'period':
      bookPeriod = id as Period
      book('missions')
      break
    case 'claim': {
      btn.disabled = true
      const reward = await editProfile(()=>claim(save,btn.dataset.period as Period,btn.dataset.key!,id))
      if (reward) sound.play('claim')
      if (page === 'book' && bookTab === 'missions') book('missions')
      toast(reward ? '已領取 '+reward+' 星塵' : '委託狀態已更新')
      break
    }
    case 'medal-group':
      medalGroup = id
      book('medals')
      break
    case 'talents':
      talents()
      break
    case 'cores':
      selectedCore = save.skin
      corePanel()
      break
    case 'pick-core':
      selectedCore = Number(id)
      corePanel()
      break
    case 'equip': {
      const selected = selectedCore
      btn.disabled = true
      const equipped = await editProfile(()=>{
        const s = CORES[selected]
        if (!save.skins.includes(selected)) {
          if (s.medal || save.dust < s.cost) return false
          save.dust -= s.cost
          save.skins.push(selected)
        }
        save.skin = selected
        return true
      })
      if (page !== 'cores') break
      if (!equipped) { corePanel(); return }
      corePanel()
      sound.play('equip')
      toast('已裝配' + CORES[selected].name + '光核')
      break
    }
    case 'buy-talent': {
      const t = TALENTS.find((x) => x.id === id)
      if (!t) return
      const quotedLevel = save.talents[id] || 0
      btn.disabled = true
      const level = await editProfile(()=>{
        const lv = save.talents[id] || 0, cost = t.cost * (lv + 1)
        if (lv !== quotedLevel || lv >= 5 || save.dust < cost || (t.parent && !save.talents[t.parent])) return 0
        save.dust -= cost
        return save.talents[id] = lv + 1
      })
      starChart?.refresh()
      if (page === 'talents') refreshTalentCount()
      if (!level) return
      sound.play('upgrade')
      toast(t.name + '提升至 ' + level + ' 級')
      break
    }
    case 'settings':
      if (game && !paused) pause()
      settings()
      break
    case 'mute':
      await editProfile(()=>{ save.muted = !save.muted })
      sound.setMuted(save.muted)
      if (!save.muted) sound.play('select')
      break
    case 'fullscreen':
      try {
        if (document.fullscreenElement) await document.exitFullscreen()
        else if (document.documentElement.requestFullscreen)
          await document.documentElement.requestFullscreen()
        else {
          toast('可從瀏覽器選單加入主畫面，全螢幕遊玩')
          return
        }
      } catch {
        toast('此瀏覽器請從主畫面開啟遊戲以使用全螢幕')
      }
      break
    case 'back':
      back()
      break
    case 'pause':
      pause()
      break
    case 'resume':
      resume()
      break
    case 'retire':
      await finish(true)
      break
    case 'draft-retire':
      confirmDraftReturn()
      break
    case 'burst':
      if (!paused && rejoinTime === 0 && game?.burst()) hud(true)
      break
    case 'repair-tide':
      if (!paused && rejoinTime === 0 && game?.repairTide()) hud(true)
      break
    case 'watch-ward':
      if (!paused && rejoinTime === 0 && game?.castWatchWard()) hud(true)
      break
    case 'relay':
      if (!paused && rejoinTime === 0 && game?.useRelay()) hud(true)
      break
    case 'draft-orders':
    case 'draft-cards': {
      if (page !== 'upgrade') break
      const target = a === 'draft-orders'
        ? body.querySelector<HTMLElement>('[data-action="signal"], [data-action="surge"]')
        : body.querySelector<HTMLElement>('.card-slot[aria-pressed="true"]') ?? body.querySelector<HTMLElement>('.card-slot')
      if (target && a === 'draft-orders') {
        const panel = dialog.getBoundingClientRect()
        const box = target.getBoundingClientRect()
        const reach = Math.min(panel.height * .6, panel.height - box.height - 16)
        dialog.scrollTop += box.top - panel.top - reach
      } else target?.scrollIntoView({ block: 'center' })
      target?.focus({ preventScroll: true })
      break
    }
    case 'signal':
      if (page === 'upgrade' && game?.signalOffer) {
        game.takeSignal = !game.takeSignal
        btn.setAttribute('aria-pressed', String(game.takeSignal))
        btn.querySelector('b')!.textContent = game.takeSignal ? '已接單 ✓' : '接單'
        $('#draft-signal-note').textContent = game.takeSignal ? '已接單 · 出航時啟用' : '打撈可自由接單'
        $('.draft-orders b').textContent = departureStatus(game)
        updateDeparture(game)
      }
      break
    case 'oath':
      if (page === 'upgrade' && (id === 'guard' || id === 'intercept' || id === 'overdrive') && game?.toggleOath(id)) {
        for (const choice of body.querySelectorAll<HTMLButtonElement>('[data-action="oath"]'))
          choice.setAttribute('aria-pressed', String(game.queuedOath === choice.dataset.id))
        $('#oath-selection').textContent = oathSelection(game.queuedOath)
        updateDeparture(game)
      }
      break
    case 'opening-order':
      if (page === 'upgrade' && (id === 'rush' || id === 'guard') && game?.toggleOpening(id)) {
        for (const choice of body.querySelectorAll<HTMLButtonElement>('[data-action="opening-order"]'))
          choice.setAttribute('aria-pressed', String(game.queuedOpening === choice.dataset.id))
        $('#opening-selection').textContent = openingSelection(game)
        $('#opening-budget').textContent = openingBudget(game)
        updateDeparture(game)
      }
      break
    case 'match-tide':
    case 'surge': {
      if (page !== 'upgrade' || !game) break
      const current = game.nextThreat.order
      const order = id === 'rapid' || id === 'crossfire' ? id : id === 'normal' && a === 'match-tide' ? current : undefined
      if (order && (a === 'surge' || btn.getAttribute('aria-pressed') !== 'true') && game.toggleSurge(order)) {
        for (const order of body.querySelectorAll<HTMLButtonElement>('[data-action="surge"]')) {
          const selected = game.isSurgeQueued(order.dataset.id === 'crossfire' ? 'crossfire' : 'rapid')
          order.setAttribute('aria-pressed', String(selected))
          order.querySelector('b')!.textContent = selected ? '已接戰 ✓' : '接戰'
        }
        const briefing = body.querySelector<HTMLDetailsElement>('.draft-heading .tide-brief')!
        const open = briefing.open
        briefing.outerHTML = tideBriefing(game)
        body.querySelector<HTMLDetailsElement>('.draft-heading .tide-brief')!.open = open
        $('.draft-orders b').textContent = departureStatus(game)
        updateDeparture(game)
        const match = body.querySelector<HTMLButtonElement>('.match-tide')
        if (match) {
          const aligned = (game.nextThreat.order ?? 'normal') === match.dataset.id
          match.setAttribute('aria-pressed', String(aligned))
          match.textContent = match.textContent!.replace(/^(已對齊|對齊接戰)/, aligned ? '已對齊' : '對齊接戰')
        }
      }
      break
    }
    case 'resupply':
      if (page === 'upgrade' && (id === 'beam' || id === 'field' || id === 'hull') && game?.resupply(id)) {
        upgrades(true)
        const incoming = body.querySelector<HTMLButtonElement>('.card-slot:has(.supplied-part)')
        incoming?.focus({ preventScroll: true })
        incoming?.scrollIntoView({ block: 'nearest' })
      }
      break
    case 'undo-supply':
      if (page === 'upgrade' && game?.undoSupply()) {
        upgrades(true)
        const shop = body.querySelector<HTMLDetailsElement>('.supply-shop')
        if (shop) shop.open = true
        shop?.querySelector('summary')?.focus({ preventScroll: true })
      }
      break
    case 'forge':
      if (page === 'upgrade' && game?.forge(id, Number(btn.dataset.level))) {
        upgrades(true)
        body.querySelector<HTMLElement>('[data-action="choose"]')?.focus({preventScroll:true})
      }
      break
    case 'reserve-card':
      if (page === 'upgrade' && game?.reserveUpgrade(game.queuedUpgrade === id ? '' : id)) {
        updateReserveButtons(game)
        updateDeparture(game)
      }
      break
    case 'choose':
      if (page === 'upgrade' && game?.offers.some(card => card.id === id)) {
        stagedUpgrade = { id, level: game.lv(id) }
        updateDeparture(game)
      }
      break
    case 'launch-wave':
      if (page === 'upgrade' && stagedUpgrade && game?.lv(stagedUpgrade.id) === stagedUpgrade.level
          && game.choose(stagedUpgrade.id)) {
        stagedUpgrade = undefined
        shut()
        $('#loadout').innerHTML = loadoutMarkup(game)
        const preAim = game.reinforcementAngle !== undefined
        resume(preAim, preAim)
      }
      break
  }
})
document.addEventListener('change', e => {
  const input = e.target as HTMLSelectElement
  if (input.id === 'recipe-track' && page === 'recipes' && game?.trackRecipe(input.value)) {
    sound.play('equip')
    const part = game.trackedPart
    if (game.resupplied) toast('已更新航向 · 撤回換補可立即套用')
    else if (!part) toast('已恢復自動推薦')
    else toast(game.offers.some(c => c.id === part) ? '指定零件已排入補給' : '已指定航向 · 等候下波補給')
  }
  if (input.id === 'board-select') {
    boards(input.value)
    $('#board-select').focus({ preventScroll: true })
  }
})
dialog.addEventListener('cancel', (e) => {
  e.preventDefault()
  sound.play('back')
  back()
})
dialog.addEventListener('click', (e) => {
  if (e.target !== dialog) return
  const r = dialog.getBoundingClientRect()
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) {
    sound.play('back')
    back()
  }
})
document.addEventListener('keydown', (e) => {
  if (!game || dialog.open) return
  if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
    e.preventDefault()
    sound.play('pauseUI')
    pause()
  }
  if (e.code === 'Space' && !(e.target instanceof Element && e.target.closest('button'))) {
    e.preventDefault()
    if (!paused && rejoinTime === 0 && game.burst()) hud(true)
  }
  if (e.code === 'KeyR' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey &&
      !paused && rejoinTime === 0 && game.useRelay()) {
    e.preventDefault()
    hud(true)
  }
  steerKey(e, game)
})
function refreshDate() {
  if (game || activeDay === dateKey()) return
  home()
  if (page === 'daily') dailyPanel()
  if (page === 'special') specialPanel()
  if (page === 'book') book()
  if (page === 'boards') boards()
}
function interruptBattle() {
  if (game && !paused) pause()
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) interruptBattle()
  else refreshDate()
})
window.addEventListener('pagehide', interruptBattle)
document.addEventListener('freeze', interruptBattle)
document.addEventListener('fullscreenchange', () => {
  const label = body.querySelector('[data-fullscreen-label]')
  if (label) label.textContent = document.fullscreenElement ? '離開全螢幕' : '切換全螢幕'
})
window.addEventListener('pageshow', refreshDate)
matchMedia('(orientation: portrait)').addEventListener('change', interruptBattle)
window.setInterval(refreshDate, 30000)
window.addEventListener('resize', () => starChart?.resize())
window.addEventListener('storage', e => {
  if (e.storageArea !== localStorage || (e.key !== SAVE_KEY && e.key !== null)) return
  Object.assign(save, readSave())
  route.depth = Math.min(route.depth, depthLimit(save.campaign))
  sound.setMuted(save.muted)
  sound.setVolumes(save.musicVolume, save.effectsVolume)
  battle.dataset.hand = save.hand
  if (!save.haptics) game?.haptics.cancel()
  if (paused) paint?.draw()
  if (game) refreshTools()
  else home()
  if (page === 'settings') syncSettings(body, save)
  if (page === 'daily') dailyPanel()
  if (page === 'book') book()
  if (page === 'cores') corePanel()
  if (page === 'boards') boards()
  if (page === 'special') specialPanel()
  if (page === 'keepers') crewPanel(previewKeeper)
  if (page === 'map') {
    mapScroll = $('.chart-scroll').scrollTop
    mapPanel()
  }
  if (page === 'depths') depthPanel(Math.min(previewDepth, depthLimit(save.campaign)))
  if (page === 'archive') {
    const scroll = $('.folio', body).scrollTop
    archive(archiveTab)
    $('.folio', body).scrollTop = scroll
  }
  if (starChart) {
    starChart.refresh()
    refreshTalentCount()
  }
})
home()
sprites.warmInHarbor(() => !game && !lesson)
const initialAwards = save.journal.awards.length
void editProfile(()=>renew(save.journal)).then(()=>{ if (!game && !dialog.open && (save.journal.awards.length !== initialAwards || !stored)) home() })
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const cacheOffline = () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => toast('瀏覽器未能儲存離線版本'))
  }
  if (document.readyState === 'complete') cacheOffline()
  else window.addEventListener('load', cacheOffline, { once: true })
}
