import { Game } from './game'
import { Renderer } from './render'
import { bindSteering, steerKey } from './steering'
import { CX, CY } from './space'
import { CARDS, type Save } from './data'
import { icon } from './icons'
import type { Soundscape } from './audio'
import type { Sprites } from './sprites'
import { PRECISION_BONUS } from './interception'

const names = ['拖曳', '射擊', '裝配', '攔截', '爆發']
const titles = ['帶光核離開原位', '讓靶鰩進入射程', '裝配一道強化', '在外圈接住來彈', '釋放星潮爆發', '初航訓練完成']
const MOVE = 0, SHOT = 1, DRAFT = 2, CATCH = 3, BURST = 4, COMPLETE = 5
const catchRadius = 145

export function trainingMarkup() {
  return `<ol class="lesson-steps" aria-label="訓練進度">${names.map((n,i) =>
    `<li><b>${String(i+1).padStart(2,'0')}</b>${n}</li>`).join('')}</ol>
    <div class="lesson-field"><canvas tabindex="0" aria-label="訓練海域，拖曳光核或使用方向鍵" aria-describedby="lesson-tip"></canvas>
    <div class="wavefront" hidden></div><div class="swipe-cue" aria-hidden="true">${icon('hand',24)}</div>
    <div class="lesson-tide" hidden><label for="lesson-charge">潮汐 <span></span></label><progress id="lesson-charge" max="100"></progress></div>
    <div class="lesson-seal" hidden>${icon('flag',44)}</div></div>
    <section class="lesson-dock"><div aria-live="polite" aria-atomic="true"><h3 id="lesson-title"></h3><p id="lesson-tip"></p></div>
    <div class="lesson-options"></div><div class="lesson-actions"></div></section>`
}

export function train(body: HTMLElement, save: Save, sound: Soundscape, sprites: Sprites,
  destination: string, onComplete: () => void, onExit: (complete: boolean) => void) {
  const canvas = body.querySelector('canvas')!
  const game = new Game({ ...save, talents: {}, campaign: { ...save.campaign, keeper: 0 } }, sound, 'standard', 1505)
  game.spawnTime = Infinity
  game.banner = 0
  const renderer = new Renderer(canvas, sprites, game, body.querySelector('.wavefront')!, true)
  const startPoint = { ...game.cores[0] }
  body.dataset.hand = save.hand
  const actions = body.querySelector<HTMLElement>('.lesson-actions')!
  const options = body.querySelector<HTMLElement>('.lesson-options')!
  const tideMeter = body.querySelector<HTMLElement>('.lesson-tide')!
  const charge = tideMeter.querySelector('progress')!
  const shootTarget = { x: CX, y: CY - 213 }
  const catchPoint = { x: CX + catchRadius, y: CY }
  const controller = new AbortController()
  const listener = { signal: controller.signal }
  let stage = MOVE, steered = false, frame = 0, last = performance.now(), debt = 0, closed = false
  let pick = '', equipped = '', nextMark = 0, nextRound = 0, blocksBeforeRound = 0, practiceShield = 0
  let round: ReturnType<Game['fire']>
  const tips = [
    save.control === 'relative' ? '在海域下半部按住往左滑。拇指放開後，可以換個位置接著拖。' :
      save.control === 'offset' ? '按住海域往左拖。光核會跟著指尖上方的瞄準點移動。' : '按住海域往左拖，讓光核沿燈塔周圍的軌道移動。',
    '往上方光圈移動。靶鰩進入射程就會自動開火，留在附近直到擊破。',
    '選一張卡，按「裝配並前往」。確認前可以改選。',
    '循金箭頭把光核帶到右側光圈。精準攔截會蓄滿這次的潮汐。',
    '精準攔截使潮汐蓄滿。按下爆發鍵' +
      (save.doubleTap ? '，或快速點兩下海域，清掉靶群。' : '清掉靶群。'),
    '實戰中同樣能靠攔彈蓄潮。潮滿可用來清敵，也可在塔身受損時選擇回護。',
  ]
  function updateTide() {
    const value = Math.floor(game.tide)
    if (charge.value === value && charge.hasAttribute('value')) return
    charge.value = value
    tideMeter.querySelector('span')!.textContent = value + '%'
  }
  function update() {
    body.dataset.lesson = String(stage)
    body.querySelectorAll('.lesson-steps li').forEach((li,i) => {
      li.classList.toggle('passed', i < stage)
      if (i === stage) li.setAttribute('aria-current','step')
      else li.removeAttribute('aria-current')
      li.querySelector('b')!.textContent = i < stage ? '✓' : '0' + (i + 1)
    })
    body.querySelector('#lesson-title')!.textContent = titles[stage]
    body.querySelector('#lesson-tip')!.textContent = (stage === CATCH ? '已裝配' + equipped + '。' : '') + tips[stage]
    options.innerHTML = stage === DRAFT ? game.offers.map(c =>
      `<button class="lesson-card" data-pick="${c.id}" aria-pressed="false">${icon(c.icon,24)}<span><strong>${c.name}</strong><small>${c.desc}</small></span><b aria-hidden="true">✓</b></button>`).join('') : ''
    actions.innerHTML = stage === COMPLETE ? `<button class="primary" data-lesson="exit">${icon('flag',18)}${destination}</button>` :
      `<button class="lesson-skip" data-lesson="exit">跳過教學</button>${stage === DRAFT ? '<button class="primary" data-lesson="equip" disabled>裝配並前往</button>' :
        stage === BURST ? `<button class="primary" data-lesson="burst">${icon('bolt',19)}星潮爆發</button>` : ''}`
    tideMeter.hidden = stage !== CATCH && stage !== BURST
    if (!tideMeter.hidden) updateTide()
    if (stage === DRAFT) options.querySelector('button')?.focus({ preventScroll: true })
    if (stage === CATCH || stage === SHOT) canvas.focus({ preventScroll: true })
    if (stage === BURST || stage === COMPLETE) actions.querySelector<HTMLElement>('.primary')?.focus({ preventScroll: true })
  }
  function fireBurst() {
    if (document.hidden || stage !== BURST || !game.burst()) return
    reset()
    stage = COMPLETE
    onComplete()
    update()
  }
  const reset = bindSteering(canvas, game, renderer,
    () => !document.hidden && stage < COMPLETE && stage !== DRAFT, fireBurst, () => { steered = true }, () => stage === BURST)
  function exit() {
    if (closed) return
    closed = true
    cancelAnimationFrame(frame)
    reset()
    controller.abort()
    renderer.destroy()
    game.haptics.cancel()
    body.removeAttribute('data-lesson')
    body.removeAttribute('data-hand')
    onExit(stage === COMPLETE)
  }
  body.addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button')
    if (!b) return
    if (b.dataset.lesson === 'exit') {
      sound.play(stage === COMPLETE ? 'depart' : 'back')
      exit()
    }
    else if (b.dataset.lesson === 'burst') fireBurst()
    else if (stage === DRAFT && b.dataset.pick) {
      pick = b.dataset.pick
      equipped = b.querySelector('strong')!.textContent!
      options.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach(card =>
        card.setAttribute('aria-pressed', String(card === b)))
      actions.querySelector<HTMLButtonElement>('[data-lesson="equip"]')!.disabled = false
      sound.play('select')
    } else if (stage === DRAFT && b.dataset.lesson === 'equip' && game.choose(pick)) {
      game.spawnTime = game.fireTime = Infinity
      game.banner = 0
      game.budget = 1
      practiceShield = game.shield
      // An ordinary block leaves a little tide missing. The real precision bonus fills it.
      game.tide = 100 - 1.5 - PRECISION_BONUS
      nextRound = game.time + 0.75
      nextMark = game.time
      stage = CATCH
      update()
    }
  }, listener)
  canvas.addEventListener('keydown', e => {
    if (e.key.startsWith('Arrow')) { steered = true; steerKey(e,game) }
    if (e.code === 'Space') { e.preventDefault(); fireBurst() }
  }, listener)
  document.addEventListener('visibilitychange', () => {
    reset()
    last = performance.now()
    debt = 0
    sound.setScene(document.hidden || stage === DRAFT || stage === COMPLETE ? 'pause' : 'battle')
  }, listener)
  function guide(x: number, y: number, color: string) {
    if (game.time < nextMark) return
    game.ripple(x, y, 19, color, 0.72)
    nextMark = game.time + 0.8
  }
  function practiceCatch() {
    if (game.precisionBlocks > 0) {
      for (let i = 0; i < 6; i++) {
        const a = Math.PI * i / 3
        const target = game.spawn(0, -1, { x: CX + 169 * Math.cos(a), y: CY + 169 * Math.sin(a) })!
        target.speed = 0
      }
      stage = BURST
      update()
      return
    }
    guide(catchPoint.x, catchPoint.y, '#ffe0a1')
    if (round?.alive || game.time < nextRound) return
    if (round) {
      body.querySelector('#lesson-tip')!.textContent = game.blocks > blocksBeforeRound
        ? '擋住了！再往外拖到金色光圈，下發就能精準攔截。'
        : '這發漏過了。下一發仍從右側來，先到金色光圈等它。'
      game.hp = game.maxHp
      game.shield = practiceShield
      game.tide = 100 - 1.5 - PRECISION_BONUS
      game.interceptCount = game.interceptTime = 0
      updateTide()
    }
    blocksBeforeRound = game.blocks
    round = game.fire(CX + 222, CY, Math.PI, 74, 8, true)
    nextRound = game.time + 3.6
    sound.play('enemy', catchPoint.x)
  }
  function tick(t: number) {
    if (!document.hidden && stage !== DRAFT && (stage < COMPLETE || game.burstFlash > 0)) {
      const started = performance.now()
      sound.beginFrame(game.quality.tier)
      debt += Math.min(.08, (t - last) / 1000)
      while (debt >= 1 / 60) {
        game.step(1 / 60)
        debt -= 1 / 60
      }
      sound.endFrame()
      renderer.draw()
      game.quality.observe(t - last, performance.now() - started, game.bullets.items.length + game.enemies.items.length)
      if (stage === MOVE && steered && Math.hypot(game.cores[0].x-startPoint.x,game.cores[0].y-startPoint.y) > 26) {
        stage = SHOT
        const target = game.spawn(0, -1, shootTarget)!
        target.speed = 0
        target.hp = target.max = 16
        game.budget = 0
        update()
      } else if (stage === SHOT && game.phase === 'upgrade') {
        stage = DRAFT
        reset()
        game.offers = CARDS.filter(c => ['power','split','shield'].includes(c.id))
        update()
      } else if (stage === SHOT) {
        guide(shootTarget.x, shootTarget.y, '#a7f3ef')
      } else if (stage === CATCH) {
        practiceCatch()
        updateTide()
      }
    }
    last = t
    if (stage === COMPLETE && game.burstFlash <= 0) {
      body.querySelector<HTMLElement>('.lesson-seal')!.hidden = false
      sound.setScene('pause')
      return
    }
    frame = requestAnimationFrame(tick)
  }
  update()
  canvas.focus({ preventScroll: true })
  frame = requestAnimationFrame(tick)
  return { exit }
}
