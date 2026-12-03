import { icon } from './icons'
import { daily, type Save } from './data'
import { KEEPERS } from './campaign'
import { keeperArt } from './atlas'
import { ARCHIVE_SIZE, bookEntry } from './logbook'
import { version } from '../package.json'
import { deckTide } from './tide-book'
import { SPRINT_KITS, sprintRank, type SprintKit } from './sprint'
import { stopwatch } from './voyages'

export const format = (n: number) => n.toLocaleString('zh-TW')
export const compactNumber = new Intl.NumberFormat('zh-TW', { notation:'compact', maximumFractionDigits:1 })
export function sprintDeckLabel(save: Save, kit: SprintKit) {
  const best = save.records.boards['sprint/' + kit]?.[0]
  return SPRINT_KITS[kit].name + ' · ' + (best ? sprintRank(best.ms) + ' ' + stopwatch(best.ms) : '三波競速')
}
const deckNumber = (n: number) => n >= 10_000 ? compactNumber.format(n) : format(n).padStart(2,'0')
export function stat(ic: string, label: string, value: string, full = value) {
  return `<div class="stat"><div class="stat-icon">${icon(ic, 22)}</div><div><span>${label}</span><strong${value.length >= 5 ? ' class="long-number"' : ''} title="${full}">${value}</strong></div></div>`
}
function moduleCard(kind: string, title: string, desc: string, action: string) {
  return `<button class="module ${kind}" data-action="${action}"><div class="card-art"></div><span class="module-copy"><strong>${title}</strong><span>${desc}</span></span></button>`
}
export function harborMarkup(save: Save, stored: boolean, day: ReturnType<typeof daily>, kit: SprintKit) {
  const tide = deckTide(save)
  return `<div class="deck-wrap">
    <section class="hero" aria-label="星潮守夜人"><div class="hero-art"></div><div class="hero-sky" aria-hidden="true"><i></i><i></i></div><div class="hero-glass"></div>
      <div class="hero-station"><span class="signal"><i></i><i></i><i></i></span>漂流燈塔</div>
      <div class="hero-copy"><div class="wordmark">TIDEWARDEN</div>
        <h1>星潮守夜人</h1>
        <p>暗潮將至，孤燈未熄。</p>
        <div class="hero-actions"><button class="primary" data-action="map">${icon('branch', 19)}星域戰役</button><button class="secondary" data-action="start">${icon('play', 16)}無盡守夜</button></div>
      </div>
    </section>
    <div class="tide-deck-dock">
      <button class="saved-tide sprint-deck-entry" data-action="sprint-dock"><i>${icon('bolt',20)}</i><span><strong>疾潮短航</strong><small>${sprintDeckLabel(save, kit)}</small></span>${icon('chevron',16)}</button>
      ${tide ? `<button class="saved-tide" data-action="saved-tide"><i>${icon('wave',22)}</i><span><strong>${tide.seed === save.pinnedTide ? '重挑釘選來潮' : '重挑最近來潮'}</strong><small>最佳航次 · 清場 ${format(tide.waves)} 波 · 精準攔截 ${format(tide.precision)}</small></span>${icon('chevron',16)}</button>` : ''}
      <button class="saved-tide tide-book-entry" data-action="tide-book"><i>${icon('book',20)}</i><span><strong>來潮簿</strong><small>重挑航次 · 輸入潮碼</small></span>${icon('chevron',16)}</button>
    </div>
    <section class="record" aria-label="守夜紀錄">${stat('wave','最高波次',deckNumber(save.best),format(save.best))}${stat('aim','累計擊破',deckNumber(save.kills),format(save.kills))}${stat('flag','守夜次數',deckNumber(save.runs),format(save.runs))}</section>
    <button class="voyage-entry" data-action="special"><i>${icon('orbit',27)}</i><span><strong>特別航線</strong><small>首領連戰 · 潮汐試煉 · 禪模式</small></span>${icon('chevron',18)}</button>
    ${bookEntry(save)}<section class="modules"><div class="section-title"><div class="stripes"><i></i><i></i></div><h2>整備甲板</h2><div class="rule"></div></div>
      <button class="deck-crew" data-action="keepers">${keeperArt(save.campaign.keeper)}<span>守夜人名冊</span><small>現任 · ${KEEPERS[save.campaign.keeper].name}</small>${icon('chevron',16)}</button>
      <div class="module-grid">${moduleCard('daily', '每日挑戰', '今日潮型 · ' + day.name, 'daily')}${moduleCard('talent', '天賦星圖', '消耗星塵，強化永久天賦', 'talents')}${moduleCard('core', '光核工坊', '解鎖與裝配光核外型', 'cores')}</div>
    </section><button class="archive-entry" data-action="archive"><i class="entry-folio">${icon('archive',30)}</i><span><strong>暗潮圖鑑</strong><em>已登錄 ${save.journal.seen.length}／${ARCHIVE_SIZE} · 觀測與裝配筆記</em></span>${icon('chevron',18)}</button>
    <div class="deck-links"><button class="deck-guide" data-action="guide">${icon('book',16)}操作指南</button><button class="deck-guide" data-action="settings">${icon('settings',16)}終端設定</button></div>
    <footer><span class="save-light"></span><span>${stored ? '本機存檔已就緒' : '本次守夜僅暫存於記憶體'}</span><span class="footer-line"></span><span>TIDEWARDEN <b>//</b> v${version}</span></footer>
  </div>`
}
