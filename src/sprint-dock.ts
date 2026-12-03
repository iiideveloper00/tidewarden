import { CARDS, type Save } from './data'
import { CAPTAINS } from './encounters'
import { icon } from './icons'
import { SPRINT_BOSS, SPRINT_KITS, SPRINT_KIT_IDS, SPRINT_WAVES, sprintDelta, sprintRank, sprintRanks, sprintSegment, sprintPracticeLoadout, type SprintKit, type SprintWave } from './sprint'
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
    <details class="sprint-practice-pick"><summary>單段演練</summary><p class="mode-note">直接練任一波。固定起航資源，演練成績單獨計時。</p>
    ${SPRINT_WAVES.map((wave, i) => practiceButton(i + 1, wave.name, wave.hint)).join('')}</details>
    <ol class="sprint-route">${SPRINT_WAVES.map(wave => `<li><b>${wave.name}</b><span>${wave.hint}</span></li>`).join('')}</ol>
    <div class="sprint-goals">${sprintRanks.map(rank => `<span>${rank.name} <b>${rank.ms / 1000} 秒</b></span>`).join('')}</div>`
}

function practiceButton(wave: number, name: string, hint: string) {
  return `<button class="secondary sprint-practice-link" data-action="sprint-practice" data-id="${wave}">
    <span><strong>演練${name}</strong><small>${hint}</small></span>${icon('play', 16)}</button>`
}

export function sprintPracticeBrief(kit: SprintKit, wave: SprintWave, picks: readonly string[], best?: number) {
  const parts = [...SPRINT_KITS[kit].parts, ...picks]
  const loadout = [...new Set(parts)].map(id => {
    const level = parts.filter(part => part === id).length
    return CARDS.find(card => card.id === id)!.name + (level > 1 ? ' Lv.' + level : '')
  })
  const { name, hint } = SPRINT_WAVES[wave - 1]
  return `<p class="voyage-lead">${hint}。</p>
    <div class="personal-line"><span>${SPRINT_KITS[kit].name} · ${name}</span><b>${best === undefined ? '尚無演練紀錄' : '這套最佳 ' + stopwatch(best)}</b></div>
    <p class="mode-note">滿耐久、55% 潮汐。裝備：${loadout.join('、')}。</p>
    ${picks.map((pick, i) => `<fieldset class="sprint-practice-cards"><legend>${SPRINT_WAVES[i].name}後的補給</legend>
      <div class="sprint-kits">${SPRINT_KITS[kit].drafts[i].map(id => `<button type="button" data-action="sprint-practice-pick"
        data-id="${i}/${id}" aria-pressed="${id === pick}">${CARDS.find(card => card.id === id)!.name}</button>`).join('')}</div></fieldset>`).join('')}
    <p class="mode-note">每套裝備各自保留最快清場紀錄。正式榜、星塵與圖鑑進度由正式航次取得。</p>
    <button class="primary wide sprint-practice-link" data-action="sprint-practice-start" data-id="${wave}">${icon('play', 16)}開始演練</button>`
}

export function sprintReport(splits: number[], previous?: Entry) {
  const complete = splits.length === SPRINT_WAVES.length
  const time = splits.at(-1)
  const reference = previous?.splits
  const nextRank = complete && time !== undefined ? [...sprintRanks].reverse().find(rank => rank.ms < time) : undefined
  let focus = -1
  let lost = 0
  if (reference) splits.forEach((_, i) => {
    const delta = sprintSegment(splits, i) - sprintSegment(reference, i)
    if (delta > lost && delta >= 50) { focus = i; lost = delta }
  })
  return `<section class="sprint-summary" aria-label="短航成績">
    <div class="personal-line"><span>${complete ? sprintRank(time!) : '短航未完成'}</span><b>${time === undefined ? '首波未清' : stopwatch(time)}</b></div>
    ${nextRank ? `<p class="mode-note">再快 ${(Math.ceil((time! - nextRank.ms) / 10) / 100).toFixed(2)} 秒可拿${nextRank.name}</p>` : ''}
    ${!complete ? practiceButton(splits.length + 1, SPRINT_WAVES[splits.length].name, '從這一波開始')
      : focus < 0 ? '' : practiceButton(focus + 1, SPRINT_WAVES[focus].name, '較個人最佳多用 ' + (lost / 1000).toFixed(1) + ' 秒')}
    ${splits.length ? `<ol class="split-list">${splits.map((ms, i) => {
      const target = reference?.[i]
      const segment = sprintSegment(splits, i)
      const line = (label: string, value: number, delta?: number) => `<span>${label}</span><b>${stopwatch(value)}${delta === undefined ? '' : ' · ' + sprintDelta(delta)}</b>`
      return `<li><strong class="sprint-split-title">${SPRINT_WAVES[i].name}<button class="secondary" data-action="sprint-practice"
        data-id="${i + 1}" aria-label="演練${SPRINT_WAVES[i].name}">演練</button></strong>${line('單波', segment, reference ? segment - sprintSegment(reference, i) : undefined)}${line('累計', ms, target === undefined ? undefined : ms - target)}</li>`
    }).join('')}</ol>` : ''}
    ${complete && !previous ? '<p class="mode-note">已建立這套配裝的追速基準。</p>' : ''}
  </section>`
}
