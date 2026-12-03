import { OPENING_COST, OPENING_GUARD, OPENING_RUSH_RATE, OPENING_RUSH_SECONDS, type Game } from './game'
import { dailyOrders, type OrderStats } from './daily-orders'
import { CAPTAINS, SPECIES } from './encounters'
import { icon } from './icons'

export function orderStats(g: Game): OrderStats {
  return { waves:g.waves, clean:g.bestClean, blocks:g.blocks, combo:g.bestCombo, bursts:g.bursts }
}

export function orderCards(day: string, paid: number, stats?: OrderStats, fresh?: number) {
  return '<ul class="tide-orders" aria-label="今日值勤">'+dailyOrders(day).map(o => {
    const banked = !!(paid & o.bit)
    const progress = banked ? o.target : Math.min(stats?.[o.id] ?? 0, o.target)
    const status = (fresh ?? 0) & o.bit ? '本局入帳' : banked ? '已入帳' :
      progress === o.target ? '已達成 · 待返航' : fresh !== undefined ? '未達成' : stats ? '進行中' : '達成後返航入帳'
    const amount = stats ? progress+'／'+o.target : o.target
    return `<li class="${banked ? 'banked' : ''}"><div><strong>${o.name}</strong><span>${o.unit} ${amount} ${o.suffix}</span></div><div><b>＋${o.dust} 星塵</b><small>${banked ? '✓ ' : ''}${status}</small></div>${stats || banked ? `<progress max="${o.target}" value="${progress}" aria-label="${o.name}"></progress>` : ''}</li>`
  }).join('')+'</ul>'
}

export function orderSignal(g: Game, paid: number) {
  const stats = orderStats(g)
  const open = dailyOrders(g.dailyKey).filter(o => !(paid & o.bit))
  const current = open.filter(o => stats[o.id] < o.target).reduce<typeof open[number] | undefined>((best, o) =>
    !best || stats[o.id] / o.target > stats[best.id] / best.target ? o : best, undefined)
  return current ? [current.name, current.unit+' '+stats[current.id]+'／'+current.target]
    : ['今日值勤', open.length ? '目標達成 · 返航入帳' : '三項獎金已入帳']
}

export function openingBriefing(g: Game) {
  if (!g.canCounterCurrent) return ''
  const available = g.canFundOpening
  return `<details class="opening-brief"><summary>${icon('bolt', 16)}<b>開場戰術</b><span id="opening-selection">${openingSelection(g)}</span></summary>
    <p id="opening-budget" role="status">${openingBudget(g)}</p>
    <div role="group" aria-label="下一波開場戰術">
      <button data-action="opening-order" data-id="rush" aria-pressed="${g.queuedOpening === 'rush'}" ${available ? '' : 'disabled'}>
        <strong>突擊</strong><small>前 ${OPENING_RUSH_SECONDS} 秒光核射速 ＋${Math.round((OPENING_RUSH_RATE - 1) * 100)}%</small>
      </button>
      <button data-action="opening-order" data-id="guard" aria-pressed="${g.queuedOpening === 'guard'}" ${available ? '' : 'disabled'}>
        <strong>潮幕</strong><small>本波吸收 ${OPENING_GUARD} 點塔損</small>
      </button>
    </div></details>`
}

export function openingSelection(g: Game) {
  return g.queuedOpening === 'rush' ? '已選突擊' : g.queuedOpening === 'guard' ? '已選潮幕'
    : g.canFundOpening ? '可用 · 耗 '+OPENING_COST+'%' : '潮汐不足'
}

export function openingBudget(g: Game) {
  const tide = Math.floor(g.tide)
  const reserve = Number(g.tideReserve.toFixed(1))
  if (!g.queuedOpening) return '蓄潮 '+tide+'% · 餘潮 '+reserve+'%。戰術需 '+OPENING_COST+'%，優先消耗餘潮。'
  const remaining = Math.floor(g.tide - g.openingTideCost)
  const remainingReserve = Number((g.tideReserve - g.openingReserveCost).toFixed(1))
  return '確認出航後 · 蓄潮 '+remaining+'% · 餘潮 '+remainingReserve+'%。再點一次可取消。'
}

export function tideBriefing(g: Game) {
  const next = g.nextThreat
  const captain = next.captain === undefined ? undefined : CAPTAINS[next.captain]
  const species = next.front || next.debut < 0 ? undefined : SPECIES[next.debut]
  const headline = captain?.name ?? next.front?.name ?? species?.name ?? (next.elite ? '菁英混編' : '周邊來潮')
  const title = next.order === 'crossfire' ? '裂潮已接' : next.order === 'rapid' ? '急潮已接' : headline
  const bearings = ['東','東南','南','西南','西','西北','北','東北']
  const firstSide = next.bearing === undefined ? '' : bearings[next.bearing]+'方'
  const oppositeSide = next.bearing === undefined ? '' : bearings[(next.bearing+4)%8]+'方'
  const approach = firstSide ? '前隊約從'+firstSide+'靠近，另一隊從'+oppositeSide+'跟進。' : ''
  const lines = [captain?.tip, captain && g.canCounterCurrent && '三連攔的反潮若打中首領，可在三秒內追擊破綻。',
    next.order === 'crossfire' && '兩側交替來襲。'+approach+'跟著紫色雙箭頭換邊。',
    next.order === 'rapid' && '增援間隔縮短 40%。可先蓄滿潮汐，等敵群聚集再爆發。',
    next.openingFront && next.order !== 'crossfire' && next.bearing !== undefined && '前隊約從'+bearings[next.bearing]+'方靠近，循戰場邊緣的藍色單箭頭迎擊。',
    next.front && next.front.notice+'。'+(next.order === 'crossfire' ? '' : approach), species && species.tip,
    next.elite && '菁英混入敵群。厚甲可用撞擊或範圍攻擊突破，反射彈可用光核攔下。'].filter(Boolean)
  return `<details class="tide-brief"><summary>${icon('aim',16)}<span>第 ${next.wave} ${g.mode === 'rush' ? '席' : '波'} · ${title}${firstSide ? ' <span class="tide-bearing">· '+firstSide+'</span>' : ''}</span></summary>
    <div>${(lines.length ? lines : ['暗潮將從不同方向接近。跟著拇指移動光核，可以提早開火。']).map(line => '<p>'+line+'</p>').join('')}</div></details>`
}
