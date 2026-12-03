import { CARDS, type Save } from './data'
import { CAPTAINS } from './encounters'
import { icon } from './icons'
import { SPRINT_BOSS, SPRINT_KITS, SPRINT_KIT_IDS, SPRINT_WAVES, sprintDelta, sprintRank, sprintRanks, type SprintKit } from './sprint'
import { stopwatch, type Entry } from './voyages'

export function sprintDock(save: Save, kit: SprintKit) {
  const current = SPRINT_KITS[kit]
  const best = save.records.boards['sprint/' + kit]?.[0]
  return `<p class="voyage-lead sprint-lead">三波挑戰，擊破${CAPTAINS[SPRINT_BOSS].name}並清場。每套配裝各自計時。</p>
    <div class="sprint-kits" role="group" aria-label="選擇短航配裝">${SPRINT_KIT_IDS.map(id =>
      `<button data-action="sprint-kit" data-id="${id}" aria-pressed="${id === kit}">${icon(SPRINT_KITS[id].icon, 18)}${SPRINT_KITS[id].name}</button>`).join('')}</div>
    <div class="sprint-kit-detail"><strong>${current.parts.map(id => CARDS.find(card => card.id === id)!.name).join(' · ')}</strong><p>${current.hint}</p></div>
    <div class="dock-pair sprint-start"><button class="secondary" data-action="boards" data-key="sprint/${kit}">${icon('flag', 16)}本機紀錄</button><button class="primary" data-action="special-start" data-id="sprint">${icon('play', 16)}開始短航</button></div>
    <div class="personal-line"><span>個人最佳 · ${current.name}</span><b>${best ? sprintRank(best.ms) + ' · ' + stopwatch(best.ms) : '尚無完航'}</b></div>
    <ol class="sprint-route">${SPRINT_WAVES.map(wave => `<li><b>${wave.name}</b><span>${wave.hint}</span></li>`).join('')}</ol>
    <div class="sprint-goals">${sprintRanks.map(rank => `<span>${rank.name} <b>${rank.ms / 1000} 秒</b></span>`).join('')}</div>`
}

export function sprintReport(splits: number[], previous?: Entry) {
  const complete = splits.length === SPRINT_WAVES.length
  const time = splits.at(-1)
  return `<section class="sprint-summary" aria-label="短航成績">
    <div class="personal-line"><span>${complete ? sprintRank(time!) : '短航未完成'}</span><b>${time === undefined ? '首波未清' : stopwatch(time)}</b></div>
    ${splits.length ? `<ol class="split-list">${splits.map((ms, i) => {
      const target = previous?.splits?.[i]
      return `<li><span>${SPRINT_WAVES[i].name}</span><b>${stopwatch(ms)}${target === undefined ? '' : ' · ' + sprintDelta(ms - target)}</b></li>`
    }).join('')}</ol>` : ''}
    ${complete && !previous ? '<p class="mode-note">已建立這套配裝的追速基準。</p>' : ''}
  </section>`
}
