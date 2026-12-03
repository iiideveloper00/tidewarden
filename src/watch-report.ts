import { RELAY_CAPACITY } from './relay'
import { HULL_CAUSES, type Game, type HullDamage, type WatchEntry } from './game'
import { DRILLS, type Drill } from './drills'
import { WATCH_LOG_LIMIT, comparablePace, paceText, watchSplit, watchTactics, type WatchScore } from './watch-record'
import { oathOutcome } from './oath-dock'
import { OATHS } from './watch-oath'

export function watchComparison(score: WatchScore, previous: WatchScore, fromDeck: boolean) {
  const combat = { compared: 0, faster: 0, delta: 0 }
  const full = { compared: 0, faster: 0, delta: 0 }
  const splits = score.splits.flatMap(split => {
    const pace = comparablePace(split, previous.splits.find(last => last.wave === split.wave))
    if (!pace) return []
    const group = pace.combat ? combat : full
    group.compared++
    if (pace.delta <= -50) group.faster++
    group.delta += pace.delta
    return [{ wave: split.wave, ...pace }]
  })
  const scale = Math.max(500, ...splits.map(split => Math.abs(split.delta)))
  const rows = [['清場波次', score.waves, previous.waves], ['擊破暗潮', score.kills, previous.kills],
    ['精準攔截', score.precision, previous.precision]] as const
  return `<section class="watch-comparison" aria-label="同一來潮成績比較">
    <header><strong>同一來潮 · 成績比較</strong><small>${fromDeck ? '最佳航次' : '對照航次'} → 本次</small></header>
    <dl>${rows.map(([label, current, last]) => {
      const delta = current - last
      const change = delta > 0 ? '＋'+delta : delta < 0 ? '−'+Math.abs(delta) : '持平'
      return `<div><dt>${label}</dt><dd>${last} → <b>${current}</b><span>${change}</span></dd></div>`
    }).join('')}</dl>
    ${([[combat, '清敵'], [full, '全波']] as const).map(([group, label]) => group.compared
      ? `<p class="watch-pace-summary"><b>${label} · ${group.faster}／${group.compared} 波更快</b><span>累計 ${paceText(group.delta)}</span></p>` : '').join('')}
    ${splits.length ? `<details class="pace-breakdown" ${splits.length <= 5 ? 'open' : ''}>
      <summary>逐波快慢</summary>
      <ol>${splits.map(split => {
        const state = split.delta <= -50 ? 'ahead' : split.delta >= 50 ? 'late' : 'even'
        return `<li data-pace="${state}"><span>第 ${split.wave} 波${split.combat ? '' : ' · 全波'}</span>
          <span aria-hidden="true" class="pace-track"><i style="--pace:${100 * Math.abs(split.delta) / scale}%"></i></span>
          <b>${paceText(split.delta)}</b></li>`
      }).join('')}</ol></details>` : ''}
    <button class="secondary retry-baseline" data-action="retry-baseline">再挑戰同一基準</button></section>`
}

export function hullDamageText(damage: HullDamage) {
  return (Object.keys(HULL_CAUSES) as Array<keyof HullDamage>)
    .sort((a, b) => (damage[b] ?? 0) - (damage[a] ?? 0))
    .flatMap(cause => damage[cause] ? [HULL_CAUSES[cause] + ' −' + Math.ceil(damage[cause]!)] : [])
    .join(' · ')
}

export function laneSwitchText(entry?: WatchEntry) {
  return entry?.laneSwitches
    ? '換線攔截 ' + entry.laneSwitches + ' 次' + (entry.switchTide ? ' · ＋' + Number(entry.switchTide.toFixed(1)) + '% 潮汐' : '')
    : ''
}

export function afterwaveText(entry?: WatchEntry) {
  const tail = entry?.afterwave
  if (!tail) return ''
  return [
    tail.blocks && '收尾攔彈 '+tail.blocks+' 發',
    tail.reserve > 0 && '收尾餘潮 ＋'+Math.round(tail.reserve * 10) / 10+'%',
    tail.openingArrow && '留箭接戰 ×1',
    tail.missedArrow === 'damage' && '收尾塔損 · 未能留箭',
    tail.missedArrow === 'precision' && '收尾未精準攔截 · 未能留箭',
    tail.pilot && (entry.pilot === 'home' ? '清場後護送入港'
      : entry.pilot === 'missed' ? '燈船靠港逾時' : '燈船仍在航道'),
  ].filter(Boolean).join(' · ')
}

export function vanguardText(entry?: WatchEntry) {
  return entry?.vanguard === 'fired' ? '已打出先手炮'
    : entry?.vanguard === 'expired' ? '先手炮逾時'
    : entry?.vanguard === 'ready' ? '先手炮未出手' : ''
}

export function nextWatchFocus(game: Game, won: boolean, retired: boolean) {
  if (!game.canCounterCurrent || retired || (!game.hullLoss && !game.blocks && !game.bosses && game.wave < 2)) return ''
  const breach = game.bossBreaches
  const bursts = game.breachBursts
  const drill: Drill = breach || game.wave >= 5 ? 'breach' : game.precisionBlocks >= 2 ? 'relay' : 'intercept'
  const damage = hullDamageText(game.hullDamage)
  const tip = bursts > 0 ? (won ? '再遇到首領時可先蓄滿潮汐，用第三攔再接一次爆發。'
    : '下次把潮汐留到首領下一次破綻，再壓低它的耐久。')
    : breach > 0 ? '你已打開首領破綻。下次在第三攔前存滿潮汐，看到「破潮」就按爆發。'
    : game.wave >= 5 ? '接到兩發後，沿金色扇面找能打中首領的第三發。首領出現破綻時再爆發。'
    : drill === 'relay' ? '箭頭外有藍色虛線圈時，留燈能接那一路。用光核去攔另一側，接滿三發可反潮。'
    : '沿外圈的來彈箭頭移動光核，迎上敵彈。每攔下一發都能蓄潮。'
  return `<section class="next-watch" aria-label="下次守夜">
    <header><strong>下次守夜</strong><span>${breach || bursts ? '破綻 ' + breach + ' · 破潮爆發 ' + bursts : '攔彈 ' + game.blocks + ' 發'}</span></header>
    ${!won && damage ? '<p class="hull-damage">最後一波 · '+damage+'</p>' : ''}
    <p>${tip}</p><button class="secondary" data-action="report-drill" data-id="${drill}">練習${DRILLS[drill].name}</button></section>`
}

function orderName(order: WatchEntry['order']) {
  return order === 'crossfire' ? '裂潮' : order === 'rapid' ? '急潮' : '一般'
}

function splitText(entry: WatchEntry, previous: WatchScore) {
  const last = previous.splits.find(split => split.wave === entry.wave)
  if (!last || !entry.cleared) return ''
  const split = watchSplit(entry)
  if (split.order !== last.order) {
    return '接戰不同 · ' + orderName(last.order) + ' → ' + orderName(split.order)
  }
  const comparison = comparablePace(split, last)
  const pace = comparison ? ' · ' + (comparison.combat ? '清敵 ' : '全波 ') + paceText(comparison.delta) : ''
  return '塔損 ' + last.loss + ' → ' + split.loss + ' · 精準攔截 ' + last.precision + ' → ' + split.precision + pace
}

export function splitRecap(game: Game, previous?: WatchScore) {
  if (!previous) return ''
  const entry = game.watchEntries(false).at(-1)
  if (!entry) return ''
  const comparison = splitText(entry, previous)
  const next = previous.splits.find(split => split.wave === game.wave + 1)
  const recap = comparison ? '<span><b>同潮對照</b> '+comparison+'</span>'
    : game.waves === previous.waves + 1 ? '<span><b>已超過對照航次的清場波數</b></span>' : ''
  const targetMs = next?.combatMs ?? next?.ms
  const target = next ? `<span><b>下波基準</b> ${orderName(next.order)} · ${next.loss ? '塔損 '+next.loss : '無損'} · 精準攔截 ${next.precision}${targetMs === undefined ? '' : ' · '+(next.combatMs === undefined ? '全波 ' : '清敵 ')+(targetMs / 1000).toFixed(1)+' 秒'}</span>`
    : game.waves === previous.waves ? '<span><b>再清一波即可超過對照航次</b></span>' : ''
  const match = next && game.surgeOffer
    ? `<button class="secondary match-tide" data-action="match-tide" data-id="${next.order ?? 'normal'}"
        aria-pressed="${game.nextThreat.order === next.order}">${game.nextThreat.order === next.order ? '已對齊' : '對齊接戰'} · ${orderName(next.order)}</button>` : ''
  return recap || target ? `<div class="watch-split">${recap}${target}${match}</div>` : ''
}

export function watchReport(game: Game, previous?: WatchScore) {
  const entries = game.watchEntries().reverse()
  if (!entries.length) return ''
  return `<details class="watch-log"><summary><strong>逐波戰報</strong><span>${entries[0].wave > WATCH_LOG_LIMIT ? '最近 ' : ''}${entries.length} 波</span></summary>
    <ol>${entries.map(entry => {
      const haul = entry.salvage && (entry.salvage.stage === 'landed' ? entry.salvage.name+'入艙'
        : entry.salvage.stage === 'lost' ? entry.salvage.name+'已漂離' : entry.salvage.name+'尚未入艙')
      const pilot = entry.pilot && (entry.pilot === 'home' ? '燈船入港'
        : entry.pilot === 'missed' ? '燈船已離開' : '燈船未入港')
      const opening = entry.opening && (entry.opening.order === 'rush' ? '突擊 '+entry.opening.value+' 輪'
        : '潮幕擋下 '+Math.ceil(entry.opening.value)+' 點')
      const highlights = [
        entry.combatSeconds !== undefined && '清敵 '+entry.combatSeconds.toFixed(1)+' 秒',
        afterwaveText(entry),
        vanguardText(entry),
        laneSwitchText(entry),
        watchTactics(entry),
        entry.counterSwept && '反潮掃彈 '+entry.counterSwept+' 發',
        entry.sealBursts && '潮印爆發 '+entry.sealBursts+' 次',
        entry.sealRepairs && '潮印回護 '+entry.sealRepairs+' 次',
        entry.order && (entry.order === 'crossfire' ? '裂潮' : '急潮') + (entry.dust ? ' ＋'+entry.dust+' 星塵' : ''),
        haul, !entry.afterwave?.pilot && pilot, opening, entry.relayCatches !== undefined && '留燈攔 '+entry.relayCatches+' 發',
        entry.relayArrow && '滿燈裝填折潮箭',
        entry.relayLink && '雙線合防 · 啟動超頻',
        entry.relayRefund && (entry.relayCatches === RELAY_CAPACITY ? '滿燈回潮 ＋' : '收燈回潮 ＋')+Math.round(entry.relayRefund * 10) / 10+'%',
        entry.wardBlocks && '回護擋彈 '+entry.wardBlocks+' 發',
        entry.emergencyRepair && '已用緊急回護',
        entry.riposteHits > 0 && '折潮箭命中 '+entry.riposteHits+' 發',
        entry.breaches > 0 && '反潮破綻 '+entry.breaches+' 次',
        entry.breachBursts > 0 && '破潮爆發 '+entry.breachBursts+' 次',
        entry.oath && OATHS[entry.oath.id].name+'誓約 · '+oathOutcome(entry.oath, entry.wave, entry.cleared),
      ].filter(Boolean)
      const comparison = previous && splitText(entry, previous)
      const damage = hullDamageText(entry.damage)
      return `<li><header><strong>第 ${entry.wave} 波</strong><span>${entry.cleared ? '已清場' : '未清場'} · ${Math.ceil(entry.seconds)} 秒</span></header>
        <p>擊破 ${entry.kills} · 攔彈 ${entry.blocks}${entry.precision ? '（精準 '+entry.precision+'）' : ''} · ${entry.loss ? '塔損 '+Math.ceil(entry.loss) : '無損'}</p>
        ${damage ? '<p class="hull-damage">'+damage+'</p>' : ''}
        ${entry.card ? '<p>本波裝配 · '+entry.card+'</p>' : ''}
        ${highlights.length ? '<p class="watch-highlight">'+highlights.join(' · ')+'</p>' : ''}
        ${comparison ? '<p class="watch-split"><b>同潮對照</b> '+comparison+'</p>' : ''}</li>`
    }).join('')}</ol></details>`
}
