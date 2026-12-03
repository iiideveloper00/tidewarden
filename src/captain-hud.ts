import { CAPTAINS } from './encounters'
import type { Game } from './game'
import { BREACH_MULTIPLIER, BREACH_WINDOW } from './interception'
import { clamp } from './space'
import { aimedVolleyPending } from './bosses'

const attacks = [
  '旋彈展開 · 優先接直射彈',
  '晶矢齊射 · 守住朝塔彈路',
  '衝塔蓄力 · 趁現在追擊',
  '召喚護衛 · 可留爆發清群',
  '鐘紋收攏 · 準備接彈',
  '雙錨蓄射 · 留意另一側',
  '燈鯨潛行 · 朝水紋靠近',
  '雙盤集光 · 追主盤、留意對岸',
]

export const captainMarkup = `<section class="captain-readout" aria-label="首領戰況" hidden>
  <div class="captain-line"><strong></strong><span></span></div>
  <div class="captain-meter" role="meter" aria-label="首領耐久" aria-valuemin="0" aria-valuemax="100">
    <i></i><b class="captain-threshold"></b><b class="captain-threshold"></b><em hidden></em>
  </div>
  <p class="captain-cue" hidden></p>
  <p class="captain-clearance" hidden></p>
  <div class="captain-breach" hidden><span></span><progress max="${BREACH_WINDOW}" aria-label="追擊破綻剩餘時間"></progress></div>
</section>`

function write(node: Element, label: string) {
  if (node.textContent !== label) node.textContent = label
}

export function updateCaptainHud(g: Game, rejoining: boolean, hostileRounds: number) {
  const root = document.querySelector<HTMLElement>('.captain-readout')
  if (!root) return
  const boss = g.boss
  const aftermath = !boss?.alive && g.bossDefeatedThisWave
  const shown = g.phase === 'battle' && (!!boss?.alive || aftermath)
  if (root.hidden === shown) root.hidden = !shown
  if (!shown) return

  const meter = root.querySelector<HTMLElement>('.captain-meter')!
  const breach = root.querySelector<HTMLElement>('.captain-breach')!
  const cue = root.querySelector<HTMLElement>('.captain-cue')!
  const clearance = root.querySelector<HTMLElement>('.captain-clearance')!
  const heading = root.querySelector('.captain-line strong')!
  const detail = root.querySelector('.captain-line span')!
  meter.hidden = aftermath
  root.classList.toggle('aftermath', aftermath)
  if (!boss?.alive) {
    clearance.hidden = true
    const guards = g.enemies.items.reduce((count, enemy) => count + Number(enemy.alive), 0)
    write(heading, '首領擊破')
    write(detail, guards ? '護衛 ' + guards : '')
    write(cue, g.afterwaveThreat ? '先攔下仍朝塔飛來的餘彈'
      : g.budget > 0 ? '仍有增援 ' + g.budget + ' 隻'
      : guards ? '清完剩下的護衛' : g.afterwavePilot ? '護送燈船靠港' : '')
    cue.hidden = !cue.textContent
    cue.classList.remove('warning')
    breach.hidden = true
    return
  }

  const info = CAPTAINS[boss.boss]
  const hp = clamp(boss.hp / boss.max, 0, 1)
  const percent = String(Math.ceil(hp * 100))
  const full = g.tide >= 100
  const threshold = full ? g.burstBossDamage(boss) : 0
  const finish = full && boss.hp <= threshold
  const forecast = full && !rejoining && g.canCounterCurrent
  let guards = 0
  if (forecast)
    for (const e of g.enemies.items) if (e.alive && e.boss < 0) guards++
  const rounds = forecast ? hostileRounds : 0
  const clearText = [guards ? '清 ' + guards + ' 護衛' : '', rounds ? '消 ' + rounds + ' 發敵彈' : '',
    forecast && g.burstHeal > 0 ? '回復 ' + Math.ceil(g.burstHeal) + ' 耐久' : ''].filter(Boolean).join(' · ')
  write(clearance, clearText ? '爆發 · ' + clearText : '')
  clearance.hidden = !clearText
  const remaining = g.bossBreach
  const focused = !rejoining && !!g.breachTarget
  root.style.setProperty('--captain-color', g.save.colorAssist ? '#f4b6cb' : info.color)
  write(heading, info.name + ' · ' + info.stages[boss.stage - 1])
  write(detail, percent + '%')
  meter.style.setProperty('--captain-hp', String(hp))
  if (meter.getAttribute('aria-valuenow') !== percent) meter.setAttribute('aria-valuenow', percent)
  const marker = meter.querySelector('em')!
  marker.hidden = !full
  if (full) marker.style.left = 100 * Math.min(1, threshold / boss.max) + '%'
  meter.classList.toggle('finish', finish)

  const warning = boss.windup > 0 || aimedVolleyPending(boss)
  const hint = finish ? '滿潮 · 爆發可擊破'
    : warning ? attacks[boss.boss]
    : boss.dash > 0 ? '正在衝塔'
    : boss.repeat > 0 ? '還有第二輪彈幕'
    : remaining && !focused && !boss.submerged && !boss.hidden ? '往首領一側靠近以集火'
    : full ? '爆發可削 ' + Math.round(100 * threshold / boss.max) + '%' : ''
  write(cue, rejoining && finish ? '接戰後即可爆發' : hint)
  cue.hidden = !hint
  cue.classList.toggle('warning', warning && !finish)
  breach.hidden = !remaining
  if (remaining) {
    const progress = breach.querySelector('progress')!
    breach.classList.toggle('focused', focused)
    write(breach.querySelector('span')!, '破綻 ＋' + Math.round((BREACH_MULTIPLIER - 1) * 100)
      + (focused ? '% · 集火' : '%')
      + ' · ' + (Math.ceil(remaining * 10) / 10).toFixed(1) + ' 秒')
    const value = Math.round(remaining * 10) / 10
    if (progress.value !== value) progress.value = value
  }
}
