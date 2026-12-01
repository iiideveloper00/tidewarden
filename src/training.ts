import { Game } from './game'
import { Renderer } from './render'
import { bindSteering, steerKey } from './steering'
import { CX, CY } from './space'
import { CARDS, type Save } from './data'
import { icon } from './icons'
import type { Soundscape } from './audio'
import type { Sprites } from './sprites'

const names = ['拖曳', '射擊', '升級', '爆發']
const titles = ['帶光核離開原位', '讓靶鰩進入射程', '裝配一道強化', '釋放星潮爆發', '初航訓練完成']

export function trainingMarkup() {
  return `<ol class="lesson-steps" aria-label="訓練進度">${names.map((n,i) =>
    `<li><b>${String(i+1).padStart(2,'0')}</b>${n}</li>`).join('')}</ol>
    <div class="lesson-field"><canvas tabindex="0" aria-label="訓練海域，拖曳光核或使用方向鍵" aria-describedby="lesson-tip"></canvas>
    <div class="wavefront" hidden></div><div class="swipe-cue" aria-hidden="true">${icon('hand',24)}</div><div class="lesson-seal" hidden>${icon('flag',44)}</div></div>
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
  const controller = new AbortController()
  const listener = { signal: controller.signal }
  let stage = 0, steered = false, frame = 0, last = performance.now(), debt = 0, closed = false
  let equipped = ''
  const tips = [
    save.control === 'relative' ? '在海域下半部按住往左滑。拇指放開後，可以換個位置接著拖。' :
      save.control === 'offset' ? '按住海域往左拖。光核會跟著指尖上方的瞄準點移動。' : '按住海域往左拖，讓光核沿燈塔周圍的軌道移動。',
    '把光核往上方的靶鰩帶。靠近後會自動開火，保持在射程內直到擊破。',
    '每波清場可從三張卡選一張。點選想試用的裝備，效果立即生效。',
    '實戰靠擊破與攔彈蓄潮。這次已為你充滿，按下爆發鍵' +
      (save.doubleTap ? '或快速點兩下海域。' : '清除靶群。'),
    '你已掌握移動、自動射擊、選卡與爆發。隨時可從設定回到這裡練習。',
  ]
  function update() {
    body.dataset.lesson = String(stage)
    body.querySelectorAll('.lesson-steps li').forEach((li,i) => {
      li.classList.toggle('passed', i < stage)
      if (i === stage) li.setAttribute('aria-current','step')
      else li.removeAttribute('aria-current')
      li.querySelector('b')!.textContent = i < stage ? '✓' : '0' + (i + 1)
    })
    body.querySelector('#lesson-title')!.textContent = titles[stage]
    body.querySelector('#lesson-tip')!.textContent = (stage === 3 ? '已裝配' + equipped + '。' : '') + tips[stage]
    options.innerHTML = stage === 2 ? game.offers.map(c =>
      `<button class="lesson-card" data-pick="${c.id}">${icon(c.icon,24)}<span><strong>${c.name}</strong><small>${c.desc}</small></span>${icon('chevron',16)}</button>`).join('') : ''
    actions.innerHTML = stage === 4 ? `<button class="primary" data-lesson="exit">${icon('flag',18)}${destination}</button>` :
      `<button class="lesson-skip" data-lesson="exit">跳過教學</button>${stage === 3 ? `<button class="primary" data-lesson="burst">${icon('bolt',19)}星潮爆發 · 100%</button>` : ''}`
    body.querySelector<HTMLElement>('.lesson-seal')!.hidden = stage !== 4
    if (stage === 2) options.querySelector('button')?.focus({ preventScroll: true })
    if (stage === 3 || stage === 4) actions.querySelector<HTMLElement>('.primary')?.focus({ preventScroll: true })
  }
  function fireBurst() {
    if (stage !== 3 || !game.burst()) return
    stage = 4
    onComplete()
    update()
  }
  const reset = bindSteering(canvas, game, renderer, () => stage < 4 && stage !== 2, fireBurst, () => { steered = true })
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
    onExit(stage === 4)
  }
  body.addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button')
    if (!b) return
    if (b.dataset.lesson === 'exit') {
      sound.play(stage === 4 ? 'depart' : 'back')
      exit()
    }
    else if (b.dataset.lesson === 'burst') fireBurst()
    else if (stage === 2 && b.dataset.pick && game.choose(b.dataset.pick)) {
      equipped = b.querySelector('strong')!.textContent!
      game.spawnTime = game.fireTime = Infinity
      game.banner = 0
      game.tide = 100
      for (let i = 0; i < 6; i++) {
        const a = Math.PI * i / 3
        const target = game.spawn(0, -1, { x: CX + 169 * Math.cos(a), y: CY + 169 * Math.sin(a) })!
        target.speed = 0
      }
      stage = 3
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
    sound.setScene(document.hidden || stage === 2 || stage === 4 ? 'pause' : 'battle')
  }, listener)
  function tick(t: number) {
    if (!document.hidden && stage !== 2 && (stage < 4 || game.burstFlash > 0)) {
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
      if (stage === 0 && steered && Math.hypot(game.cores[0].x-startPoint.x,game.cores[0].y-startPoint.y) > 26) {
        stage = 1
        const target = game.spawn(0,-1,{ x:CX, y:CY-235 })!
        target.speed = 0
        target.hp = target.max = 16
        game.budget = 0
        update()
      } else if (stage === 1 && game.phase === 'upgrade') {
        stage = 2
        reset()
        game.offers = CARDS.filter(c => ['power','split','shield'].includes(c.id))
        update()
      }
    }
    last = t
    if (stage === 4 && game.burstFlash <= 0) { sound.setScene('pause'); return }
    frame = requestAnimationFrame(tick)
  }
  update()
  canvas.focus({ preventScroll: true })
  frame = requestAnimationFrame(tick)
  return { exit }
}
