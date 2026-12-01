import { ROUTE_FLAGS } from './campaign'
import { cardName } from './data'
import type { Game } from './game'
import { icon } from './icons'
import { WICK_DUST } from './pilot-lights'

export function pennants(mask: number) {
  return '<span class="pennants" aria-hidden="true">'+ROUTE_FLAGS.map(f => '<i class="'+(mask & f.bit ? 'raised' : '')+'"></i>').join('')+'</span>'
}

export function routeFlags(mask: number, fresh = 0) {
  const count = ROUTE_FLAGS.filter(f => f.bit & mask).length
  const reward = ROUTE_FLAGS.reduce((n, f) => n + (f.bit & fresh ? f.dust : 0), 0)
  return `<details class="route-flags"><summary>
    ${pennants(mask)}
    <strong>星域航旗</strong><span>${count}／3</span><i class="flag-chevron">${icon('chevron',14)}</i></summary>
    <ul>${ROUTE_FLAGS.map(f => `<li><i aria-hidden="true" class="pennant ${mask & f.bit ? 'raised' : ''}"></i><div><b>${f.name}</b><small>${f.goal}</small></div><em>${fresh & f.bit ? '本次升旗' : mask & f.bit ? '已升旗' : f.dust ? '首得 ＋'+f.dust+' 星塵' : '待通航'}</em></li>`).join('')}</ul></details>${reward ? '<p class="flag-bounty">首次升旗獎金 <b>＋'+reward+' 星塵</b></p>' : ''}`
}

export function forgeBench(g: Game) {
  const e = g.signature
  if (!e) return ''
  const part = g.signatureCard
  const ready = part?.rarity === 'evolved', evolved = !!g.lv(e.id)
  const primary = Math.min(5, g.lv(e.base)), partner = Math.min(1, g.lv(e.partner))
  const note = evolved ? '進化專武已裝配' : ready ? '選擇黃金卡並確認出航' :
    g.wicks ? '留芯返航，每枚換 '+WICK_DUST+' 星塵。' : g.wave < 3 ? '第三波還有一艘燈船。' : '選專武補給可推進配方。'
  return `<section class="forge-bench" aria-label="領航工坊"><header>${icon('crystal',19)}<strong>${g.keeper!.name}的領航工坊</strong><span>燈芯 <b>${g.wicks}</b></span></header>
    <div class="forge-plan"><strong>${e.name}</strong><span>${g.forgedPart ? g.forgedPart.name + '已達 ' + g.lv(g.forgedPart.id) + ' 級' : note}</span></div>
    <div class="forge-parts"><span>${cardName(e.base)} <b>${primary}/5</b></span><span>${cardName(e.partner)} <b>${partner}/1</b></span></div>
    <div class="forge-meter" aria-hidden="true">${Array.from({length:6},(_,i)=>'<i class="'+((i===5 ? partner : i<primary) ? 'lit' : '')+'"></i>').join('')}</div></section>`
}

export function forgeDock(g: Game) {
  const part = g.signatureCard
  if (g.wicks && part && part.rarity !== 'evolved') {
    return `<div class="forge-dock"><button class="forge-action" data-action="forge" data-id="${part.id}" data-level="${g.lv(part.id)}">${icon('plus',16)}精鍛${part.name}至 ${g.lv(part.id)+1} 級 <b>燈芯 −1</b></button></div>`
  }
  return g.forgedPart ? `<div class="forge-dock"><p role="status">${icon('check',17)}${g.forgedPart.name}已達 ${g.lv(g.forgedPart.id)} 級 · 請選卡</p></div>` : ''
}
