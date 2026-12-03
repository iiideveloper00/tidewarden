import { Game } from './game'
import { Renderer } from './render'
import { bindSteering, steerKey } from './steering'
import { CX, CY, d2 } from './space'
import { icon } from './icons'
import { SWITCH_BONUS, SWITCH_WINDOW } from './interception'
import type { Save } from './data'
import type { Soundscape } from './audio'
import type { Sprites } from './sprites'

export const DRILLS = {
  intercept: { name: '跨線精準攔截', icon: 'aim', brief: '在外圈換線蓄潮，用第三發反潮掃掉後續彈幕。' },
  breach: { name: '反潮斬殺', icon: 'bolt', brief: '用第三攔打開首領破綻，趁窗口接爆發。' },
  relay: { name: '留燈換線', icon: 'flag', brief: '先讓燈接一發，再移燈接住另一側的兩發。' },
} as const

export type Drill = keyof typeof DRILLS
const north = -Math.PI / 2
const east = 0
const lanes = [Math.PI, east, north]
const dock = (angle: number) => ({ x: CX + 144 * Math.cos(angle), y: CY + 144 * Math.sin(angle) })
const step = 1 / 60

export function drillsMarkup() {
  return `<p class="drill-intro">使用目前的操控設定練習。可隨時重來，演練無航行獎勵。</p>
    <div class="lesson-options">${Object.entries(DRILLS).map(([id, drill]) =>
      `<button class="lesson-card" data-action="drill-start" data-id="${id}">${icon(drill.icon, 22)}
        <span><strong>${drill.name}</strong><small>${drill.brief}</small></span>${icon('chevron', 16)}</button>`).join('')}</div>`
}

export function drillMarkup() {
  return `<div class="lesson-field"><canvas tabindex="0" aria-label="演練海域，拖曳光核或使用方向鍵" aria-describedby="drill-tip"></canvas>
    <div class="wavefront" hidden></div><div class="drill-readout"><span id="drill-progress"></span><span id="drill-tide"></span></div></div>
    <section class="lesson-dock drill-dock"><div class="drill-instruction" aria-live="polite" aria-atomic="true">
      <h3 id="drill-title"></h3><p id="drill-tip"></p></div>
      <div class="lesson-actions"><button class="secondary" data-drill="exit">返回</button>
        <button class="secondary" data-drill="retry">重試</button>
        <button class="primary" data-drill="skill"></button></div></section>`
}

export function runDrill(body: HTMLElement, save: Save, sound: Soundscape, sprites: Sprites,
  drill: Drill, onExit: () => void) {
  const canvas = body.querySelector('canvas')!
  const wavefront = body.querySelector<HTMLElement>('.wavefront')!
  const title = body.querySelector('#drill-title')!
  const tip = body.querySelector('#drill-tip')!
  const progress = body.querySelector('#drill-progress')!
  const tide = body.querySelector('#drill-tide')!
  const skill = body.querySelector<HTMLButtonElement>('[data-drill="skill"]')!
  const controller = new AbortController()
  const listener = { signal: controller.signal }
  const practiceSave = { ...save, talents: {}, campaign: { ...save.campaign, keeper: 0 } }
  let game: Game, renderer: Renderer, resetTouch: () => void
  let round: ReturnType<Game['fire']>
  let nextShot = 0, markerTime = 0, frame = 0, last = performance.now(), debt = 0
  let settled = false, closed = false
  const relay = drill === 'relay', breach = drill === 'breach'
  body.dataset.hand = save.hand

  function instruct(heading: string, detail: string) {
    if (title.textContent !== heading) title.textContent = heading
    if (tip.textContent !== detail) tip.textContent = detail
  }
  function near(angle: number) { return d2(game.cores[0], dock(angle)) <= 17 ** 2 }
  function shoot(angle: number) {
    const reach = 189
    round = game.fire(CX + reach * Math.cos(angle), CY + reach * Math.sin(angle), angle + Math.PI, 62, 8, true)
    sound.play('enemy', CX + reach * Math.cos(angle))
  }
  function finish(passed: boolean, detail: string) {
    settled = true
    resetTouch()
    instruct(passed ? '演練達標' : '這次差一點', detail)
    sound.play(passed ? 'select' : 'back')
    sound.setScene('pause')
  }
  function useSkill() {
    if (settled || document.hidden || skill.disabled) return
    if (relay) {
      game.useRelay()
      update()
      return
    }
    if (!breach) return
    const hadBreach = game.breachBurstBonus > 0
    if (game.burst()) {
      // Draw the actual blast before holding the outcome at the end of its animation.
      if (hadBreach && game.bosses > 0) return
      finish(false, '滿潮時也先扣住爆發。等第三攔打開破綻，按鈕亮金再出手。')
    }
  }
  function runInterception() {
    if (breach && game.bosses > 0) {
      if (game.burstFlash === 0) finish(true, '第三攔打開破綻，破潮爆發擊破首領。')
      return
    }
    if (game.blocks > game.precisionBlocks) {
      finish(false, '這發擋住了。把光核再往外拖，到金箭頭的交會點接彈。')
    } else if (game.hp < game.maxHp) {
      finish(false, '來彈穿過這一側。金箭頭一亮，就把光核帶到外圈等它。')
    } else if (game.precisionBlocks === lanes.length) {
      if (!breach) finish(true, '三側精準接彈，完成 ' + game.laneSwitches +
        ' 次換線，額外蓄 ' + game.switchTide + '% 潮汐，反潮掃彈 ' + game.counterSwept + ' 發。' +
        (game.surgeSeal ? ' 正式守夜可用這枚潮印強化爆發或回護。' : ''))
      else if (game.bossBreach <= 0) finish(false, '破綻已合攏。第三攔一中，就把拇指移到爆發鍵。')
      else instruct('破綻打開了', '趁首領仍在破綻中，按下金色的破潮爆發。')
    } else {
      if (!round?.alive && game.time >= nextShot) {
        shoot(lanes[game.precisionBlocks])
        if (!breach && game.precisionBlocks === 2) {
          game.fire(CX - 12, CY - 225, Math.PI / 2, 62, 8, true)
          game.fire(CX + 12, CY - 245, Math.PI / 2, 62, 8, true)
        }
        nextShot = game.time + 1.8
      }
      instruct('接住' + ['左', '右', '上'][game.precisionBlocks] + '側來彈',
        game.precisionBlocks === 2 && breach ? '潮已滿，先扣住爆發。看虛線扇面，讓第三攔朝上打回首領。' :
          game.precisionBlocks === 2 ? '看扇面內的青色括號，接住最前那發，反潮會掃掉後面的彈。' :
          game.precisionBlocks === 0 ? '循金箭頭把光核拖到外圈。接住後，準備轉向下一側。' :
            `沿著帶短線的紫箭頭換邊。${SWITCH_WINDOW} 秒內精準接下一發，多蓄 ${SWITCH_BONUS}% 潮汐。`)
    }
  }
  function runRelay() {
    if (game.relayCatches === 3) {
      finish(true, '留燈接住一發，移燈再接兩發。擋滿三發，回潮 12%。')
      return
    }
    if (game.relayPlaced && !game.relay) {
      finish(false, '留燈熄滅了。留燈後立刻轉右，接住第一發後就移燈。')
      return
    }
    if (game.hp < game.maxHp) {
      finish(false, '有來彈漏過。把光核帶到指定光圈，再放燈或移燈。')
      return
    }
    if (!game.relayPlaced) {
      instruct('在上方留燈', '把光核帶到上側光圈，按「留燈」，再移往右側。')
      markLane(north)
    } else if (game.relayCatches === 0) {
      instruct('把上側交給留燈', '把光核移往右側。上側來彈會由留燈接住。')
      markLane(east)
      if (!round?.alive && !near(north)) shoot(north)
    } else if (!game.relayShifted) {
      instruct('把燈搬到右側', '光核靠近右側光圈時按「移燈續亮」，原本的攔彈容量會一併帶過去。')
      markLane(east)
    } else {
      instruct('讓右側留燈接彈', '把光核移回上側。留燈接完右側兩發便能回潮。')
      markLane(north)
      if (!round?.alive && !near(east) && game.time >= nextShot) {
        shoot(east)
        nextShot = game.time + 0.7
      }
    }
  }
  function markLane(angle: number) {
    if (game.time < markerTime) return
    const point = dock(angle)
    game.ripple(point.x, point.y, 18, '#a7f3ef', 0.8)
    markerTime = game.time + 0.85
  }
  function update() {
    const count = relay ? game.relayCatches : game.precisionBlocks
    const status = (relay ? '留燈攔彈 ' : '精準攔截 ') + count + '／3'
    let charge = '潮汐 ' + Math.floor(game.tide) + '%'
    let label = '星潮爆發'
    let ready = breach && game.canBurst
    if (relay) {
      label = game.relayPlaced ? '移燈續亮' : '留燈'
      ready = game.relayPlaced
        ? game.relayCatches === 1 && game.canShiftRelay && near(east)
        : game.canPlaceRelay && near(north)
      if (game.relay) charge += ' · 燈火 ' + Math.ceil(game.relay.remaining) + ' 秒'
    } else if (game.bossBreach > 0) {
      label = '破潮 · 可擊破'
      charge += ' · 破綻 ' + Math.ceil(game.bossBreach) + ' 秒'
    }
    if (progress.textContent !== status) progress.textContent = status
    if (tide.textContent !== charge) tide.textContent = charge
    if (skill.disabled !== (settled || !ready)) skill.disabled = settled || !ready
    if (skill.textContent !== label) skill.textContent = label
    skill.classList.toggle('drill-finisher', game.bossBreach > 0)
  }
  function clear() {
    cancelAnimationFrame(frame)
    resetTouch?.()
    renderer?.destroy()
    game?.haptics.cancel()
  }
  function reset() {
    clear()
    game = new Game(practiceSave, sound, 'standard', 3800)
    game.spawnTime = game.fireTime = Infinity
    game.budget = 1
    game.banner = 0
    game.tide = relay ? 30 : breach ? 92 : 0
    if (breach) {
      const boss = game.boss = game.spawn(0, 0, { x: CX, y: CY - 208 })!
      // The fixed target only receives the drill's scripted volleys.
      boss.speed = 0
      boss.attack = Infinity
      boss.stage = 3
      boss.max = 250
      boss.hp = 88
      game.scoreBattle()
    }
    round = undefined
    markerTime = 0
    settled = false
    last = performance.now()
    nextShot = 0.75
    debt = 0
    renderer = new Renderer(canvas, sprites, game, wavefront)
    resetTouch = bindSteering(canvas, game, renderer, () => !settled && !document.hidden, useSkill)
    if (relay) runRelay()
    else runInterception()
    update()
    canvas.focus({ preventScroll: true })
    frame = requestAnimationFrame(tick)
  }
  function tick(now: number) {
    if (!document.hidden && !settled) {
      const started = performance.now()
      sound.beginFrame(game.quality.tier)
      debt += Math.min(0.08, (now - last) / 1000)
      while (debt >= step && !settled) {
        game.step(step)
        if (relay) runRelay()
        else runInterception()
        debt -= step
      }
      sound.endFrame()
      update()
      renderer.draw()
      game.quality.observe(now - last, performance.now() - started, game.bullets.items.length + game.enemies.items.length)
    }
    last = now
    if (!settled) frame = requestAnimationFrame(tick)
  }
  function exit() {
    if (closed) return
    closed = true
    clear()
    controller.abort()
    body.removeAttribute('data-hand')
    onExit()
  }
  body.addEventListener('click', e => {
    const action = (e.target as Element).closest<HTMLButtonElement>('[data-drill]')?.dataset.drill
    if (action === 'exit') exit()
    if (action === 'retry') reset()
    if (action === 'skill') useSkill()
  }, listener)
  canvas.addEventListener('keydown', e => {
    if (settled || document.hidden) return
    steerKey(e, game)
    if ((breach && e.code === 'Space') || (relay && e.code === 'KeyR')) {
      e.preventDefault()
      useSkill()
    }
  }, listener)
  document.addEventListener('visibilitychange', () => {
    resetTouch()
    last = performance.now()
    debt = 0
    if (document.hidden) sound.setScene('pause')
    else if (!settled) game.scoreBattle()
  }, listener)
  skill.hidden = !relay && !breach
  reset()
  return { exit }
}
