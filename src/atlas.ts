import { CHART_HEIGHT } from './atlas-art'
import { DEPTH_RULES, FINAL_WAVE, KEEPERS, SECTORS, depthLimit, keeperOpen, sectorOpen, type Passage } from './campaign'
import { cardName, type Save } from './data'
import { CAPTAINS, SPECIES } from './encounters'
import { icon } from './icons'
import { pennants, routeFlags } from './pilot-dock'

const number = (n: number) => String(n).padStart(2, '0')
export const keeperArt = (id: number) => `<canvas aria-hidden="true" data-keeper="${id}" width="100" height="116"></canvas>`
function sectorStatus(save: Save, i: number) {
  const best = save.campaign.clears[i]
  return best >= 0 ? '已通航 · 深潮 ' + best : sectorOpen(save.campaign, i) ? '可出航' : '航線未開'
}

export function mapMarkup(save: Save, route: Passage) {
  const nodes = SECTORS.map((s, i) =>
    `<button class="star-node ${i % 2 ? 'east' : 'west'}" data-action="sector" data-id="${i}"
      style="--accent:${s.color};top:${(82 + i * 126) / CHART_HEIGHT * 100}%" aria-pressed="${route.sector === i}">
      <span class="star-orbit"><canvas data-planet="${i}" width="112" height="92" aria-hidden="true"></canvas></span>
      <span class="node-caption"><small>星域 ${number(i + 1)}${pennants(save.campaign.flags[i])}</small><strong>${s.name}</strong><em>${sectorStatus(save, i)}</em></span></button>`,
  ).join('')
  return `<div class="chart-scroll" tabindex="0" aria-label="戰役航線，可上下滑動選取五個星域"><div class="chart-sheet"><canvas class="chart-paper" width="720" height="${CHART_HEIGHT * 2}" aria-hidden="true"></canvas>${nodes}</div></div>
    <div id="route-detail">${routeDetails(save, route)}</div><div id="route-actions">${routeActions(save,route)}</div>`
}
export function routeActions(save: Save, route: Passage) {
  const open = sectorOpen(save.campaign, route.sector)
  const label = open ? '出航 · ' + SECTORS[route.sector].name : '通過' + SECTORS[route.sector - 1].name + '後開放'
  return `<button class="secondary route-back" data-action="back" aria-label="返回甲板">${icon('chevron',18)}</button>
    <button class="primary chart-launch" style="--accent:${SECTORS[route.sector].color}" data-action="campaign-start" ${open ? '' : 'disabled'}>${icon(open ? 'play' : 'branch',16)}${label}</button>`
}
export function routeDetails(save: Save, route: Passage) {
  const { sector, depth } = route, s = SECTORS[sector], k = save.campaign.keeper
  return `<section class="route-card" style="--accent:${s.color}" aria-label="所選星域">
    <div class="route-head"><div><small>星域 ${number(sector + 1)}<i></i>${FINAL_WAVE} 波航程</small><h3>${s.name}</h3></div><span class="weather-label">${icon('activity',15)}${s.weather}</span></div>
    <p class="route-tip">${s.tip}</p>
    <div class="route-foes"><canvas data-tile="boss${s.boss}" width="64" height="64" aria-hidden="true"></canvas><div><strong>終點首領 · ${CAPTAINS[s.boss].name}</strong><p>${s.kinds.map(k => SPECIES[k].name).join('、')}</p></div></div>
    ${routeFlags(save.campaign.flags[sector])}
    <div class="route-options"><button data-action="keepers">${keeperArt(k)}<span><small>守夜人</small><b>${KEEPERS[k].name}</b></span>${icon('chevron',14)}</button>
    <button data-action="depths">${icon('layers',21)}<span><small>深潮等級</small><b>${number(depth)} <em>/ 10</em></b></span>${icon('chevron',14)}</button></div></section>`
}

export function crewMarkup(save: Save, id: number) {
  const k = KEEPERS[id], open = keeperOpen(save.campaign, save.kills, id), equipped = save.campaign.keeper === id
  return `<div class="crew-dossier" style="--accent:${k.color}">
    <div class="crew-art"><div class="crew-halo"></div>${keeperArt(id)}<div class="crew-name"><small>${k.role}</small><h3>${k.name}</h3></div></div>
    <nav class="crew-tabs" aria-label="守夜人名冊">${KEEPERS.map((m,i) => `<button data-action="preview-keeper" data-id="${i}" aria-pressed="${id === i}" style="--accent:${m.color}">${keeperArt(i)}<span>${m.name}</span>${save.campaign.keeper === i ? '<i aria-label="已派任">◆</i>' : ''}</button>`).join('')}</nav>
    <div class="crew-ability">${icon('cross',21)}<div><small>起始武器 · 一級</small><strong>${cardName(k.weapon)}</strong></div></div>
    <div class="crew-ability">${icon('star',21)}<div><small>專屬被動</small><strong>${k.passive}</strong><p>${k.effect}</p></div></div>
    <p class="crew-condition">${icon(open ? 'check' : 'branch',16)}${k.unlock}${!open && id === 1 ? '（' + save.kills + '／60）' : ''}</p>
    <button class="primary wide" data-action="equip-keeper" ${open ? '' : 'disabled'}>${equipped ? '確認派任' : open ? '派任' + k.name : '尚未招募'}</button></div>`
}
export function depthsMarkup(save: Save, depth: number) {
  const max = depthLimit(save.campaign)
  return `<p class="depth-note">${max === 0 ? '首次出航從深潮 0 開始。' : '已開放 0–' + max + ' 級。'}${max === 10 ? '全數規則已可挑戰。' : max < SECTORS.length ? '通過深潮 ' + max + ' 可開放下一級。前五級也能依累計通航星域數開放。' : '通過任一星域的深潮 ' + max + ' 即可解鎖下一級。'}</p>
    <ol class="depth-list">${DEPTH_RULES.map(([name, effect],i) => `<li class="${i < depth ? 'in-force' : ''}"><span>${number(i + 1)}</span><div><strong>${name}</strong><p>${effect}</p></div><small>${i < depth ? '生效' : i < max ? '可選' : '未開'}</small></li>`).join('')}</ol>
    <div class="depth-controls"><button class="secondary" data-action="depth-step" data-id="-1" aria-label="降低深潮" ${depth === 0 ? 'disabled' : ''}>−</button><div><small>本次航行</small><b>深潮 ${number(depth)}</b></div><button class="secondary" data-action="depth-step" data-id="1" aria-label="提高深潮" ${depth >= max ? 'disabled' : ''}>＋</button></div>
    <button class="primary wide" data-action="map-back">套用深潮 ${number(depth)}</button>`
}
