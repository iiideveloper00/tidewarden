import { CX, CY } from './space'
import type { Game } from './game'
import type { Renderer } from './render'

const dragScale = { steady: 1.05, standard: 1.35, swift: 1.75 }

export function bindSteering(canvas: HTMLCanvasElement, game: Game, paint: Renderer,
  enabled: () => boolean, onBurst: () => void, onDrag?: () => void, skillsReady = () => true) {
  const save = game.save
  let pointer: number | undefined,
    downX = 0,
    downY = 0,
    downTime = 0,
    readyOnPress = false,
    moved = false,
    lastX = 0, lastY = 0, aimX = 0, aimY = 0
  let lastTap = 0, lastTapX = 0, lastTapY = 0
  const reset = () => {
    const id = pointer
    pointer = undefined
    if (id !== undefined && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
    game.aiming = false
    lastTap = 0
  }
  const move = (e: PointerEvent) => {
    if (save.control === 'relative') {
      const scale = dragScale[save.dragSpeed]
      aimX += paint.dragDistance(e.clientX - lastX) * scale
      aimY += paint.dragDistance(e.clientY - lastY) * scale
      const radius = Math.hypot(aimX, aimY)
      if (radius > 151) {
        aimX *= 151 / radius
        aimY *= 151 / radius
      }
      game.move(CX + aimX, CY + aimY)
    } else {
      const offset = save.control === 'offset'
      const p = paint.point(e.clientX + (offset ? (save.hand === 'left' ? 18 : -18) : 0), e.clientY - (offset ? 58 : 0))
      game.move(p.x, p.y)
    }
    lastX = e.clientX
    lastY = e.clientY
  }
  canvas.onpointerdown = (e) => {
    if (!enabled() || pointer !== undefined || e.button !== 0) return
    pointer = e.pointerId
    canvas.setPointerCapture(pointer)
    downX = lastX = e.clientX
    downY = lastY = e.clientY
    aimX = Math.cos(game.targetAngle) * game.targetRadius
    aimY = Math.sin(game.targetAngle) * game.targetRadius
    game.aiming = true
    downTime = performance.now()
    readyOnPress = skillsReady() && save.doubleTap && game.tide >= 100
    moved = false
    move(e)
  }
  canvas.onpointermove = (e) => {
    if (e.pointerId === pointer && enabled()) {
      moved ||= Math.hypot(e.clientX - downX, e.clientY - downY) > 13
      move(e)
      if (moved) onDrag?.()
    }
  }
  canvas.onpointerup = (e) => {
    if (e.pointerId !== pointer) return
    if (enabled()) {
      moved ||= Math.hypot(e.clientX - downX, e.clientY - downY) > 13
      if (e.clientX !== lastX || e.clientY !== lastY) {
        move(e)
        if (moved) onDrag?.()
      }
    }
    pointer = undefined
    game.aiming = false
    const now = performance.now()
    if (readyOnPress && save.doubleTap && game.tide >= 100 && !moved && enabled() && now - downTime < 300) {
      if (lastTap > 0 && now - lastTap < 350 && Math.hypot(e.clientX - lastTapX, e.clientY - lastTapY) < 36) {
        onBurst()
        lastTap = 0
      } else {
        lastTap = now
        lastTapX = e.clientX
        lastTapY = e.clientY
      }
    } else lastTap = 0
  }
  canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
    if (e.pointerId === pointer) reset()
  }
  return reset
}

export function steerKey(e: KeyboardEvent, game: Game) {
  if (e.key.startsWith('Arrow')) {
    e.preventDefault()
    if (e.key === 'ArrowLeft') game.targetAngle -= 0.14
    if (e.key === 'ArrowRight') game.targetAngle += 0.14
    if (e.key === 'ArrowUp') game.targetRadius = Math.min(151, game.targetRadius + 8)
    if (e.key === 'ArrowDown') game.targetRadius = Math.max(46, game.targetRadius - 8)
  }
}

export function bindBattleButtons(controls: HTMLElement, enabled = () => true) {
  // Chromium may suppress the next compatibility click after steering. Accept an
  // actual tap that began on this button, including while the cards are flipping.
  let pressed: HTMLElement | null = null
  let action: string | undefined
  let id = -1, x = 0, y = 0
  controls.addEventListener('touchstart', e => {
    pressed = enabled() && e.touches.length === 1 ? (e.target as Element).closest('button:enabled,summary') : null
    if (!pressed) return
    action = pressed.dataset.action
    const touch = e.touches[0]
    id = touch.identifier
    x = touch.clientX
    y = touch.clientY
  }, { passive: true })
  controls.addEventListener('touchmove', e => {
    const touch = e.touches[0]
    if (e.touches.length !== 1 || Math.hypot(touch.clientX - x, touch.clientY - y) > 10) pressed = null
  }, { passive: true })
  controls.addEventListener('touchcancel', () => { pressed = null })
  controls.addEventListener('touchend', e => {
    const button = pressed
    pressed = null
    if (!button || !enabled() || button.matches(':disabled') || e.touches.length || e.changedTouches.length !== 1) return
    const touch = e.changedTouches[0]
    if (touch.identifier !== id || Math.hypot(touch.clientX - x, touch.clientY - y) > 10 ||
        !button.contains(document.elementFromPoint(touch.clientX, touch.clientY))) return
    e.preventDefault()
    if (button.dataset.action === action) button.click()
  }, { passive: false })
}
