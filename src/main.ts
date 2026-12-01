import './style.css'
import './atlas.css'
import './journal.css'
import './harbor.css'
import './voyages.css'
import { boardKey, enterRecord, names, stopwatch, TRIAL_WAVES, voyageName, weeklyTrial, type Special } from './voyages'
import { boardMarkup, dockArt, rules, specialDock, specialModes } from './voyage-dock'
import { VoyageRecorder, playClip, storeClip, loadClip, type Clip } from './replay'
import { bindConstellation, constellationMarkup } from './constellation'
import { ARCHIVE_SIZE, archiveMarkup, bookEntry, bookMarkup, damageChart, drawEngraving, type ArchiveTab, type BookTab } from './logbook'
import { claim, renew, MEDALS, settleJournal, unlockMedals, type Medal, type Period } from './journal'
import { KEEPERS, SECTORS, FINAL_WAVE, depthLimit, keeperOpen, nextSector, sectorOpen, type Passage } from './campaign'
import { crewMarkup, depthsMarkup, keeperArt, mapMarkup, routeActions, routeDetails } from './atlas'
import { paintArt, paintChart } from './atlas-art'
import { CARDS, CORES, EVOLUTIONS, cardName, dateKey, daily, FAMILIES, persist, RARITIES, readSave, SAVE_KEY, TALENTS } from './data'
import { bossAt, CAPTAINS, ROTATION } from './encounters'
import { Soundscape } from './audio'
import { SCORES, type TrackId } from './score'
import type { Cue } from './cues'
import { Game, type Result, type Voyage } from './game'
import { icon, logo } from './icons'
import { Renderer } from './render'
import { Sprites } from './sprites'
import { bindSteering, steerKey } from './steering'
import { trainingMarkup, train } from './training'
import { drawVoyageCard, cardFile, downloadCard, type CardVoyage } from './voyage-card'

const $ = <T extends Element = HTMLElement>(s: string, parent: ParentNode = document) =>
  parent.querySelector<T>(s)!
const save = readSave(),
  sound = new Soundscape(),
  sprites = new Sprites()
sound.setMuted(save.muted)
sound.setVolumes(save.musicVolume, save.effectsVolume)
// Touching the title artwork can start the harbor score before opening a menu.
document.addEventListener('pointerup',()=>sound.unlock(),{once:true})
document.addEventListener('keydown',()=>sound.unlock(),{once:true})
const pad = (n: number) => String(n).padStart(2, '0')
const clock = (n: number) => Math.floor(n / 60) + ':' + pad(Math.floor(n) % 60)
const format = (n: number) => n.toLocaleString('zh-TW')
const compactNumber = new Intl.NumberFormat('zh-TW', { notation:'compact', maximumFractionDigits:1 })
const deckNumber = (n: number) => n >= 10_000 ? compactNumber.format(n) : format(n).padStart(2,'0')
const controlTips = {
  relative: '拇指可留在畫面下方。滑動帶領光核，放開再按也能接續原位。',
  offset: '光核瞄向指尖上方約一個指節，往內或往外拖曳可調整軌道。',
  direct: '光核瞄向你按住的位置，往內或往外拖曳可調整軌道。',
}
let stored = true
let bookTab: BookTab = 'missions', bookPeriod: Period = 'day', medalGroup = '全部'
let starChart: ReturnType<typeof bindConstellation> | undefined
let game: Game | undefined, paint: Renderer | undefined, result: Result | undefined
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
let activeDay = dateKey()
let route: Passage = { sector: nextSector(save.campaign), depth: 0 }
let mapScroll = 0, crewFromMap = false, previewKeeper = save.campaign.keeper
let previewDepth = 0
let lesson: ReturnType<typeof train> | undefined
let voyageCard: CardVoyage | undefined, preparedCard: File | undefined
let reportView: { eyebrow: string; title: string; html: string; scroll: number } | undefined
let opener: HTMLButtonElement | undefined
let special: Special = 'rush', shownBoard = 'rush'
let recorder:VoyageRecorder | undefined, lastClip:Clip | undefined, stopReplay:(()=>void) | undefined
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
function stat(ic: string, label: string, value: string, full = value) {
  return `<div class="stat"><div class="stat-icon">${icon(ic, 22)}</div><div><span>${label}</span><strong title="${full}">${value}</strong></div></div>`
}
function moduleCard(kind: string, title: string, desc: string, action: string) {
  return `<button class="module ${kind}" data-action="${action}"><div class="card-art"></div><span class="module-copy"><strong>${title}</strong><span>${desc}</span></span></button>`
}
function home() {
  deck.hidden = false
  battle.hidden = true
  document.body.classList.remove('playing')
  const day = daily()
  renew(save.journal)
  activeDay = day.key
  deck.innerHTML = `<div class="deck-wrap">
    <section class="hero" aria-label="星潮守夜人"><div class="hero-art"></div><div class="hero-sky" aria-hidden="true"><i></i><i></i></div><div class="hero-glass"></div>
      <div class="hero-station"><span class="signal"><i></i><i></i><i></i></span>漂流燈塔</div>
      <div class="hero-copy"><div class="wordmark">TIDEWARDEN</div>
        <h1>星潮守夜人</h1>
        <p>暗潮將至，孤燈未熄。</p>
        <div class="hero-actions"><button class="primary" data-action="map">${icon('branch', 19)}星域戰役</button><button class="secondary" data-action="start">${icon('play', 16)}無盡守夜</button></div>
      </div>
    </section>
    <section class="record" aria-label="守夜紀錄">${stat('wave','最高波次',deckNumber(save.best),format(save.best))}${stat('aim','累計擊破',deckNumber(save.kills),format(save.kills))}${stat('flag','守夜次數',deckNumber(save.runs),format(save.runs))}</section>
    <button class="voyage-entry" data-action="special"><i>${icon('orbit',27)}</i><span><strong>特別航線</strong><small>首領連戰　潮汐試煉　禪模式</small></span>${icon('chevron',18)}</button>
    ${bookEntry(save)}<section class="modules"><div class="section-title"><div class="stripes"><i></i><i></i></div><h2>整備甲板</h2><div class="rule"></div></div>
      <button class="deck-crew" data-action="keepers">${keeperArt(save.campaign.keeper)}<span>守夜人名冊</span><small>現任 · ${KEEPERS[save.campaign.keeper].name}</small>${icon('chevron',16)}</button>
      <div class="module-grid">${moduleCard('daily', '每日挑戰', '今日潮型 · ' + day.name, 'daily')}${moduleCard('talent', '天賦星圖', '消耗星塵，強化永久天賦', 'talents')}${moduleCard('core', '光核工坊', '解鎖與裝配光核外型', 'cores')}</div>
    </section><button class="archive-entry" data-action="archive"><i class="entry-folio">${icon('archive',30)}</i><span><strong>暗潮圖鑑</strong><em>已登錄 ${save.journal.seen.length}／${ARCHIVE_SIZE} · 觀測與裝配筆記</em></span>${icon('chevron',18)}</button>
    <div class="deck-links"><button class="deck-guide" data-action="guide">${icon('book',16)}操作指南</button><button class="deck-guide" data-action="settings">${icon('settings',16)}終端設定</button></div>
    <footer><span class="save-light"></span><span>${stored ? '本機存檔已就緒' : '本次守夜僅暫存於記憶體'}</span><span class="footer-line"></span><span>TIDEWARDEN <b>//</b> v1.9</span></footer>
  </div>`
  refreshTools()
  drawTiles(deck)
  paintArt(deck)
}
function mapPanel(center = false) {
  const log = save.campaign
  modal('map', '已通航 ' + log.clears.filter(d => d >= 0).length + '／' + SECTORS.length + '　·　上下滑動航線', '星域戰役', mapMarkup(save, route))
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
  modal('special','漂流燈塔 · 特別航線',names[id],specialDock(id,save))
  dockArt($<HTMLCanvasElement>('.voyage-hero canvas'),id,sprites)
}
function boards(key=shownBoard) {
  shownBoard=key
  modal('boards','本機航海誌','航線排行榜',boardMarkup(key,save))
}
function replay(clip:Clip) {
  modal('replay','航跡記錄 · '+(clip.end-clip.start).toFixed(1)+' 秒','精彩回放',
    `<div class="clip-stage"><canvas width="600" height="930" aria-label="光核、彈道與拖曳目標的航跡回放"></canvas></div>
    <div class="clip-dock"><p class="clip-stats"></p><label>回放進度 <output></output><input type="range" min="0" step="0.0167" aria-label="回放進度"></label>
    <div><button class="secondary" data-action="back">返回${clipFromBoard?'紀錄':'戰報'}</button><button class="secondary" data-rate>原速 ×1</button><button class="primary" data-playback>暫停回放</button></div></div>`)
  stopReplay=playClip(body,clip,sprites,save.colorAssist,save.quietLight || !save.intensity,save.quality==='low')
  body.querySelector('.modal-head .micro')!.textContent=clip.title+' · 最後 '+(clip.end-clip.start).toFixed(1)+' 秒'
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
  modal('archive', '守夜觀測誌 · 已登錄 ' + save.journal.seen.length + '／' + ARCHIVE_SIZE, '暗潮圖鑑', archiveMarkup(save,tab))
  drawTiles(body)
}
function recipesPanel() {
  const g = game
  if (!g) return
  const recipes = g.recipes.filter(e => g.lv(e.base) || g.lv(e.partner))
  modal('recipes','本局裝配','進化線索', '<p class="folio-intro">主武器五級、搭配一級即可在清場後選取進化。</p><div class="folio">'+(recipes.map(e => {
    const known = save.journal.seen.includes('evo/'+e.id)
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
  const bottomBack = close && !['map','depths','share','replay'].includes(name) && !(name === 'guide' && game)
  const backLabel = name==='boards' ? (boardFromReport?'返回戰報':'返回特別航線') : name === 'keepers' && crewFromMap ? '返回星圖' : game?.phase === 'upgrade' ? '返回選卡' : game ? '返回暫停選單' : '返回甲板'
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
    const transition = name==='replay' ? [{opacity:.65},{opacity:1}] :
      [{opacity:.65,transform:'translateY(8px)'},{opacity:1,transform:'none'}]
    entering?.animate(transition, { duration:180, easing:'ease-out' })
  }
  if (name === 'result') reportView = { eyebrow,title,html:content,scroll:0 }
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
const medalQueue: Medal[][] = []
let ringing = false
let voyageMedals: Medal[] = []
function announceMedals(medals: Medal[]) {
  if (!medals.length) return
  if (game) voyageMedals.push(...medals)
  if (medals.length <= 3) medalQueue.push(...medals.map(m=>[m]))
  else medalQueue.push(medals)
  if (!ringing) nextMedal()
}
function nextMedal() {
  const group = medalQueue.shift()
  ringing = !!group
  if (!group) return
  const medal = group.find(m=>m.skin) ?? group[0]
  const el = $('#medal-toast')
  el.innerHTML = `<i class="seal">${icon(medal.icon,24)}</i><div><small>成就解鎖${group.length>1 ? ' · 共 '+group.length+' 枚' : ''}</small><strong>${medal.title}</strong><span>${medal.skin ? CORES[medal.skin].name+'光核 · ' : ''}星塵 ＋${group.reduce((n,m)=>n+m.dust,0)}</span></div><b class="medal-flare" aria-hidden="true">✦<i></i><i></i><i></i></b>`
  el.className = 'ringing' + (save.intensity===0 ? ' still' : '')
  sound.play('medal')
  window.setTimeout(()=>{el.className='';window.setTimeout(nextMedal,200)},3100)
}
function guide() {
  const rows = [
    [
      'hand',
      '拖曳光核',
      controlTips[save.control] + '可在設定切換操作方式與慣用手。',
    ],
    ['aim', '攔截暗潮', '光核自動瞄準最近的敵人。貼近暗潮可造成撞擊傷害；移到敵彈前方可將它攔下。'],
    ['bolt', '雙擊釋放星潮', '連續擊破會加速蓄潮。潮汐蓄滿時雙擊戰場，或按下潮汐計量條，釋放全場衝擊。'],
    [
      'layers',
      '每波選擇升級',
      game?.mode==='rush' ? '每席擊破後可選一次升級。挑卡期間停錶，下一席將沿用目前耐久與裝配。' :
        game?.trial ? '本週共五波。清場後可選一次升級，第五波迎戰'+CAPTAINS[game.trial.boss].name+'。' :
        '每波結束可從三張卡中選一張。同類可疊加，不同系統可組合。每五波將遭遇一隻首領。',
    ],
  ]
  modal(
    'guide',
    '漂流燈塔',
    '操作指南',
    `<div class="guide-list">${rows.map(([ic, t, d]) => `<div>${icon(ic, 24)}<article><h3>${t}</h3><p>${d}</p></article></div>`).join('')}</div><button class="primary wide" data-action="${game ? 'back' : 'map'}">${icon(game ? 'check' : 'branch', 16)}${game ? '回到暫停選單' : '前往戰役星圖'}</button>`,
  )
}
function dailyPanel() {
  const day = daily()
  modal(
    'daily',
    '每日換發',
    '每日挑戰',
    `<div class="feature-banner daily"><img src="/art/daily.png" alt=""><div><small>${day.key.replaceAll('-', ' / ')}</small><h3>${day.name}</h3></div></div><p class="lead">${day.text}</p><p class="muted">同一天的來襲序列與升級選項固定。挑戰採用標準光核數值，星塵照常結算。</p><div class="panel-line"><span>今日最佳</span><b>${save.dailyKey === day.key ? save.dailyBest : 0} 波</b></div><button class="primary wide" data-action="daily-start">${icon('play', 16)}進入今日挑戰</button>`,
  )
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
function updateAudition() {
  const id = $<HTMLSelectElement>('#score-select').value as TrackId
  const song = SCORES[id]
  $('#score-detail').textContent = song.style + '　·　' + song.meter + ' 拍　·　每分鐘 ' + song.bpm + ' 拍'
  const button = $<HTMLButtonElement>('[data-action="audition"]')
  button.innerHTML = icon(sound.auditioning ? 'pause' : 'play', 15) + (sound.auditioning ? '停止試聽' : '試聽副歌')
  button.setAttribute('aria-pressed', String(sound.auditioning))
}
function settings() {
  const toggle = (id: string, label: string, on: boolean) =>
    `<label class="setting"><span>${label}</span><input type="checkbox" data-setting="${id}" ${on ? 'checked' : ''}><i class="switch" aria-hidden="true"></i></label>`
  const slider = (id: 'intensity' | 'musicVolume' | 'effectsVolume', label: string) => {
    const percent = Math.round(save[id] * 100)
    return `<label class="setting slider"><span>${label}</span><input aria-label="${label}" type="range" data-setting="${id}" min="0" max="100" value="${percent}"><output>${percent}%</output></label>`
  }
  const segment = (key: 'control' | 'hand' | 'typeSize' | 'quality', title: string, options: string[][]) =>
    `<fieldset class="mode-picker"><legend>${title}</legend><div>${options.map(([id, label]) =>
      `<label><input type="radio" name="${key}" data-setting="${key}" value="${id}" ${save[key] === id ? 'checked' : ''}><span>${label}</span></label>`
    ).join('')}</div></fieldset>`
  modal(
    'settings',
    '守夜終端',
    '終端設定',
    `<div class="settings-list">
      <h3 class="setting-group">聲音與配樂</h3>
      ${slider('musicVolume','配樂音量')}${slider('effectsVolume','音效音量')}${toggle('muted','全部靜音',save.muted)}
      <section class="score-player" aria-label="航行曲目試聽">
        <label for="score-select">${icon('wave',17)}航行曲目</label>
        <select id="score-select">${Object.entries(SCORES).map(([id,s]) =>
          `<option value="${id}" ${id === sound.trackId ? 'selected' : ''}>${s.place} · ${s.title}</option>`).join('')}</select>
        <p id="score-detail"></p><div><button data-action="audition"></button>
        <button data-action="audition-effects">${icon('sound',16)}試聽音效</button></div></section>
      <h3 class="setting-group">閱讀與光效</h3>
      ${segment('quality', '戰場畫質', [['auto','自動'],['balanced','均衡'],['low','省電']])}
      <p class="setting-note">自動會在幀率穩定時點亮柔光。均衡保留視差，省電使用靜態星景。</p>
      ${segment('typeSize', '介面字級', [['standard','標準'],['large','大字'],['larger','特大']])}
      ${toggle('colorAssist','色盲友善模式',save.colorAssist)}
      <p class="setting-note assist-legend"><span><i></i>友彈 · 淡藍線</span><span><i></i>敵彈 · 琥珀空心菱形</span></p>
      ${toggle('quietLight','減少閃爍',save.quietLight)}
      <p class="setting-note">收起命中閃白、柔光與鏡頭晃動，保留射線預警。</p>
      <h3 class="setting-group">操控與訓練</h3>
      <button class="practice-entry" data-action="practice">${icon('hand',22)}重看新手教學${icon('chevron',16)}</button>
      ${segment('control', '光核操作', [['relative', '相對拖曳'], ['offset', '指尖上方'], ['direct', '直接指向']])}
      <p class="setting-note" id="control-tip">${controlTips[save.control]}</p>
      ${segment('hand', '拇指操作側', [['left', '左手'], ['right', '右手']])}
      ${toggle('haptics', '裝置震動', save.haptics)}
      ${typeof navigator.vibrate === 'function' ? '' : '<p class="setting-note">此瀏覽器未提供裝置震動。</p>'}
      <h3 class="setting-group">戰場演出</h3>${slider('intensity', '鏡頭與閃光強度')}
      ${toggle('shake', '畫面震動', save.shake)}${toggle('effects', '高密度粒子', save.effects)}
      <p class="setting-note">開啟後，戰場會依畫格時間調整粒子與拖尾。關閉可固定使用少量粒子。</p>
      </div>
      <button class="secondary wide" data-action="fullscreen">${icon('expand', 17)}${document.fullscreenElement ? '離開全螢幕' : '切換全螢幕'}</button>`,
  )
  updateAudition()
}
function pause() {
  if (!game || game.phase !== 'battle') return
  paused = true
  resetTouch()
  game.haptics.cancel()
  sound.setScene('pause')
  modal(
    'pause',
    game.keeper ? game.keeper.role + ' · ' + game.keeper.name : '標準配裝',
    '守夜暫停',
    `<div class="panel-line"><span>${voyageName(mode)}</span><b>${game.sea ? '拾燈 '+game.sea.count+' 盞' : '第 '+pad(game.wave)+' 波'} · ${clock(game.time)}</b></div>
    ${game.trial ? '<p class="muted">'+game.trial.name+'　'+rules(game.trial).map(([name])=>name).join('、')+'</p>' : ''}
    ${game.weather ? '<p class="muted">' + game.weather.sector.weather + '　' + game.weather.sector.tip + '</p>' : ''}
    <div class="stack"><button class="primary" data-action="resume">${icon('play', 16)}繼續守夜</button>${game.sea?'':'<button class="secondary" data-action="archive">'+icon('archive',16)+'暗潮圖鑑</button><button class="secondary" data-action="guide">'+icon('book',16)+'操作指南</button>'}<button class="secondary" data-action="settings">${icon('settings', 16)}終端設定</button><button class="quiet" data-action="retire">結算並返航</button></div>`,
    false,
  )
}
function upgrades() {
  if (!game) return
  paint?.preparePassage()
  paused = true
  resetTouch()
  const g = game
  const time=g.splits.at(-1), best=save.records.boards.rush?.[0]?.splits?.[g.wave-1]
  const split=time===undefined ? '' : '<div class="personal-line"><span>'+CAPTAINS[ROTATION[g.wave-1]].name+' 已擊破</span><b>'+stopwatch(time)+'</b></div>'+
    (best===undefined ? '' : '<p class="mode-note">'+(time===best?'與個人最佳航次同速。':'比個人最佳航次'+(time<best?'快 ':'慢 ')+stopwatch(Math.abs(time-best))+'。')+'</p>')
  modal(
    'upgrade',
    '第 ' + pad(g.wave) + ' 波　／　防線穩固',
    '選擇升級',
    `${split}<div class="draft-controls"><div class="draft-heading"><p class="muted">${g.mode==='rush'?'下一席 · '+CAPTAINS[ROTATION[g.wave]].name : g.trial?.beam?'本週僅提供光束升級。':'為下一波裝配一項強化。'}</p><button data-action="recipes">${icon('book',15)}配方</button></div><div class="upgrade-list ${save.intensity === 0 ? 'still' : ''}">${g.offers.map((c, i) => {
      const recipe = g.recipes.find(e => e.base === c.id || e.id === c.id)
      const hint = recipe && !g.lv(recipe.id) ? (c.rarity === 'evolved' ? cardName(recipe.base) + ' → ' + recipe.name :
        '進化搭配 · ' + cardName(recipe.partner) + (g.lv(recipe.partner) ? ' ✓' : '')) : ''
      return `<button class="card-slot ${c.rarity}" data-action="choose" data-id="${c.id}" style="--delay:${i * 75}ms"><span class="card-turn">
      <span class="card-back" aria-hidden="true">${logo}</span>
      <span class="upgrade"><i class="card-emblem">${icon(c.icon, 29)}</i><span class="card-copy">
      <small><b>${RARITIES[c.rarity]}</b> · ${FAMILIES[c.family]}${c.rarity === 'evolved' ? '' : ' · ' + (g.lv(c.id) + 1) + ' 級'}</small><strong>${c.name}</strong><em>${c.desc}</em>${hint ? '<span class="recipe-hint">'+hint+'</span>' : ''}
    </span>${icon('chevron', 14)}</span></span></button>`}).join('')}</div></div>`,
    false,
  )
  bindBattleButtons($('.draft-controls'))
}
async function finish(retired = false) {
  if (!game || evaluated) return
  // If the last split has landed, let its chest and clear count settle with the finale.
  if (retired && game.mode==='rush' && game.phase==='battle' && game.splits.length===ROTATION.length) {
    resume()
    return
  }
  evaluated = true
  resetTouch()
  paused = true
  cancelAnimationFrame(frameId)
  result = game.result()
  sound.setScene('result')
  const r = result
  const won = game.phase === 'victory' && !retired
  const voyage = game
  const place = voyageName(mode)
  const recordKey = boardKey(mode,voyage.trial?.key ?? voyage.dailyKey)
  const ms = mode==='rush' && won ? voyage.splits.at(-1)! : Math.round(r.time*1000)
  const entry = {day:dateKey(),ms,cleared:won,waves:mode==='rush'?r.bosses:r.waves,kills:voyage.sea?.count ?? r.kills,
    ...(mode==='rush' && won ? {splits:[...voyage.splits]} : {})}
  const clip = recorder?.finish(voyage)
  recorder = undefined
  lastClip = clip
  if (clip) void storeClip(clip).then(ok=>{if(!ok && clip===lastClip) toast('此裝置目前僅可在本次開啟期間回放')})
  const notices: string[] = []
  await catalog(voyage)
  const ranked = await editProfile(() => {
    const rank = enterRecord(save.records,recordKey,entry)
    if (voyage.sea) {save.records.zenVisits++; return rank}
    const log = save.campaign
    const previousDepth = depthLimit(log)
    const crewBefore = KEEPERS.map((_, i) => keeperOpen(log, save.kills, i))
    if (voyage.passage && won) {
      const { sector, depth } = voyage.passage
      const first = log.clears[sector] < 0
      log.clears[sector] = Math.max(log.clears[sector], depth)
      if (first) notices.push(SECTORS[sector + 1] ? '新航線開放 · ' + SECTORS[sector + 1].name : '五個星域全線通航')
      if (depthLimit(log) > previousDepth) notices.push('深潮 ' + depthLimit(log) + ' 已開放')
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
    settleJournal(save.journal,r,voyage.weather?.sector.name ?? place)
    return rank
  })
  const outcome = voyage.sea ? '靜海返航' : won ? mode==='rush' ? '八席全破' : mode==='weekly' ? '試煉通關' : '星域通航' : retired ? '守夜返航' : '守夜結算'
  voyageCard = { report:r, outcome, serial:voyage.sea ? save.records.zenVisits : save.runs, seed:voyage.seed, skin:voyage.save.skin,
    date:r.dailyKey || dateKey(), keeper:voyage.keeper?.name ?? '標準配裝',
    place:place+(voyage.trial?' · '+voyage.trial.name:''), lights:voyage.sea?.count, rushMs:mode==='rush' && won ? ms : undefined,
    accent:voyage.weather?.sector.color ?? (r.dailyKey ? '#91b8d5' : '#80cbb8') }
  const scoreLine = voyage.sea ? '拾燈 '+entry.kills+' 盞 · 停留 '+clock(r.time) : mode==='rush' ? r.bosses+'／8 席　'+stopwatch(ms) :
    (won?'通關':'清場 '+r.waves+' 波')+' · '+r.kills+' 擊破'
  const recordLine = ranked?.best ? '個人新紀錄' : ranked && ranked.place<=10 ? '本機第 '+ranked.place+' 名' : mode==='rush' && !won ? '連戰進度' : '本次航行'
  const ribbons = `<section class="voyage-result"><small>${recordLine}</small><strong>${scoreLine}</strong><div>
    ${clip ? '<button class="secondary" data-action="report-clip">'+icon('play',16)+'精彩回放</button>' : ''}
    <button class="secondary" data-action="boards" data-key="${recordKey}">${icon('flag',16)}本機紀錄</button></div></section>`
  const splits = voyage.splits.length ? '<details class="route-list"><summary>各席累計時間</summary><ol class="split-list">'+voyage.splits.map((t,i)=>'<li>'+CAPTAINS[ROTATION[i]].name+'<b>'+stopwatch(t)+'</b></li>').join('')+'</ol></details>' : ''
  const actions = `<div class="result-actions"><button class="share-entry" data-action="share-card">${icon('share',18)}製作戰績分享圖</button><button class="secondary" data-action="home">返回甲板</button>${game.passage ? '<button class="primary" data-action="result-map">' + icon('branch',16) + '返回星圖</button>' : '<button class="primary" data-action="again">' + icon('play',15) + (voyage.sea?'再聽一程':'再次守夜')+'</button>'}</div>`
  if (voyage.sea) {
    modal('result','禪模式 · 水面拾燈',outcome,ribbons+'<p class="voyage-lead">燈火已靠岸。這是你第 '+save.records.zenVisits+' 次靜海航行。</p>'+actions,false)
    return
  }
  modal(
    'result',
    place+(voyage.trial?'　／　'+voyage.trial.key:''),
    outcome,
    `${ribbons}${splits}${game.passage || notices.length ? '<div class="passage-report">' + (game.passage ? '<strong>' + (won ? CAPTAINS[game.weather!.sector.boss].name + ' 已擊破 · 五波清場' : '航線未完成 · 第 ' + r.wave + '／5 波') + '</strong>' : '') + notices.map(n => '<span>' + n + '</span>').join('') + '</div>' : ''}
    <div class="reward">${icon('gem', 32)}<div><small>本局航行星塵</small><strong>+${format(r.dust)}</strong></div></div><div class="result-grid">${stat('wave', '抵達波次', pad(r.wave))}${stat('aim', '擊破暗潮', format(r.kills))}${stat('flag', '首領擊破', String(r.bosses))}${stat('time', '守夜時間', clock(r.time))}</div>
    <p class="salvage-line">${icon('archive', 16)}擊破 ${r.elites} 隻菁英 · 收入含寶箱星塵 ${r.lootDust}</p>
    <div class="report-chips"><span>最高連擊 <b>×${r.combo}</b></span><span>爆發 <b>${r.bursts}</b></span><span>攔彈 <b>${r.blocks}</b></span></div>${damageChart(r.weapons,'本局武器傷害')}
    ${voyageMedals.length ? '<details class="awards-report"><summary>'+icon('star',17)+' 本航次獲得 '+voyageMedals.length+' 枚勳章<span>＋'+voyageMedals.reduce((sum,m)=>sum+m.dust,0)+' 星塵</span></summary>'+voyageMedals.map(m=>'<p>'+icon(m.icon,16)+m.title+'<b>'+(m.skin ? CORES[m.skin].name+'光核 · ' : '')+'＋'+m.dust+'</b></p>').join('')+'</details>' : ''}
    ${actions}`,
    false,
  )
}
async function previewCard() {
  if (!voyageCard || !reportView) return
  reportView.scroll = dialog.scrollTop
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
function back() {
  if (page === 'training') { lesson?.exit(); return }
  if (page==='replay' && clipFromBoard) { boards(); return }
  if (page==='boards' && !boardFromReport) { specialPanel(); return }
  if (['share','boards','replay'].includes(page) && reportView) {
    const trigger=page==='share' ? 'share-card' : page==='boards' ? 'boards' : 'report-clip'
    const view = reportView
    modal('result',view.eyebrow,view.title,view.html,false)
    dialog.scrollTop = view.scroll
    body.querySelector<HTMLElement>('[data-action="'+trigger+'"]')?.focus({ preventScroll:true })
    return
  }
  if (page === 'keepers') { closeCrew(); return }
  if (page === 'depths') { mapPanel(); return }
  if ((page === 'archive' || page === 'recipes') && game?.phase === 'upgrade') {
    upgrades()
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
function resume() {
  if (!game || game.phase !== 'battle') return
  shut()
  paused = false
  prevTime = performance.now()
  accumulator = 0
  game.scoreBattle()
  $('#arena').focus({ preventScroll: true })
}
function leave() {
  cancelAnimationFrame(frameId)
  resetTouch()
  resetTouch = () => {}
  game?.haptics.cancel()
  paint?.destroy()
  game = undefined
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
  const key = [
    g.wave,
    g.kills,
    Math.ceil(g.hp),
    g.maxHp,
    Math.floor(g.tide),
    g.shield,
    Math.floor(g.time),
    g.combo,
    g.spawned,
    g.budget,
    g.musicScene,
    g.weather?.stage,
    g.mode==='rush' ? Math.floor(g.time*10) : '',
    g.sea?.count,
  ].join('/')
  if (!force && key === lastHud) return
  lastHud = key
  $('#hud-wave').textContent = g.sea ? String(g.sea.count) : pad(g.wave) + (g.passage ? '／'+FINAL_WAVE : g.mode==='rush' ? '／8' : g.trial ? '／'+TRIAL_WAVES : '')
  if (g.mode==='rush') $('#mode-signal').textContent=stopwatch(g.splits.length===8 ? g.splits[7] : Math.round(g.time*1000))
  else if (g.sea) $('#mode-signal').textContent=clock(g.time)
  if (g.weather) {
    const w = g.weather
    $('#weather-signal').textContent = w.stage === 'calm' ? w.sector.weather + ' · 平靜' : w.stage === 'warning' ? w.sector.weather + '將至' : w.sector.alarm
  }
  $('#hud-hp').textContent = g.sea ? '長明' : Math.ceil(g.hp) + ' / ' + g.maxHp
  $('#hull-fill').style.width = (100 * g.hp) / g.maxHp + '%'
  $('#hud-kills').textContent = format(g.kills)
  $('#hud-time').textContent = clock(g.time)
  $('#hud-combo').textContent = g.combo > 1 ? '× ' + g.combo : '—'
  const signal = $('#battle-signal')
  signal.dataset.scene = g.musicScene
  signal.textContent = { battle: '巡航', crisis: '危機', boss: '首領', burst: '爆發', zen:'靜海' }[g.musicScene]
  $('#field-chain').textContent = g.combo > 1 ? g.combo + ' 連擊' : ''
  $('#hud-shield').textContent = String(g.shield)
  $('#hud-tide').textContent = g.sea ? g.sea.cooldown>0 ? Math.ceil(g.sea.cooldown)+' 秒' : '就緒' : Math.floor(g.tide)+'%'
  const burst = $<HTMLButtonElement>('#burst')
  burst.disabled = g.tide < 100
  burst.classList.toggle('ready', g.tide >= 100)
  $('#tide-fill').style.width = g.tide + '%'
  $('#burst-tip').textContent = g.sea ? g.tide>=100 ? '輕點引來附近燈火' : '水波正在散開' : g.tide >= 100 ? '雙擊戰場或按此釋放' : '連續擊破蓄能'
  const next = 5 * Math.ceil(g.wave / 5)
  $('#next-boss').textContent = g.sea ? '水面拾燈' : CAPTAINS[g.mode==='rush' ? ROTATION[g.wave-1] : g.trial?.boss ?? g.weather?.sector.boss ?? bossAt(next)].name
}
function loop(t: number) {
  if (!game || !paint || evaluated) return
  const interval = t - prevTime
  const elapsed = Math.min(0.1, Math.max(0, interval / 1000))
  prevTime = t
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
  frameId = requestAnimationFrame(loop)
}
let resetTouch = () => {}
function bindBattleButtons(controls: HTMLElement) {
  // Chromium may suppress the next compatibility click after steering. Accept an
  // actual tap that began on this button, including while the cards are flipping.
  let pressed: HTMLButtonElement | null = null
  let id = -1, x = 0, y = 0
  controls.addEventListener('touchstart', e => {
    pressed = e.touches.length === 1 ? (e.target as Element).closest('button') : null
    if (!pressed) return
    const touch = e.touches[0]
    id = touch.identifier
    x = touch.clientX
    y = touch.clientY
  }, { passive: true })
  controls.addEventListener('touchmove', e => {
    const touch = e.touches[0]
    if (e.touches.length !== 1 || Math.hypot(touch.clientX - x, touch.clientY - y) > 10) pressed = null
  }, { passive: true })
  controls.addEventListener('touchcancel', () => { pressed = null })
  controls.addEventListener('touchend', e => {
    const button = pressed
    pressed = null
    if (!button || button.disabled || e.touches.length || e.changedTouches.length !== 1) return
    const touch = e.changedTouches[0]
    if (touch.identifier !== id || Math.hypot(touch.clientX - x, touch.clientY - y) > 10 ||
        !button.contains(document.elementFromPoint(touch.clientX, touch.clientY))) return
    e.preventDefault()
    button.click()
  }, { passive: false })
}
function wireArena() {
  const canvas = $<HTMLCanvasElement>('#arena')
  bindBattleButtons($('.thumb-bar'))
  resetTouch = bindSteering(canvas, game!, paint!, () => !paused, () => {
    game?.burst()
    hud(true)
  })
}
function refreshLoadout() {
  if (!game) return
  const g = game,
    up = CARDS.filter((c) => g.lv(c.id))
  $('#loadout').innerHTML = up.length
    ? up.map((c) => {
      const evolution = EVOLUTIONS.find(e => e.base === c.id && g.lv(e.id))
      return `<span>${icon(c.icon, 13)}${evolution?.name ?? c.name} <b>${evolution ? '進化' : g.lv(c.id)}</b></span>`
    }).join('')
    : '<p class="muted">通過第一波後選擇升級。</p>'
}
function practice(next?: Voyage) {
  if (lesson) return
  modal('training','漂流燈塔 · 練習海域','初航訓練',trainingMarkup(),false)
  lesson = train(body,save,sound,sprites,next ? '開始守夜' : '返回設定',
    () => { void editProfile(()=>{ save.training = 'complete' }) },
    complete => {
      lesson = undefined
      if (!complete && save.training === 'new') void editProfile(()=>{ if (save.training === 'new') save.training = 'skipped' })
      if (next) launch(next)
      else { sound.setScene(game ? 'pause' : 'deck'); settings(); $('[data-action="practice"]').focus() }
    })
}
function start(m: Voyage) {
  if (save.training === 'new' && m!=='zen') practice(m)
  else launch(m)
}
function launch(m: Voyage) {
  if (typeof m === 'object' && (!sectorOpen(save.campaign, m.sector) || m.depth < 0 || m.depth > depthLimit(save.campaign))) return
  cancelAnimationFrame(frameId)
  resetTouch()
  game?.haptics.cancel()
  paint?.destroy()
  shut()
  mode = m
  paused = false
  evaluated = false
  lastHud = ''
  voyageMedals = []
  preparedCard = voyageCard = reportView = undefined
  game = new Game(save, sound, m)
  recorder = new VoyageRecorder()
  recorder.capture(game)
  deck.hidden = true
  battle.hidden = false
  battle.dataset.hand = save.hand
  document.body.classList.add('playing')
  battle.innerHTML = `<div class="combat-layout"><aside class="combat-side"><small class="micro">ORBITAL DEFENSE</small><h2>${m === 'daily' ? '每日挑戰' : '守夜航行'}</h2><p>${m === 'daily' ? daily(game.dailyKey).name : '漂流燈塔防衛線'}</p><div class="radar"><i></i>${logo}</div><span class="side-title">守夜數據</span><div class="readout">擊破暗潮<b id="hud-kills"></b></div><div class="readout">連擊<b id="hud-combo"></b></div><div class="readout">守夜時間<b id="hud-time"></b></div><div class="readout">護盾格數<b id="hud-shield"></b></div></aside>
   <div class="arena-shell"><div class="arena-head"><div class="wave-id"><small>${game.sea?'拾燈':m==='rush'?'席次':'波次'}</small><strong id="hud-wave"></strong></div><div class="hull"><div><span>${icon(game.sea?'sun':'shield', 13)}${game.sea?'塔燈':'燈塔耐久'}</span><b id="hud-hp"></b></div><div class="track"><i id="hull-fill"></i></div></div><b id="battle-signal"></b></div>
    ${typeof m==='string' && specialModes.includes(m as Special) ? '<div class="sailing-strip mode-strip"><span>'+names[m]+'</span><strong id="mode-signal">'+(game.trial ? rules(game.trial).map(([name])=>name).join(' · ') : '')+'</strong></div>' : ''}
    ${game.weather ? `<div class="sailing-strip" style="--accent:${game.weather.sector.color}"><span>${game.weather.sector.name} · 深潮 ${game.depth}</span><strong id="weather-signal"></strong></div>` : ''}
    <div class="field"><canvas id="arena" tabindex="0" aria-label="戰場。拖曳控制光核，雙擊施放星潮爆發。"></canvas><span id="field-chain"></span></div>
    <div class="thumb-bar"><button class="pause-pad" data-action="pause" aria-label="暫停">${icon('pause', 20)}</button><button id="burst" data-action="burst"><span class="burst-icon">${icon('bolt', 22)}</span><span class="burst-text"><strong>星潮爆發</strong><small id="burst-tip"></small></span><b id="hud-tide"></b><i id="tide-fill"></i></button></div><div class="wavefront" aria-hidden="true" hidden></div>
   </div><aside class="combat-side right"><span class="side-title">本局裝配</span><div id="loadout"></div><span class="side-title boss-title">首領訊號</span><p id="next-boss"></p><p class="combat-tip">${icon('hand', 16)}拖曳移動光核<br>雙擊釋放滿蓄潮汐</p></aside></div>`
  paint = new Renderer($<HTMLCanvasElement>('#arena'), sprites, game, $('.wavefront'))
  if(game.sea) {
    $('.burst-text strong').textContent='呼喚漂燈'
    $('.burst-icon').innerHTML=icon('sun',22)
    $('#arena').setAttribute('aria-label','靜海。拖曳光核拾燈，雙擊呼喚附近漂燈。')
  }
  wireArena()
  refreshLoadout()
  hud(true)
  $('#arena').focus({ preventScroll: true })
  prevTime = performance.now()
  accumulator = 0
  hudTick = 0
  frameId = requestAnimationFrame(loop)
}
const navigationSounds: Record<string, Cue> = {
  back:'back', home:'back', 'map-back':'back', 'result-map':'back', sector:'select', 'depth-step':'select',
  'pick-core':'select', 'preview-keeper':'select', 'archive-tab':'select', period:'select', 'medal-group':'select',
  start:'depart', again:'depart', 'campaign-start':'depart', 'daily-start':'depart', pause:'pauseUI', resume:'resumeUI',
}
const ownFeedback = new Set(['mute','burst','choose','equip','buy-talent','equip-keeper','claim','audition','audition-effects'])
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
    case 'special':
      specialPanel(specialModes.includes(id as Special) ? id as Special : special)
      break
    case 'special-start':
      if (specialModes.includes(id as Special)) start(id as Special)
      break
    case 'boards':
      boardFromReport=page==='result'
      if (boardFromReport && reportView) reportView.scroll=dialog.scrollTop
      boards(btn.dataset.key)
      break
    case 'report-clip':
      if (lastClip && reportView) {
        reportView.scroll=dialog.scrollTop
        clipFromBoard=false
        replay(lastClip)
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
      updateAudition()
      break
    }
    case 'practice':
      practice()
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
        await editProfile(()=>{ if (keeperOpen(save.campaign,save.kills,selected)) save.campaign.keeper = selected })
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
      start(mode)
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
      recipesPanel()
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
      const reward = await editProfile(()=>claim(save,btn.dataset.period as Period,btn.dataset.key!,id))
      if (reward) sound.play('claim')
      book('missions')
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
      if (!equipped) { corePanel(); return }
      corePanel()
      sound.play('equip')
      toast('已裝配' + CORES[selected].name + '光核')
      break
    }
    case 'buy-talent': {
      const t = TALENTS.find((x) => x.id === id)
      if (!t) return
      const level = await editProfile(()=>{
        const lv = save.talents[id] || 0, cost = t.cost * (lv + 1)
        if (lv >= 5 || save.dust < cost || (t.parent && !save.talents[t.parent])) return 0
        save.dust -= cost
        return save.talents[id] = lv + 1
      })
      starChart?.refresh()
      const subtitle = body.querySelector('.modal-head .micro')
      if (subtitle) subtitle.textContent = '戰役與無盡守夜 · '+Object.values(save.talents).filter(Boolean).length+'／'+TALENTS.length+' 星點'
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
        settings()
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
    case 'burst':
      game?.burst()
      hud(true)
      break
    case 'choose':
      if (game?.choose(id)) {
        shut()
        refreshLoadout()
        resume()
        hud(true)
      }
      break
  }
})
document.addEventListener('input', async (e) => {
  const el = e.target as HTMLInputElement,
    key = el.dataset.setting
  if (el.id === 'score-select') {
    if (sound.auditioning) sound.audition(el.value as TrackId)
    else sound.play('select')
    updateAudition()
  }
  if (key === 'musicVolume' || key === 'effectsVolume' || key === 'intensity') {
    const value = Number(el.value) / 100
    if (key !== 'intensity') {
      sound.setVolumes(Number($<HTMLInputElement>('[data-setting="musicVolume"]').value)/100,
        Number($<HTMLInputElement>('[data-setting="effectsVolume"]').value)/100)
    }
    $('output', el.parentElement!).textContent = el.value + '%'
    if (key === 'intensity') await editProfile(()=>{ save.intensity = value })
  }
  if (key === 'muted' || key === 'shake' || key === 'effects' || key === 'haptics' || key === 'quietLight' || key === 'colorAssist') {
    const value = el.checked
    await editProfile(()=>{ save[key] = value })
    if (key === 'muted') sound.setMuted(save.muted)
    sound.play('select')
    if (key === 'haptics' && !save.haptics) game?.haptics.cancel()
    if (key === 'colorAssist' || key === 'quietLight') paint?.draw()
  }
  if (key === 'typeSize' && (el.value === 'standard' || el.value === 'large' || el.value === 'larger')) {
    sound.play('select')
    const value = el.value
    await editProfile(()=>{ save.typeSize = value })
    paint?.draw()
  }
  if (key === 'quality' && (el.value === 'auto' || el.value === 'balanced' || el.value === 'low')) {
    const value = el.value
    await editProfile(()=>{ save.quality = value })
    paint?.draw()
    sound.play('select')
  }
  if (key === 'control' && (el.value === 'relative' || el.value === 'direct' || el.value === 'offset')) {
    sound.play('select')
    const value = el.value
    await editProfile(()=>{ save.control = value })
    const tip = body.querySelector('#control-tip')
    if (tip) tip.textContent = controlTips[save.control]
  }
  if (key === 'hand' && (el.value === 'left' || el.value === 'right')) {
    sound.play('select')
    const value = el.value
    await editProfile(()=>{ save.hand = value })
    battle.dataset.hand = save.hand
  }
})
document.addEventListener('change', async (e) => {
  const input = e.target as HTMLInputElement
  if(input.id==='board-select') {boards(input.value); $('#board-select').focus({preventScroll:true});return}
  const key = input.dataset.setting
  if (key !== 'musicVolume' && key !== 'effectsVolume') return
  // Preview every thumb movement and persist the final stop under the profile lock.
  const value = Number(input.value)/100
  await editProfile(()=>{ save[key] = value })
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
  if (e.code === 'Space') {
    e.preventDefault()
    game.burst()
    hud(true)
  }
  steerKey(e, game)
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game && !paused) pause()
  if (!document.hidden && !game && activeDay !== dateKey()) {
    home()
    if (page === 'daily') dailyPanel()
    if (page === 'special') specialPanel()
    if (page === 'book') book()
  }
})
window.setInterval(() => {
  if (!game && activeDay !== dateKey()) {
    home()
    if (page === 'daily') dailyPanel()
    if (page === 'special') specialPanel()
    if (page === 'book') book()
  }
}, 30000)
window.addEventListener('resize',()=>starChart?.resize())
window.addEventListener('storage',e=>{
  if (e.key !== SAVE_KEY || !e.newValue) return
  Object.assign(save,readSave())
  sound.setMuted(save.muted)
  sound.setVolumes(save.musicVolume, save.effectsVolume)
  if (page === 'settings') {
    for (const key of ['musicVolume','effectsVolume'] as const) {
      const slider = $<HTMLInputElement>(`[data-setting="${key}"]`)
      slider.value = String(Math.round(save[key]*100))
      $('output',slider.parentElement!).textContent = slider.value + '%'
    }
    $<HTMLInputElement>('[data-setting="muted"]').checked = save.muted
    $<HTMLInputElement>(`[data-setting="quality"][value="${save.quality}"]`).checked = true
  }
  if (paused) paint?.draw()
  refreshTools()
  if (!game) home()
  if (page==='book') book()
  if (page==='cores') corePanel()
  if (page==='boards') boards()
  if (page==='special') specialPanel()
  starChart?.refresh()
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
