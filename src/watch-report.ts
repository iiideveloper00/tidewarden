import type { Game, WatchEntry } from './game'
import { WATCH_LOG_LIMIT, watchSplit, type WatchScore } from './watch-record'
import { oathOutcome } from './oath-dock'
import { OATHS } from './watch-oath'

export function watchComparison(score: WatchScore, previous: WatchScore, fromDeck: boolean) {
  const rows = [['清場波次', score.waves, previous.waves], ['擊破暗潮', score.kills, previous.kills],
    ['精準攔截', score.precision, previous.precision]] as const
  return `<section class="watch-comparison" aria-label="同一來潮成績比較">
    <header><strong>同一來潮 · 成績比較</strong><small>${fromDeck ? '最佳航次' : '上次'} → 本次</small></header>
    <dl>${rows.map(([label, current, last]) => {
      const delta = current - last
      const change = delta > 0 ? '＋'+delta : delta < 0 ? '−'+Math.abs(delta) : '持平'
      return `<div><dt>${label}</dt><dd>${last} → <b>${current}</b><span>${change}</span></dd></div>`
    }).join('')}</dl></section>`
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
  return '塔損 ' + last.loss + ' → ' + split.loss + ' · 精準攔截 ' + last.precision + ' → ' + split.precision
}

export function splitRecap(game: Game, previous?: WatchScore) {
  if (!previous) return ''
  const entry = game.watchEntries(false).at(-1)
  if (!entry) return ''
  const comparison = splitText(entry, previous)
  const next = previous.splits.find(split => split.wave === game.wave + 1)
  const recap = comparison ? '<span><b>同潮對照</b> '+comparison+'</span>'
    : game.waves === previous.waves + 1 ? '<span><b>已超過對照航次的清場波數</b></span>' : ''
  const target = next ? `<span><b>下波基準</b> ${orderName(next.order)} · ${next.loss ? '塔損 '+next.loss : '無損'} · 精準攔截 ${next.precision}</span>`
    : game.waves === previous.waves ? '<span><b>再清一波即可超過對照航次</b></span>' : ''
  const match = next && game.surgeOffer
    ? `<button class="secondary match-tide" data-action="match-tide" data-id="${next.order ?? 'normal'}"
        aria-pressed="${game.nextThreat.order === next.order}">對齊接戰 · ${orderName(next.order)}</button>` : ''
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
        entry.order && (entry.order === 'crossfire' ? '裂潮' : '急潮') + (entry.dust ? ' ＋'+entry.dust+' 星塵' : ''),
        haul, pilot, opening, entry.relayCatches !== undefined && '留燈攔 '+entry.relayCatches+' 發',
        entry.relayRefund && '滿燈回潮 ＋'+Math.round(entry.relayRefund * 10) / 10+'%',
        entry.wardBlocks && '回護擋彈 '+entry.wardBlocks+' 發',
        entry.riposteHits > 0 && '折潮箭命中 '+entry.riposteHits+' 發',
        entry.oath && OATHS[entry.oath.id].name+'誓約 · '+oathOutcome(entry.oath, entry.wave, entry.cleared),
      ].filter(Boolean)
      const comparison = previous && splitText(entry, previous)
      return `<li><header><strong>第 ${entry.wave} 波</strong><span>${entry.cleared ? '已清場' : '未清場'} · ${Math.ceil(entry.seconds)} 秒</span></header>
        <p>擊破 ${entry.kills} · 攔彈 ${entry.blocks}${entry.precision ? '（精準 '+entry.precision+'）' : ''} · ${entry.loss ? '塔損 '+Math.ceil(entry.loss) : '無損'}</p>
        ${entry.card ? '<p>本波裝配 · '+entry.card+'</p>' : ''}
        ${highlights.length ? '<p class="watch-highlight">'+highlights.join(' · ')+'</p>' : ''}
        ${comparison ? '<p class="watch-split"><b>同潮對照</b> '+comparison+'</p>' : ''}</li>`
    }).join('')}</ol></details>`
}
