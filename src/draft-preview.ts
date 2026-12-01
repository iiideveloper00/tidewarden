import type { Card } from './data'
import type { Game } from './game'

export function draftPreview(g: Game, card: Card) {
  const level = g.lv(card.id)
  const next = level + 1
  const change = (before: number, after: number, digits = 0) =>
    before.toFixed(digits) + ' → ' + after.toFixed(digits)
  const split = g.lv('split')
  switch (card.id) {
    case 'power':
      return '主光核單發傷害 ' + change(g.baseShotDamage() * g.mainShotShare(split), g.baseShotDamage(next) * g.mainShotShare(split), 1)
    case 'tempo':
      return '光核基準射速 ' + change(1 / g.shotInterval(), 1 / g.shotInterval(next), 2) + ' 次／秒'
    case 'split':
      return '主光核每輪 ' + change(next, next + 1) + ' 發 · 單發傷害 ' +
        change(g.baseShotDamage() * g.mainShotShare(level), g.baseShotDamage() * g.mainShotShare(next), 1)
    case 'pierce':
      return '單枚光彈最多命中 ' + change(next, next + 1) + ' 個目標'
    case 'seek':
      return '光彈追蹤鄰近暗潮 · 每次校正最多多轉約 7°'
    case 'core':
      return '自動射擊光核 ' + change(g.cores.length, g.cores.length + 1) + ' 顆'
    case 'drone':
      return '獨立射擊蜂機 ' + change(g.drones.length, g.drones.length + 1) + ' 架'
    case 'well':
      return '每 5 秒聚集敵群 · 引力井持續 ' + (2 + next * 0.5) + ' 秒'
    case 'arc':
      return '命中時可連鎖放電 · 最多 ' + next + ' 跳'
    case 'slow':
      return '每 8 秒減緩敵群與敵彈 · 持續 ' + (1.3 + next * 0.48).toFixed(2) + ' 秒'
    case 'blast':
      return '命中時爆炸 · 範圍半徑 ' + (19 + next * 6)
    case 'speed':
      return '光核射程 ＋12 · 光彈基準初速 ＋40'
    case 'shield':
      return '立刻補一格 · 可回充 ' + change(level, next) + ' 格，每格 10 秒'
    case 'crit': {
      const chance = 4 + 10 * level + 2 * g.perm('lens')
      return '雙倍傷害機率 ' + chance + '% → ' + (chance + 10) + '%'
    }
    case 'mass':
      return '主光核單發傷害 ' + change(g.baseShotDamage() * g.mainShotShare(split), g.baseShotDamage(g.lv('power'), next) * g.mainShotShare(split), 1) +
        ' · 彈體變大'
    case 'repair': {
      const repair = Math.ceil(Math.min(14, g.maxHp - g.hp))
      return (repair ? '立即修復 ' + repair + ' 點' : '目前耐久全滿') +
        ' · 波間修復 ' + change(g.waveRecovery(), g.waveRecovery(next)) + ' 點'
    }
    case 'hull':
      return '耐久上限 ' + change(g.maxHp, g.maxHp + g.hullReinforcement) +
        ' · 目前耐久 ＋' + g.hullReinforcement
    case 'nova': {
      const percent = 26 + 8 * level + 1.5 * g.perm('ignite')
      return '爆發削去首領 ' + percent + '% → ' + (percent + 8) + '% 耐久 · 額外修復 5 點'
    }
    case 'mend':
      return '每擊破五隻修復 ' + change(level * 3, next * 3) + ' 點'
    case 'echo':
      return '每 ' + Math.max(2, 7 - next) + ' 輪追加一次齊射'
    case 'push':
      return '光彈每次命中把一般暗潮向外推 ' + next * 4 + ' 單位'
    case 'tide':
      return '擊破時的蓄潮系數 ' + change(100 + 22 * level + 8 * g.perm('charge'), 100 + 22 * next + 8 * g.perm('charge')) + '%'
    case 'blade':
      return '光核撞擊 ' + change(5 + level * 5 + g.perm('edge') * 2, 5 + next * 5 + g.perm('edge') * 2) + ' 傷害 · 攔彈範圍擴大'
    case 'wake':
      return '光核定期放射潮環 · ' + (5 + next * 3) + ' 傷害、半徑 ' + (38 + next * 7)
    default:
      return card.desc
  }
}
