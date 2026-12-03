import { RELAY_CAPACITY } from './relay'
import { FAMILIES, type Family } from './data'
import { CLEAN_TIDE, CLEAN_WAVES, SURGE_DUST, SURGE_CLEAN_DUST, CROSSFIRE_DUST, CROSSFIRE_CLEAN_DUST, SURGE_PRECISION, type Game } from './game'
import { watchTactics } from './watch-record'
import { icon } from './icons'
import { FIND_DUST, FIND_ORDER, FINDS, type SalvageKind } from './salvage'

// Each silhouette is the actual find, used both on the radio order and in the collection.
function findMark(kind: SalvageKind) {
  const shape = {
    net: '<path d="m8 18 13-7 18 5-13 8zM8 18v13l18 7 13-9V16M26 24v14M14 15l18 6v12M19 13l17 6M9 24l16 6M14 22v10"/><path d="m22 25 4 2 4-2v5l-4 2-4-2z"/>',
    spool: '<g transform="rotate(-32 24 24)"><path d="M10 17h27v14H10l-4-7zM13 17v14M29 17v14M33 16v16M18 22h7m-7 4h4"/><path d="M37 20q9-5 5 3t-5 5"/></g>',
    ray: '<path d="M24 9q5 8 17 6-2 12-14 15l-4 10-2-11Q9 26 6 15q12 2 18-6z"/><path d="m10 18 11 7 3-12 3 13 10-8M24 20v8"/>',
  }
  return '<svg class="find-mark" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'+shape[kind]+'</svg>'
}

function signalOrder(g: Game) {
  const kind = g.signalOffer
  return kind ? `<button class="signal-order" data-action="signal" aria-pressed="${g.takeSignal}" style="--ink:${FINDS[kind].ink}">
    ${findMark(kind)}<span><small>第 ${g.wave+1} 波打撈 · 星塵 ＋${FIND_DUST}、換補券 ＋1</small><strong>${FINDS[kind].name}</strong><em>${FINDS[kind].hint}</em></span>
    <b>${g.takeSignal ? '已接單 ✓' : '接單'}</b></button>
    <p id="draft-signal-note" class="mode-note" role="status">${g.takeSignal ? '已接單 · 出航時啟用' : '打撈可自由接單'}</p>` : ''
}
export function departureStatus(g: Game) {
  if (!g.signalOffer && !g.surgeOffer) return ''
  if (g.signalOffer) return g.takeSignal ? '已接單 · ' + FINDS[g.signalOffer].name : '有打撈委託'
  return g.isSurgeQueued('crossfire') ? '已接裂潮' : g.isSurgeQueued('rapid') ? '已接急潮' : '可接急潮／裂潮'
}

export function supplyDock(g: Game) {
  if (g.mode !== 'standard') return ''
  const families = g.vouchers && !g.resupplied
    ? (Object.keys(FAMILIES) as Family[]).map(id => ({ id, plan: g.supplyPlan(id) })).filter(f => f.plan.length)
    : []
  const shop = g.resupplied
    ? `<div class="supply-note supply-undo" role="group" aria-label="已換補">${icon('layers',16)}<span>已換入${FAMILIES[g.resupplied]}補給 · 餘 ${g.vouchers} 券</span><button data-action="undo-supply">撤回並退券</button></div>`
    : families.length ? `<details class="supply-shop"><summary>${icon('layers',18)}定向換補 <b>${g.vouchers} 張券</b><span>預覽 ▾</span></summary>
    <p>每波一券。保留指定零件與黃金進化，出航前可撤回。</p><div class="supply-plans">${families.map(f => `<button data-action="resupply" data-id="${f.id}"><strong>${FAMILIES[f.id]} · 換 ${f.plan.length} 張</strong>${f.plan.map(({ outgoing, incoming }) => `<small>${outgoing.name} → <b>${incoming.name}</b></small>`).join('')}</button>`).join('')}</div></details>` :
    '<p class="supply-note">'+icon('layers',16)+(g.vouchers ? '目前沒有可換入的新卡' : '完成打撈可再取得換補券')+'<b>餘 '+g.vouchers+' 券</b></p>'
  const surge = g.surgeOffer ? `<div class="surge-choices" role="group" aria-label="第 ${g.wave+1} 波接戰">
    <header>第 ${g.wave+1} 波接戰 <small>選擇挑戰或照常出航</small></header>
    ${([
      ['rapid', '急潮', '增援間隔 −40%', SURGE_DUST, SURGE_CLEAN_DUST],
      ['crossfire', '裂潮', '兩側輪攻 · 間隔 −52%', CROSSFIRE_DUST, CROSSFIRE_CLEAN_DUST],
    ] as const).map(([id, name, hint, dust, clean]) => `<button class="signal-order surge-order" data-action="surge" data-id="${id}" aria-pressed="${g.isSurgeQueued(id)}">
      <span><strong>${name}</strong><em>${hint}</em><small>清場 ＋${dust} 星塵<br>無損或精準攔 ${SURGE_PRECISION[id]} 發 · 再 ＋${clean}</small></span>
      <b>${g.isSurgeQueued(id) ? '已接戰 ✓' : '接戰'}</b></button>`).join('')}
    </div>` : ''
  return '<div class="salvage-dock">'+signalOrder(g)+surge+
    (departureStatus(g) ? '<button class="secondary dock-to-cards" data-action="draft-cards">返回選卡</button>' : '')+shop+'</div>'
}

export function watchRecap(g: Game) {
  const s = g.salvage
  const haul = s ? '<span class="haul-outcome">'+(s.stage === 'landed' ? FINDS[s.kind].find+'入艙 · ＋1 券' : '錯過'+FINDS[s.kind].find)+'</span>' : ''
  const cleanGains = [
    g.waveCleanTide > 0 ? '蓄潮 ＋'+Number(g.waveCleanTide.toFixed(1))+'%' : '',
    g.waveCleanReserve > 0 ? '餘潮 ＋'+Number(g.waveCleanReserve.toFixed(1))+'%' : '',
  ].filter(Boolean).join(' · ')
  const tide = g.earnsCleanTide && g.cleanStreak > 0
    ? g.cleanStreak % CLEAN_WAVES === 0
      ? cleanGains ? '無損'+(g.waveCleanTide > 0 ? '' : ' · ')+cleanGains : '無損達成 · 潮汐與餘潮已滿'
      : '再守 '+(CLEAN_WAVES - g.cleanStreak % CLEAN_WAVES)+' 波無損可蓄 '+CLEAN_TIDE+'% 潮汐'
    : ''
  const opening = g.opening === 'rush' ? '突擊期間射擊 '+g.openingVolleys+' 輪'
    : g.opening === 'guard' ? '潮幕吸收 '+g.openingAbsorbed+' 點塔損' : ''
  const pace = g.canCounterCurrent ? '<span>本波 '+Math.ceil(g.waveTime)+' 秒'+
    (g.waveOverdrives ? ' · 超頻 '+g.waveOverdrives+' 次' : '')+
    (g.riposteHits ? ' · 折潮箭命中 '+g.riposteHits+' 發' : '')+'</span>' : ''
  const reward = g.waveSurgeDust ? (g.crossfire ? '裂潮' : '急潮')+'清場 · 星塵 ＋'+g.waveSurgeDust+
    (g.surgeBonus === 'clean' ? ' · 含無損獎金' : g.surgeBonus === 'precision' ? ' · 含精準獎金' : '') : ''
  const defense = [
    watchTactics({ pursuit: g.pursuitOutcome, watchWard: g.watchWard }),
    g.relayPlaced && '留燈攔 '+g.relayCatches+' 發',
    g.relayArrow && '滿燈裝填折潮箭',
    g.relayLink && '雙線合防 · 啟動超頻',
    g.relayRefund > 0 && (g.relayCatches === RELAY_CAPACITY ? '滿燈回潮 ＋' : '收燈回潮 ＋')+Math.round(g.relayRefund * 10) / 10+'%',
    g.wardBlocks > 0 && '回護擋彈 '+g.wardBlocks+' 發',
    g.counterSwept > 0 && '反潮掃彈 '+g.counterSwept+' 發',
    g.sealBursts > 0 && '潮印爆發 '+g.sealBursts+' 次',
    g.sealRepairs > 0 && '潮印回護 '+g.sealRepairs+' 次',
    g.surgeSeal && '潮印留至下波',
  ].filter(Boolean).join(' · ')
  return `<div class="watch-recap">${icon(g.hullLoss ? 'wave' : 'shield',16)}<b>${g.hullLoss ? '塔損 '+Math.ceil(g.hullLoss) : '連續無損 '+g.cleanStreak+' 波'}</b><span>擊破 ${g.waveKills} · 攔彈 ${g.waveBlocks}</span>${pace}${defense ? '<span>'+defense+'</span>' : ''}${opening ? '<span class="opening-outcome">'+opening+'</span>' : ''}${g.wavePrecisionBlocks ? '<span class="clean-outcome">精準攔截 '+g.wavePrecisionBlocks+' 發</span>' : ''}${tide ? '<span class="clean-outcome">'+tide+'</span>' : ''}${reward ? '<span class="haul-outcome">'+reward+'</span>' : ''}${haul}</div>`
}

export function salvageCollection(finds: Record<SalvageKind, number>, best: number) {
  return `<section class="find-collection"><header><strong>無盡打撈簿</strong><span>最長連續無損 <b>${best}</b> 波</span></header>
    <div>${FIND_ORDER.map(k => `<article class="${finds[k] ? 'found' : ''}" style="--ink:${FINDS[k].ink}">${findMark(k)}<strong>${FINDS[k].find}</strong><small>${finds[k] ? '已入艙 ×'+finds[k] : '尚待打撈'}</small></article>`).join('')}</div></section>`
}

export function signalLine(g: Game) {
  const s = g.salvage
  if (g.surge) return [(g.crossfire ? '裂潮' : '急潮')+' · '+(g.surgeBonus === 'clean' ? '無損'
    : g.surgeBonus === 'precision' ? '精準達標' : '精準 '+g.wavePrecisionBlocks+'／'+g.surgePrecisionTarget),
    g.budget ? '來潮 '+g.spawned+'／'+g.total : '增援已停止']
  if (!s) return [g.hullLoss ? '本波塔損 '+g.hullLoss : '本波無損', g.budget ? '來潮 '+g.spawned+'／'+g.total : '增援已停止']
  if (s.stage !== 'working') return [FINDS[s.kind].find, s.stage === 'landed' ? '已入艙 · 換補券 ＋1' : '已漂離 · 繼續守塔']
  const progress = s.kind === 'ray' ? Math.floor(s.progress * 10) / 10+'／2 秒' : s.progress+'／2'
  const action = s.kind === 'net' ? '切繩' : s.kind === 'ray' ? '伴游' : s.close ? '已接住' : '接信'
  return [s.bearing+'方'+action+' '+progress, '打撈剩 '+Math.ceil(s.remaining)+' 秒']
}
