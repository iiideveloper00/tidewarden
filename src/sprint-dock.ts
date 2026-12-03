import { cardName, type Save } from './data'
import { CAPTAINS } from './encounters'
import { icon } from './icons'
import { SPRINT_BOSS, SPRINT_KITS, SPRINT_KIT_IDS, SPRINT_WAVES, sprintCombinations, sprintDelta, sprintRank, sprintRanks, sprintSegment, sprintPracticeKey, type SprintKit, type SprintWave } from './sprint'
import { bestSprintPlan, sprintPlanRecord, stopwatch, type Entry, type Records } from './voyages'

export function sprintDock(save: Save, kit: SprintKit) {
  const current = SPRINT_KITS[kit]
  const best = save.records.boards['sprint/' + kit]?.[0]
  const plan = bestSprintPlan(save.records, kit)
  return `<p class="voyage-lead sprint-lead">三波挑戰，擊破${CAPTAINS[SPRINT_BOSS].name}並清場。每套配裝各自計時。</p>
    <div class="sprint-kits" role="group" aria-label="選擇短航配裝">${SPRINT_KIT_IDS.map(id =>
      `<button data-action="sprint-kit" data-id="${id}" aria-pressed="${id === kit}">${icon(SPRINT_KITS[id].icon, 18)}${SPRINT_KITS[id].name}</button>`).join('')}</div>
    <div class="sprint-kit-detail"><strong>${current.parts.map(cardName).join(' · ')}</strong><p>${current.hint}</p></div>
    <div class="dock-pair sprint-start"><button class="secondary" data-action="boards" data-key="sprint/${kit}">${icon('flag', 16)}本機紀錄</button><button class="primary" data-action="special-start" data-id="sprint">${icon('play', 16)}開始短航</button></div>
    <div class="personal-line"><span>個人最佳 · ${current.name}</span><b>${best ? sprintRank(best.ms) + ' · ' + stopwatch(best.ms) : '尚無完航'}</b></div>
    ${plan?.sprintPicks ? `<button class="secondary sprint-practice-link" data-action="sprint-best">
      <span><strong>沿用最快已存補給</strong><small>${plan.sprintPicks.map(cardName).join(' → ')} · ${stopwatch(plan.ms)}</small></span>${icon('play', 16)}</button>` : ''}
    <button class="secondary sprint-practice-link" data-action="sprint-plan">
      <span><strong>安排補給出航</strong><small>先選兩輪補給，戰中仍可更換</small></span>${icon('chevron', 16)}</button>
    <details class="sprint-practice-pick sprint-practice-menu"><summary>單段演練</summary><p class="mode-note">直接練任一波。固定起航資源，演練成績單獨計時。</p>
    ${SPRINT_WAVES.map((wave, i) => practiceButton(i + 1, wave.name, wave.hint)).join('')}</details>
    ${sprintSegmentRecords(save.records.sprintSegments[kit])}
    <ol class="sprint-route">${SPRINT_WAVES.map(wave => `<li><b>${wave.name}</b><span>${wave.hint}</span></li>`).join('')}</ol>
    <div class="sprint-goals">${sprintRanks.map(rank => `<span>${rank.name} <b>${rank.ms / 1000} 秒</b></span>`).join('')}</div>
    <p class="mode-note">前兩波的燈牌配速是途中參考，燈牌依完航時間判定。</p>`
}

function sprintSegmentRecords(times?: readonly number[]) {
  if (!times) return ''
  return `<details class="sprint-practice-pick sprint-segment-records">
    <summary>正式航次單波最佳 <b>${stopwatch(times.reduce((sum, ms) => sum + ms, 0))}</b></summary>
    <p class="mode-note">合計取自各波最快紀錄，可能來自不同航次與補給。</p>
    <dl>${times.map((ms, i) => `<div><dt>${SPRINT_WAVES[i].name}</dt><dd>${stopwatch(ms)}</dd></div>`).join('')}</dl>
  </details>`
}

function sprintCardChoices(kit: SprintKit, picks: readonly string[], action: string) {
  return picks.map((pick, i) => `<fieldset class="sprint-practice-cards"><legend>${SPRINT_WAVES[i].name}後的補給</legend>
    <div class="sprint-kits">${SPRINT_KITS[kit].drafts[i].map(id => `<button type="button" data-action="${action}"
      data-id="${i}/${id}" aria-pressed="${id === pick}">${cardName(id)}</button>`).join('')}</div></fieldset>`).join('')
}

export function sprintPlanMarkup(kit: SprintKit, picks: readonly string[], practice: ReadonlyMap<string, number>, records: Records, comparisonOpen: boolean) {
  const best = sprintPlanRecord(records, kit, picks)
  const rows = sprintCombinations(kit, 3).map(cards => ({ cards, record: sprintPlanRecord(records, kit, cards) }))
    .sort((a, b) => (a.record?.ms ?? Infinity) - (b.record?.ms ?? Infinity))
  return `<p class="voyage-lead">${SPRINT_KITS[kit].name} · ${SPRINT_KITS[kit].parts.map(cardName).join('、')}</p>
    ${sprintCardChoices(kit, picks, 'sprint-plan-pick')}
    <div class="personal-line"><span>同補給正式最佳</span><b>${best ? sprintRank(best.ms) + ' · ' + stopwatch(best.ms) : '尚無完航'}</b></div>
    <p class="mode-note">補給會預選在清場畫面，按「裝配並前往」時才生效。</p>
    <dl class="sprint-plan-times">${SPRINT_WAVES.slice(1).map((wave, i) => {
      const time = practice.get(sprintPracticeKey(kit, i === 0 ? 2 : 3, picks))
      return `<div><dt>${wave.name}演練</dt><dd>${time === undefined ? '尚無紀錄' : stopwatch(time)}</dd></div>`
    }).join('')}</dl>
    <details class="sprint-practice-pick sprint-comparison" ${comparisonOpen ? 'open' : ''}>
      <summary>正式補給紀錄 <b>${rows.filter(row => row.record).length}／${rows.length} 已完航</b></summary>
      <div role="group" aria-label="套用航次補給">${rows.map(({ cards, record }) =>
        `<button class="secondary sprint-comparison-row" data-action="sprint-plan-combo" data-id="${cards.join('/')}" aria-pressed="${cards.join('/') === picks.join('/')}">
          <span>${cards.map(cardName).join(' → ')}</span><strong>${record ? stopwatch(record.ms) : '未完航'}</strong>
        </button>`).join('')}</div>
    </details>
    <div class="sprint-practice-launch"><button class="primary wide sprint-practice-link" data-action="sprint-plan-start">${icon('play', 16)}帶這套補給出航</button></div>`
}

function practiceButton(wave: number, name: string, hint: string) {
  return `<button class="secondary sprint-practice-link" data-action="sprint-practice" data-id="${wave}">
    <span><strong>演練${name}</strong><small>${hint}</small></span>${icon('play', 16)}</button>`
}

export function sprintPracticeBrief(kit: SprintKit, wave: SprintWave, picks: readonly string[], times: ReadonlyMap<string, number>, compareOpen: boolean) {
  const selected = sprintPracticeKey(kit, wave, picks)
  const best = times.get(selected)
  const rows = sprintCombinations(kit, wave).map(cards => {
    const key = sprintPracticeKey(kit, wave, cards)
    return { cards, key, ms: times.get(key) }
  }).sort((a, b) => (a.ms ?? Number.MAX_SAFE_INTEGER) - (b.ms ?? Number.MAX_SAFE_INTEGER))
  const fastest = rows[0].ms
  const parts = [...SPRINT_KITS[kit].parts, ...picks]
  const loadout = [...new Set(parts)].map(id => {
    const level = parts.filter(part => part === id).length
    return cardName(id) + (level > 1 ? ' Lv.' + level : '')
  })
  const { name, hint } = SPRINT_WAVES[wave - 1]
  return `<p class="voyage-lead">${hint}。</p>
    <div class="personal-line"><span>${SPRINT_KITS[kit].name} · ${name}</span><b>${best === undefined ? '尚無演練紀錄' : '這套最佳 ' + stopwatch(best)}</b></div>
    <p class="mode-note">滿耐久、55% 潮汐。裝備：${loadout.join('、')}。</p>
    ${sprintCardChoices(kit, picks, 'sprint-practice-pick')}
    <p class="mode-note">每套裝備各自保留最快清場紀錄。正式榜、星塵與圖鑑進度由正式航次取得。</p>
    ${wave > 1 ? `<details class="sprint-practice-pick sprint-comparison" ${compareOpen ? 'open' : ''}>
      <summary>比較補給 <b>${rows.filter(row => row.ms !== undefined).length}／${rows.length} 已清場</b></summary>
      <div role="group" aria-label="套用演練補給">${rows.map(({ cards, key, ms }) =>
        `<button class="secondary sprint-comparison-row" data-action="sprint-compare-pick" data-id="${cards.join('/')}" aria-pressed="${key === selected}">
          <span>${cards.map(cardName).join(' → ')}</span><strong>${ms === undefined ? '未清場' : stopwatch(ms) + (ms === fastest ? ' · 最快' : '')}</strong>
        </button>`).join('')}</div>
    </details>` : ''}
    <div class="sprint-practice-launch"><button class="primary wide sprint-practice-link" data-action="sprint-practice-start" data-id="${wave}">${icon('play', 16)}開始演練</button></div>`
}

export function sprintReport(splits: number[], previous?: Entry, picks: readonly string[] = [], bestSegments?: number[],
  previousSegments?: readonly number[], previousPlan?: Entry) {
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
    ${complete ? `<p class="mode-note">${!previousPlan ? '建立同補給正式紀錄' :
      time! < previousPlan.ms ? '刷新同補給最佳 · ' + sprintDelta(time! - previousPlan.ms) :
      '較同補給最佳 · ' + sprintDelta(time! - previousPlan.ms)}</p>` : ''}
    ${nextRank ? `<p class="mode-note">再快 ${(Math.ceil((time! - nextRank.ms) / 10) / 100).toFixed(2)} 秒可拿${nextRank.name}</p>` : ''}
    ${!complete ? practiceButton(splits.length + 1, SPRINT_WAVES[splits.length].name, '從這一波開始')
      : focus < 0 ? '' : practiceButton(focus + 1, SPRINT_WAVES[focus].name, '較個人最佳多用 ' + (lost / 1000).toFixed(1) + ' 秒')}
    ${splits.length ? `<ol class="split-list">${splits.map((ms, i) => {
      const target = reference?.[i]
      const segment = sprintSegment(splits, i)
      const line = (label: string, value: number, delta?: number) => `<span>${label}</span><b>${stopwatch(value)}${delta === undefined ? '' : ' · ' + sprintDelta(delta)}</b>`
      const segmentBest = bestSegments?.[i]
      const newSegment = complete && previousSegments !== undefined && segment < previousSegments[i]
      return `<li><strong class="sprint-split-title">${SPRINT_WAVES[i].name}<button class="secondary" data-action="sprint-practice"
        data-id="${i + 1}" aria-label="演練${SPRINT_WAVES[i].name}">演練</button></strong>
        ${line('單波', segment, reference ? segment - sprintSegment(reference, i) : undefined)}
        ${line('累計', ms, target === undefined ? undefined : ms - target)}
        ${newSegment ? `<span class="sprint-new-segment">單波新紀錄</span><b class="sprint-new-segment">${stopwatch(segment)}</b>`
          : segmentBest === undefined ? '' : line('單波最佳', segmentBest)}
        ${picks[i - 1] ? '<span>補給</span><b>' + cardName(picks[i - 1]) + '</b>' : ''}</li>`
    }).join('')}</ol>` : ''}
    ${sprintSegmentRecords(bestSegments)}
    ${complete && !previous ? '<p class="mode-note">已建立這套配裝的追速基準。</p>' : ''}
  </section>`
}
