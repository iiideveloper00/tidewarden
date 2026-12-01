import type { Game } from './game'
import { icon } from './icons'
import { OATH_DUST, OATHS, type OathId, type WatchOath } from './watch-oath'

export function oathTally(id: OathId, progress: number) {
  const { unit, target } = OATHS[id]
  return unit + ' ' + progress + '／' + target
}

export function oathOutcome(oath: WatchOath, wave: number, cleared: boolean) {
  if (!cleared) return '中止 · ' + oathTally(oath.id, oath.progress)
  if (wave < oath.end) return oath.id === 'guard' && oath.progress === 0 ? '首波有塔損 · 已無法達標'
    : '待完成 · ' + oathTally(oath.id, oath.progress)
  return oath.progress >= OATHS[oath.id].target ? '達成 · 星塵 ＋' + OATH_DUST + '、換補券 ＋1'
    : '未達成 · ' + oathTally(oath.id, oath.progress)
}

export function oathSelection(id?: OathId) {
  return id ? '已選' + OATHS[id].name : '可選 · ＋' + OATH_DUST + ' 星塵'
}

export function oathBattleStatus(g: Game) {
  const oath = g.oath
  if (!oath || g.waves === g.wave) return ''
  const { name, target } = OATHS[oath.id]
  if (g.oathGuardFailed) return name + ' · 塔身曾受損'
  if (g.oathProgress === target) return name + ' · 達標，待清場'
  return name + ' · ' + oathTally(oath.id, g.oathProgress)
}

export function oathDock(g: Game) {
  if (!g.oathOffer) {
    const oath = g.oath
    return oath ? `<p class="oath-recap"><strong>${OATHS[oath.id].name}誓約</strong><span>${oathOutcome(oath, g.wave, true)}</span></p>` : ''
  }
  return `<details class="oath-dock" ${g.queuedOath ? 'open' : ''}>
    <summary>${icon('flag', 16)}<strong>守夜誓約</strong><span id="oath-selection" role="status">${oathSelection(g.queuedOath)}</span></summary>
    <p>第 ${g.wave + 1}–${g.wave + 2} 波 · 自選一項。兩波清場且達標可得 ${OATH_DUST} 星塵與 1 張換補券。</p>
    <div class="oath-choices" role="group" aria-label="選擇守夜誓約">${(Object.keys(OATHS) as OathId[]).map(id => {
      const oath = OATHS[id]
      return `<button type="button" data-action="oath" data-id="${id}" aria-pressed="${g.queuedOath === id}">
        <strong>${oath.name} <b>${oath.unit} ${oath.target} ${id === 'guard' ? '波' : id === 'intercept' ? '發' : '次'}</b></strong>
        <small>${oath.tip}</small>
      </button>`
    }).join('')}</div>
    <p>誓約會在確認出航後開始。再點已選誓約可取消。</p>
  </details>`
}
