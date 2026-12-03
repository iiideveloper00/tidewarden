import { paceText, type WatchSplit } from './watch-record'
import { OVERDRIVE_STEP, SEAL_REFUND, VANGUARD_WINDOW, WATCH_WARD_COST, type Game } from './game'
import { RELAY_CAPACITY, RELAY_COST, RELAY_REFUND } from './relay'
import { icon, logo } from './icons'
import { daily, CARDS, EVOLUTIONS } from './data'
import { FINAL_WAVE } from './campaign'
import { CAPTAINS, ROTATION, bossAt } from './encounters'
import { rules, specialModes } from './voyage-dock'
import { names, TRIAL_WAVES, stopwatch, type Special } from './voyages'
import { format } from './harbor'
import { PILOT_BOATS } from './pilot-lights'
import { signalLine } from './salvage-dock'
import { orderSignal } from './tide-briefing'
import { oathBattleStatus } from './oath-dock'
import { INTERCEPT_TARGET, INTERCEPT_WINDOW, TIDE_RESERVE_MAX } from './interception'
import { CX, CY } from './space'
import { SPRINT_WAVES, sprintDelta, sprintPaceTarget } from './sprint'
import { captainMarkup, updateCaptainHud } from './captain-hud'

const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
export const pad = (n: number) => String(n).padStart(2, '0')
export const clock = (n: number) => Math.floor(n / 60) + ':' + pad(Math.floor(n) % 60)
const bearings = ['東','東南','南','西南','西','西北','北','東北']
export const bearingAt = (angle: number) => bearings[(Math.round(angle * 4 / Math.PI) + 8) % 8]

export function battleMarkup(game: Game) {
  const m = game.mode
  return `<div class="combat-layout"><aside class="combat-side"><small class="micro">ORBITAL DEFENSE</small><h2>${m === 'daily' ? '每日挑戰' : '守夜航行'}</h2><p>${m === 'daily' ? daily(game.dailyKey).name : '漂流燈塔防衛線'}</p><div class="radar"><i></i>${logo}</div><span class="side-title">守夜數據</span><div class="readout">擊破暗潮<b id="hud-kills"></b></div><div class="readout">連擊<b id="hud-combo"></b></div><div class="readout">守夜時間<b id="hud-time"></b></div><div class="readout">護盾格數<b id="hud-shield"></b></div></aside>
   <div class="arena-shell"><div class="arena-head"><div class="wave-id"><small>${game.sea?'拾燈':m==='rush'?'席次':'波次'}</small><strong id="hud-wave"></strong></div><div class="hull"><div><span>${icon(game.sea?'sun':'shield', 13)}${game.sea?'塔燈':'燈塔耐久'}</span><b id="hud-hp"></b></div><div class="track"><i id="hull-fill"></i></div></div>${game.sea ? '' : '<div class="shield-readout" hidden><span>護盾 <b></b></span><small></small></div>'}<b id="battle-signal"></b></div>
    ${m==='standard' ? '<div class="sailing-strip watch-strip"><span></span><strong></strong></div>' : ''}
    ${m==='daily' ? '<div class="sailing-strip daily-strip"><span></span><strong></strong></div>' : ''}
    ${typeof m==='string' && specialModes.includes(m as Special) ? '<div class="sailing-strip mode-strip"><span>'+names[m]+'</span><strong id="mode-signal">'+(game.trial ? rules(game.trial).map(([name])=>name).join(' · ') : '')+'</strong></div>' : ''}
    ${game.weather ? `<div class="sailing-strip" style="--accent:${game.weather.sector.color}"><span>${game.weather.sector.name} · 深潮 ${game.depth}</span><strong id="weather-signal"></strong></div>` : ''}
    <div class="field"><canvas id="arena" tabindex="0" aria-label="戰場。拖曳控制光核，按底部按鈕施放星潮爆發。"></canvas><div id="rejoin-signal" role="status" hidden></div>${game.sea ? '' : `${captainMarkup}<div class="field-readouts"><div class="field-status"><span id="field-remaining" hidden></span>${m === 'standard' ? '<span id="field-oath" hidden></span>' : ''}${game.canCounterCurrent ? '<span id="field-opening" hidden></span><span id="field-pace" hidden></span>' : ''}</div><div id="field-chain" hidden><b></b><span id="overdrive-clock" hidden></span><progress max="100" aria-label="連擊剩餘時間"></progress></div></div>`}${game.passage ? '<div id="pilot-signal" hidden>'+icon('flag',18)+'<div><small>'+PILOT_BOATS[game.passage.sector]+'</small><span role="status"></span></div><b></b></div>' : ''}</div>
    ${game.sea ? '' : `<div class="defense-bar"><div class="intercept-strip"><span>${game.canCounterCurrent ? '攔彈反潮' : '連續攔彈'}</span><b id="intercept-count"></b><progress class="intercept-meter" max="${INTERCEPT_WINDOW}" value="0" aria-label="續攔剩餘時間"></progress><small id="intercept-clock"></small><b id="tide-reserve" hidden></b><b id="surge-seal" hidden>潮印就緒</b></div>${game.canCounterCurrent ? '<button id="relay" data-action="relay" aria-describedby="relay-tip"><strong>留燈擋彈</strong><small id="relay-tip"></small></button>' : ''}</div>`}
    <div class="thumb-bar"><button class="pause-pad" data-action="pause" aria-label="暫停">${icon('pause', 20)}</button><button id="burst" data-action="burst"><span class="burst-icon">${icon('bolt', 22)}</span><span class="burst-text"><strong>星潮爆發</strong><small id="burst-tip"></small></span><b id="hud-tide"></b><i id="tide-fill"></i></button>${game.sea ? '' : '<button id="repair-tide" data-action="repair-tide" aria-describedby="repair-tip"><strong>回護</strong><small id="repair-tip"></small></button>'}</div><div class="wavefront" aria-hidden="true" hidden></div>
   </div><aside class="combat-side right"><span class="side-title">本局裝配</span><div id="loadout"></div><span class="side-title boss-title">首領訊號</span><p id="next-boss"></p><p class="combat-tip">${icon('hand', 16)}拖曳移動光核<br>雙擊釋放滿蓄潮汐</p></aside></div>`
}

export function loadoutMarkup(g: Game) {
  const up = CARDS.filter((c) => g.lv(c.id))
  return up.length
    ? up.map((c) => {
      const evolution = EVOLUTIONS.find(e => e.base === c.id && g.lv(e.id))
      return `<span>${icon(c.icon, 13)}${evolution?.name ?? c.name} <b>${evolution ? '進化' : g.lv(c.id)}</b></span>`
    }).join('')
    : '<p class="muted">通過第一波後選擇升級。</p>'
}

export function updateHud(g: Game, lastHud: string, force: boolean, paidOrders = 0, rejoining = false, paceTarget?: WatchSplit, sprintMark?: number, samePlan = false) {
  const pace = document.getElementById('field-pace')
  if (pace) {
    const combat = paceTarget?.combatMs !== undefined
    const target = paceTarget?.combatMs ?? paceTarget?.ms
    const cleared = g.combatSeconds
    const elapsed = (combat ? cleared : undefined) ?? g.waveTime
    const remaining = (target ?? 0) - Math.round(elapsed * 1000)
    const closing = target !== undefined && remaining >= 0 && remaining < 3000 &&
      (cleared === undefined || !combat)
    const now = Math.round(g.time * 1000)
    const practice = g.sprintPractice !== undefined
    const medal = g.mode === 'sprint' && !practice ? sprintPaceTarget(now, g.wave) : undefined
    const rank = sprintMark === undefined || now > sprintMark ? medal : undefined
    const parallelRank = rank ? undefined : medal
    const rankLabel = g.wave === SPRINT_WAVES.length ? '截止' : '配速'
    const secondsLeft = (ms: number) => (Math.ceil(ms / 100) / 10).toFixed(1)
    const sprintRemaining = (rank?.ms ?? sprintMark ?? 0) - now
    const benchmark = practice ? '演練最佳' : samePlan ? '同補給基準' : '累計基準'
    const sprintLabel = sprintMark === undefined && !rank ? '' : sprintRemaining >= 0
      ? (rank ? '距' + rank.name + rankLabel + ' ' : '距' + benchmark + ' ') + secondsLeft(sprintRemaining) + ' 秒'
        + (parallelRank ? ' · ' + parallelRank.name + ' ' + secondsLeft(parallelRank.ms - now) + ' 秒' : '')
      : '較' + benchmark + ' ' + sprintDelta(-sprintRemaining)
    const label = g.phase !== 'battle' || rejoining ? '' : sprintMark !== undefined || rank
      ? sprintLabel
      : cleared !== undefined && (combat || target === undefined)
        ? '清敵 ' + cleared.toFixed(1) + ' 秒' + (target === undefined ? '' : ' · ' + paceText(-remaining))
        : target === undefined ? ''
          : remaining >= 0 ? (combat ? '距清敵基準 ' : '距全波基準 ') +
              (closing ? (Math.ceil(remaining / 100) / 10).toFixed(1) : Math.ceil(remaining / 1000)) + ' 秒'
            : '超過基準 ' + Math.ceil(-remaining / 1000) + ' 秒'
    if (pace.textContent !== label) {
      pace.textContent = label
      pace.hidden = !label
    }
    const sprintClosing = Math.min(sprintRemaining, parallelRank ? parallelRank.ms - now : Infinity) < 3000
    const state = sprintMark !== undefined || rank ? sprintRemaining < -50 ? 'late' : sprintClosing ? 'closing' : 'live'
      : cleared !== undefined && combat ? remaining >= 50 ? 'ahead' : remaining <= -50 ? 'late' : 'even'
      : remaining < 0 && target !== undefined ? 'late' : closing ? 'closing' : 'live'
    if (pace.dataset.state !== state) pace.dataset.state = state
  }
  const chain = g.combo > 1 ? Math.ceil(100 * Math.max(0, g.comboTime) / g.comboWindow) : 0
  const burstReady = !rejoining && g.canBurst
  let burstTip = '擊破與攔彈蓄潮'
  let bossFinish = false
  const breachCharging = !rejoining && g.tide < 100 && g.breachBurstBonus > 0
  let repairTip = g.tideRepairAmount > 0 ? '＋' + Math.ceil(g.tideRepairAmount) + ' 耐久' : '塔身完好'
  let hostile = 0, nearby = 0
  if (g.canRepairTide || (g.tide >= 100 && !g.sea)) {
    const radiusSquared = g.tideRepairRadius ** 2
    for (const p of g.bullets.items) {
      if (!p.alive || !p.enemy) continue
      hostile++
      if ((p.x - CX) ** 2 + (p.y - CY) ** 2 <= radiusSquared) nearby++
    }
  }
  updateCaptainHud(g, rejoining, hostile)
  if (g.sea) burstTip = g.tide >= 100 ? '輕點引來附近燈火' : '水波正在散開'
  else if (g.tide >= 100) {
    const boss = g.boss
    if (boss?.alive) {
      bossFinish = g.burstBossDamage(boss) >= boss.hp
      const percent = Math.round(100 * g.burstBossDamage(boss) / boss.max)
      burstTip = g.breachBurstBonus ? (bossFinish ? '破潮 · 可擊破' : '破潮 · 首領 −' + percent + '%')
        : bossFinish ? '可擊破首領' : '首領耐久 −' + percent + '%'
    } else {
      let targets = 0
      for (const e of g.enemies.items) {
        if (e.alive && (e.boss < 0 || g.burstBossDamage(e) >= e.hp)) targets++
      }
      burstTip = targets && hostile ? '清 ' + targets + ' 敵 · ' + hostile + ' 彈'
        : targets ? '可擊破 ' + targets + ' 隻' : hostile ? '可清除 ' + hostile + ' 發敵彈'
        : g.burstHeal > 0 ? '可修復 ' + Math.ceil(g.burstHeal) + ' 耐久' : '滿潮 · 等待敵群'
    }
  }
  const repairCost = g.repairTideCost
  const emergency = repairCost < 100
  if (g.canRepairTide) {
    const heal = '＋' + Math.ceil(g.tideRepairAmount)
    repairTip = nearby ? heal + ' · 清彈 ' + nearby
      : emergency ? heal + ' · 耗' + repairCost + '%'
        : g.canCounterCurrent ? heal + ' · 擋 1 發' : repairTip
  } else if (g.criticalHull) repairTip = '還差 ' + Math.ceil(repairCost - g.tide) + '% 潮汐'
  if (breachCharging) burstTip = '破綻中 · 差 ' + Math.ceil(100 - g.tide) + '%'
  if (g.surgeSeal && g.tide < 100 && !breachCharging) burstTip = '滿潮可回流 ＋' + SEAL_REFUND + '%'
  const wardClock = Math.ceil(g.repairWardTime * 2) / 2
  const wardThreat = !rejoining && !g.canRepairTide && g.watchWardThreat
  const watchWard = !!wardThreat && g.tide >= WATCH_WARD_COST
  if (wardThreat) {
    const bearing = bearingAt(Math.atan2(wardThreat.y - CY, wardThreat.x - CX))
    repairTip = watchWard ? bearing + '方 · 耗' + WATCH_WARD_COST + '%'
      : '尚差 ' + Math.ceil(WATCH_WARD_COST - g.tide) + '%'
  } else if (wardClock && !g.canRepairTide) repairTip = '擋 1 發 · ' + wardClock + ' 秒'
  if (!g.sea) {
    const overdrive = g.overdriveTime
    let remaining = 0
    let last
    if (g.trackingStragglers) {
      for (const enemy of g.enemies.items) {
        if (!enemy.alive) continue
        remaining++
        last = enemy
      }
    }
    if (g.canCounterCurrent && remaining > 1) last = g.sweepTarget()
    let bearing = ''
    if (last && (remaining === 1 || g.canCounterCurrent && remaining <= 3) && g.canMarkStraggler(last)) {
      bearing = ' · '+bearingAt(Math.atan2(last.y - CY, last.x - CX))+'方'
      if (g.canCounterCurrent) bearing += g.inMainRange(last) ? ' · 射程內' : ' · 往該側靠近'
    }
    const tail = $('#field-remaining')
    const incoming = g.reinforcementAngle
    const threat = g.afterwaveThreat
    const lead = !rejoining && g.pursuitTarget
    const approach = !rejoining ? g.pursuitBearing : undefined
    const aligned = approach !== undefined && g.pursuitAligned
    const earned = !rejoining && g.waveTime < g.pursuitFlashUntil
    const arrival = (Math.max(1, Math.ceil(g.spawnTime * 10)) / 10).toFixed(1)
    const label = threat ? '餘彈 ' + threat.count + ' · ' +
        bearingAt(Math.atan2(threat.first.y - CY, threat.first.x - CX)) + '方 · ' +
        (Math.max(1, Math.ceil(threat.time * 10)) / 10).toFixed(1) + ' 秒'
      : g.afterwavePilot ? '清場 · 燈船靠港中'
      : earned ? '截鋒成功' + (g.pursuitReward ? ' · 蓄潮 ＋' + Number(g.pursuitReward.toFixed(1)) + '%' : ' · 潮已滿')
      : lead ? '擊破先鋒 · ' + (Math.ceil(g.pursuitTime * 10) / 10).toFixed(1) + ' 秒'
      : approach !== undefined ? bearingAt(approach) + '方' + (aligned ? ' · 截鋒就緒' : ' · 外圈迎擊') + ' ' + arrival + ' 秒'
      : remaining > 0 ? '殘敵 ' + remaining + bearing
      : g.canCounterCurrent && g.budget > 0
        ? '增援 ' + g.budget + (incoming === undefined ? '' : ' · ' + bearingAt(incoming) + '方 · ' + arrival + ' 秒')
        : ''
    if (tail.textContent !== label) {
      tail.textContent = label
      tail.hidden = !label
    }
    tail.classList.toggle('afterwave-threat', !!threat)
    tail.classList.toggle('afterwave-pilot', !threat && g.afterwavePilot)
    tail.classList.toggle('pursuit-ready', !threat && !g.afterwavePilot && (aligned || !!lead || earned))
    const opening = document.getElementById('field-opening')
    if (opening) {
      const tactic = g.phase !== 'battle' ? '' : g.openingTime > 0 ? '突擊 · '+Math.ceil(g.openingTime)+' 秒'
        : g.openingGuard > 0 ? '潮幕 · '+g.openingGuard+' 點' : ''
      const bearing = g.vanguardBearing
      const vanguard = !rejoining && g.phase === 'battle' && bearing !== undefined
        ? '先手炮 · ' + bearingAt(bearing) + '方 ' + Math.ceil(VANGUARD_WINDOW - g.waveTime) + ' 秒' : ''
      const label = tactic && vanguard ? tactic + ' · ' + vanguard : tactic || vanguard
      if (opening.textContent !== label) {
        opening.textContent = label
        opening.hidden = !label
      }
    }
    const combo = $('#field-chain')
    const value = combo.querySelector('b')!
    const progress = combo.querySelector('progress')!
    const streak = chain ? '×' + g.combo + (g.carryingCombo ? g.budget > 0 ? ' · 接力' : ' · 掃尾'
      : g.canCounterCurrent ? '／' + (Math.floor(g.combo / OVERDRIVE_STEP) + 1) * OVERDRIVE_STEP + ' 超頻' : ' 連擊') : ''
    if (value.textContent !== streak) {
      value.textContent = streak
    }
    combo.hidden = !streak && !overdrive
    const overdriveClock = $('#overdrive-clock')
    const overdriveLabel = overdrive > 0 ? '超頻 · ' + Math.ceil(overdrive) + ' 秒' : ''
    if (overdriveClock.textContent !== overdriveLabel) {
      overdriveClock.textContent = overdriveLabel
      overdriveClock.hidden = !overdriveLabel
    }
    progress.hidden = !chain
    if (progress.value !== chain) progress.value = chain
    combo.classList.toggle('overdrive', overdrive > 0)
    combo.classList.toggle('carrying', g.carryingCombo)
    combo.classList.toggle('expiring', chain > 0 && chain <= 25)
    const meter = $<HTMLProgressElement>('.intercept-meter')
    const time = Math.round(g.interceptTime * 10) / 10
    if (meter.value !== time) meter.value = time
  }
  if (g.canCounterCurrent) {
    const relay = $<HTMLButtonElement>('#relay')
    const light = g.relay
    const shift = g.canShiftRelay
    const seconds = light ? Math.ceil(light.remaining) : 0
    const shifted = shift ? Math.ceil(g.shiftedRelayTime) : seconds
    const forecast = rejoining ? undefined : g.relayPlacementForecast
    const tip = forecast ? '預接 ' + forecast + ' 發' + (light ? ' · ' + shifted + ' 秒' : ' · ' + RELAY_COST + '%')
      : light ? light.capacity + ' 發 · ' + seconds + (shifted > seconds ? '→' + shifted : '') + ' 秒'
      : g.relayRefund > 0 ? (g.relayCatches < RELAY_CAPACITY ? '收燈 ＋' : '回潮 ＋') + Math.round(g.relayRefund * 10) / 10 + '%'
        : g.relayPlaced ? '本波攔 ' + g.relayCatches + ' 發' : RELAY_COST + '% · 返' + RELAY_REFUND + '%'
    const disabled = rejoining || !(light ? shift : g.canPlaceRelay)
    const title = relay.querySelector('strong')!
    const action = !light ? g.relayCatches >= RELAY_CAPACITY ? '滿燈' : '留燈擋彈'
      : g.relayShifted ? '留燈已移' : shift ? '移燈續亮' : '出圈可移'
    if (title.textContent !== action) title.textContent = action
    if (relay.disabled !== disabled) relay.disabled = disabled
    relay.classList.toggle('deployed', !!light)
    relay.classList.toggle('forecast', !!forecast)
    relay.classList.toggle('shift-ready', shift)
    relay.classList.toggle('refunded', g.relayRefund > 0)
    const status = $('#relay-tip')
    if (status.textContent !== tip) status.textContent = tip
  }
  const shieldLevel = g.lv('shield')
  const shieldClock = g.shield < shieldLevel ? Math.max(1, Math.ceil(g.shieldTime)) : 0
  const precision = g.time < g.precisionUntil
  const switchLabel = rejoining ? '' : g.time < g.switchUntil ? '換線成功'
    : g.laneSwitchTime > 0 ? '換線 ' + Math.ceil(g.laneSwitchTime) + ' 秒' : ''
  const relayLinked = !rejoining && g.time < g.relayLinkFlash
  const relayLink = rejoining ? 0 : Math.ceil(g.relayLinkTime)
  const riposte = Math.ceil(g.firstRiposteTime)
  const riposteCount = g.riposteCount
  const sweepFeedback = g.counterLastSweep && g.counterCurrent && g.time < g.counterCurrent.until + 0.5
    ? g.counterLastSweep : 0
  const pilotClock = g.pilot && (g.afterwavePilot
    ? (Math.ceil(g.pilot.remaining * 10) / 10).toFixed(1)
    : String(Math.ceil(g.pilot.remaining)))
  const key = [
    burstTip, burstReady, bossFinish, repairTip, repairCost, g.criticalHull, g.canRepairTide, wardClock, !!wardThreat, watchWard, g.watchWard, rejoining, precision, switchLabel, relayLink, relayLinked, riposte, riposteCount, g.tideReserve, g.surgeSeal,
    g.wave,
    g.kills,
    Math.ceil(g.hp),
    g.maxHp,
    Math.floor(g.tide),
    g.shield,
    shieldLevel,
    shieldClock,
    Math.floor(g.time),
    g.combo,
    g.interceptCount,
    Math.ceil(g.interceptTime),
    g.canCounterCurrent && !!g.counterCurrent && g.time < g.counterCurrent.until, sweepFeedback,
    g.spawned,
    g.budget,
    g.musicScene,
    g.weather?.stage,
    g.mode==='rush' || g.mode === 'sprint' ? Math.floor(g.time*10) : '',
    g.sea?.count,
    g.pilot?.stage, pilotClock, g.pilot?.farewell === 1,
    g.hullLoss, g.oathProgress, g.wavePrecisionBlocks, g.salvage?.stage, g.salvage?.bearing, g.salvage?.close,
    g.salvage && Math.ceil(g.salvage.remaining), g.salvage && Math.floor(g.salvage.progress * 10),
    g.dailyKey && [g.waves, g.bestClean, g.bestCombo, g.blocks, g.bursts, paidOrders].join(','),
  ].join('/')
  if (!force && key === lastHud) return lastHud
  if (g.mode === 'standard') {
    const strip = $('.watch-strip'), [left, right] = signalLine(g)
    strip.dataset.kind = g.salvage?.kind ?? ''
    strip.dataset.stage = g.crossfire ? 'crossfire' : g.surge ? 'surge' : g.salvage?.stage ?? ''
    strip.firstElementChild!.textContent = left
    strip.lastElementChild!.textContent = g.crossfire && g.budget > 0 ? '下一批 · '+bearingAt(g.crossfireAngle)+'方' : right
    const oath = $('#field-oath')
    const text = oathBattleStatus(g)
    if (oath.textContent !== text) {
      oath.textContent = text
      oath.hidden = !text
    }
    oath.classList.toggle('oath-missed', g.oathGuardFailed)
  }
  if (g.dailyKey) {
    const strip = $('.daily-strip'), [left, right] = orderSignal(g, paidOrders)
    if (strip.firstElementChild!.textContent !== left) strip.firstElementChild!.textContent = left
    if (strip.lastElementChild!.textContent !== right) strip.lastElementChild!.textContent = right
  }
  $('#hud-wave').textContent = g.sea ? String(g.sea.count) : pad(g.wave) + (g.passage ? '／'+FINAL_WAVE : g.mode==='rush' ? '／8' : g.mode === 'sprint' ? '／'+SPRINT_WAVES.length : g.trial ? '／'+TRIAL_WAVES : '')
  if (g.mode==='rush') $('#mode-signal').textContent=stopwatch(g.splits.length===8 ? g.splits[7] : Math.round(g.time*1000))
  else if (g.mode === 'sprint') $('#mode-signal').textContent = (g.sprintPractice === undefined ? '' : '演練 · ') + SPRINT_WAVES[g.wave - 1].name + ' · ' + stopwatch(Math.floor(g.time * 10) * 100).slice(0, -1)
  else if (g.sea) $('#mode-signal').textContent=clock(g.time)
  if (g.weather) {
    const w = g.weather
    $('#weather-signal').textContent = w.stage === 'calm' ? w.sector.weather + ' · 平靜' : w.stage === 'warning' ? w.sector.weather + '將至' : w.sector.alarm
    const p = g.pilot, signal = $('#pilot-signal')
    signal.hidden = !p || p.stage === 'waiting' || p.farewell === 1
    if (p && !signal.hidden) {
      const text = p.stage === 'home' ? '燈船入港 · 燈芯 ＋1' : p.stage === 'missed' ? '船已離開 · 繼續守塔' :
        '光核靠近' + (p.stage === 'meet' ? '① ' : '② ') + p.target.bearing + '方航燈'
      const label = signal.querySelector('span')!
      if (label.textContent !== text) label.textContent = text
      signal.dataset.stage = p.stage
      signal.querySelector('b')!.textContent = p.stage === 'meet' || p.stage === 'guide' ? pilotClock + ' 秒' : ''
    }
  }
  $('#hud-hp').textContent = g.sea ? '長明' : Math.ceil(g.hp) + ' / ' + g.maxHp
  $('#hull-fill').style.width = (100 * g.hp) / g.maxHp + '%'
  $('#hud-kills').textContent = format(g.kills)
  $('#hud-time').textContent = clock(g.time)
  $('#hud-combo').textContent = g.combo > 1 ? '× ' + g.combo : '—'
  const signal = $('#battle-signal')
  signal.dataset.scene = g.musicScene
  signal.textContent = { battle: '巡航', crisis: '危機', boss: '首領', burst: '爆發', zen:'靜海' }[g.musicScene]
  $('#hud-shield').textContent = String(g.shield)
  if (!g.sea) {
    const shield = $('.shield-readout')
    shield.hidden = !(g.shield || shieldLevel || g.perm('guard'))
    shield.dataset.empty = String(g.shield === 0)
    shield.querySelector('b')!.textContent = String(g.shield)
    shield.querySelector('small')!.textContent = shieldClock ? shieldClock + ' 秒回充' : shieldLevel ? '已充滿' : g.shield ? '啟航護盾' : '已耗盡'
  }
  $('#hud-tide').textContent = g.sea ? g.sea.cooldown>0 ? Math.ceil(g.sea.cooldown)+' 秒' : '就緒' : Math.floor(g.tide)+'%'
  const burst = $<HTMLButtonElement>('#burst')
  burst.disabled = !burstReady
  burst.querySelector('strong')!.textContent = g.surgeSeal ? '潮印爆發' : '星潮爆發'
  burst.classList.toggle('sealed-skill', g.surgeSeal)
  burst.classList.toggle('ready', !burst.disabled)
  burst.classList.toggle('breach-ready', burstReady && g.breachBurstBonus > 0 && !bossFinish)
  burst.classList.toggle('breach-charging', breachCharging)
  burst.classList.toggle('finisher-ready', burstReady && bossFinish)
  $('#tide-fill').style.width = g.tide + '%'
  $('#burst-tip').textContent = burstTip
  if (!g.sea) {
    const count = $('#intercept-count')
    count.textContent = g.interceptCount + '／' + INTERCEPT_TARGET
    const primed = g.canCounterCurrent && g.interceptCount === INTERCEPT_TARGET - 1
    count.previousElementSibling!.textContent = primed ? '下發反潮' : relayLink ? '合防 ' + relayLink + ' 秒'
      : switchLabel || (g.canCounterCurrent ? '攔彈反潮' : '連續攔彈')
    count.parentElement!.classList.toggle('active', g.interceptCount > 0)
    const counter = g.canCounterCurrent && g.counterCurrent && g.time < g.counterCurrent.until
    count.parentElement!.classList.toggle('countering', !!counter)
    count.parentElement!.classList.toggle('precision', precision || riposte > 0)
    count.parentElement!.classList.toggle('lane-switch', !primed && !!switchLabel)
    const interceptClock = $('#intercept-clock')
    count.parentElement!.classList.toggle('relay-link', !!relayLink || relayLinked)
    interceptClock.textContent = relayLinked ? '雙線合防 · 超頻' : sweepFeedback ? '反潮掃彈 ' + sweepFeedback + ' 發'
      : riposte ? '折潮箭 ×'+riposteCount+' · '+(riposteCount === 2 ? '先 ' : '')+riposte+' 秒'
      : relayLink ? '換線精準攔截'
      : precision ? '精準攔截' : counter ? '沿彈道反擊'
      : g.interceptCount ? Math.ceil(g.interceptTime) + ' 秒內續攔' : '循金箭頭攔彈'
    const reserve = $('#tide-reserve')
    reserve.hidden = g.tideReserve === 0
    reserve.textContent = g.tideReserve ? '餘潮 ＋' + Math.round(g.tideReserve * 10) / 10 + '%' : ''
    reserve.classList.toggle('full', g.tideReserve >= TIDE_RESERVE_MAX)
    const repair = $<HTMLButtonElement>('#repair-tide')
    repair.disabled = rejoining || !(g.canRepairTide || watchWard)
    $('.hull').classList.toggle('critical', g.criticalHull)
    $('.hull span').lastChild!.textContent = g.criticalHull ? '塔身告急' : '燈塔耐久'
    repair.classList.toggle('emergency-ready', emergency && g.canRepairTide && !repair.disabled)
    $('#surge-seal').hidden = !g.surgeSeal
    const warding = g.watchWardTime > 0 && !g.canRepairTide
    repair.dataset.action = wardThreat || warding ? 'watch-ward' : 'repair-tide'
    $('#repair-tide strong').textContent = wardThreat || warding ? '預護' : g.surgeSeal ? '潮印回護' : emergency ? '緊急回護' : '回護'
    repair.classList.toggle('sealed-skill', g.surgeSeal && !wardThreat && !warding)
    repair.classList.toggle('watch-ward-ready', watchWard)
    repair.classList.toggle('warding', wardClock > 0)
    $('#repair-tip').textContent = repairTip
  }
  const next = 5 * Math.ceil(g.wave / 5)
  $('#next-boss').textContent = g.sea ? '水面拾燈' : CAPTAINS[g.mode==='rush' ? ROTATION[g.wave-1] : g.trial?.boss ?? g.weather?.sector.boss ?? bossAt(next)].name
  return key
}
