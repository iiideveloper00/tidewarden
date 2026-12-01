import { WATCH_LOG_LIMIT, type Game } from './game'

export interface WatchScore {
  seed: number
  waves: number
  kills: number
  precision: number
}

export function watchScore(game: Game): WatchScore {
  return { seed: game.seed, waves: game.waves, kills: game.kills, precision: game.precisionBlocks }
}

export function watchComparison(game: Game, previous: WatchScore) {
  const score = watchScore(game)
  const rows = [['清場波次', score.waves, previous.waves], ['擊破暗潮', score.kills, previous.kills],
    ['精準攔截', score.precision, previous.precision]] as const
  return `<section class="watch-comparison" aria-label="同一來潮成績比較">
    <header><strong>同一來潮 · 成績比較</strong><small>上次 → 本次</small></header>
    <dl>${rows.map(([label, current, last]) => {
      const delta = current - last
      const change = delta > 0 ? '＋'+delta : delta < 0 ? '−'+Math.abs(delta) : '持平'
      return `<div><dt>${label}</dt><dd>${last} → <b>${current}</b><span>${change}</span></dd></div>`
    }).join('')}</dl></section>`
}

export function watchReport(game: Game) {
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
        haul, pilot, opening,
      ].filter(Boolean)
      return `<li><header><strong>第 ${entry.wave} 波</strong><span>${entry.cleared ? '已清場' : '未清場'} · ${Math.ceil(entry.seconds)} 秒</span></header>
        <p>擊破 ${entry.kills} · 攔彈 ${entry.blocks}${entry.precision ? '（精準 '+entry.precision+'）' : ''} · ${entry.loss ? '塔損 '+Math.ceil(entry.loss) : '無損'}</p>
        ${entry.card ? '<p>本波裝配 · '+entry.card+'</p>' : ''}
        ${highlights.length ? '<p class="watch-highlight">'+highlights.join(' · ')+'</p>' : ''}</li>`
    }).join('')}</ol></details>`
}
