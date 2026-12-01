import { TALENTS, type Save } from './data'
import { random } from './calendar'
import { icon } from './icons'
import { clamp } from './space'

const sky: Record<string, [number, number]> = {
  armor: [230, 103],
  focus: [377, 103],
  salvage: [199, 245],
  charge: [393, 247],
  ballast: [67, 177],
  lens: [545, 188],
  guard: [62, 327],
  edge: [563, 345],
  regen: [235, 408],
  cadence: [409, 415],
  cache: [74, 491],
  magnet: [121, 351],
  patch: [137, 592],
  refit: [272, 564],
  reserve: [498, 322],
  ignite: [549, 495],
  swift: [350, 600],
  signal: [466, 556],
}
const width = 630,
  height = 695
const ink = (id: string) => (sky[id][0] < 315 ? '#83dec8' : '#e9bd83')
const stars = () => {
  const rng = random(2479)
  return Array.from(
    { length: 155 },
    () =>
      `<circle cx="${(rng() * width).toFixed(1)}" cy="${(rng() * height).toFixed(1)}" r="${(0.5 + rng() * 1.25).toFixed(1)}" opacity="${(0.17 + rng() * 0.55).toFixed(2)}"/>`,
  ).join('')
}
export function constellationMarkup(save: Save) {
  const lines = TALENTS.filter((t) => t.parent)
    .map((t) => {
      const [x, y] = sky[t.id],
        [px, py] = sky[t.parent]
      return `<path data-link="${t.id}" d="M${px},${py} L${x},${y}" stroke="${ink(t.id)}"/>`
    })
    .join('')
  return `<div class="sky-toolbar"><span>${icon('hand', 15)}拖曳星圖 · 雙指縮放</span><b>${icon('gem', 16)} <span data-dust>${save.dust}</span></b></div>
    <div class="sky-view" aria-label="可拖曳縮放的天賦星座圖"><div class="sky-sheet" style="width:${width}px;height:${height}px">
    <svg viewBox="0 0 ${width} ${height}" aria-hidden="true"><g fill="#cfe9e1">${stars()}</g><g class="sky-guides" fill="none" stroke="#729898" opacity=".16">
    <circle cx="319" cy="341" r="272"/><circle cx="319" cy="341" r="194" stroke-dasharray="2 6"/><path d="M0 341h630 M319 0v695" stroke-dasharray="3 11"/></g>
    <g class="sky-links" fill="none">${lines}</g></svg>
    <span class="sky-name left">塔基座</span><span class="sky-name right">聚焦座</span>
    ${TALENTS.map((t) => `<button class="sky-node" data-star="${t.id}" aria-label="${t.name}" style="left:${sky[t.id][0]}px;top:${sky[t.id][1]}px;--star:${ink(t.id)}"><i>${icon(t.icon, 21)}</i><strong>${t.name}</strong><small></small></button>`).join('')}</div></div>
    <div class="chart-controls"><label><span class="sr-only">定位星點</span><select aria-label="定位星點">${TALENTS.map((t) => `<option value="${t.id}">${t.name}</option>`).join('')}</select></label>
    <button data-zoom="out" aria-label="縮小">−</button><button data-zoom="reset" aria-label="回到選取星點">定位</button><button data-zoom="in" aria-label="放大">＋</button></div>
    <div class="star-detail" aria-live="polite"></div>`
}
export function bindConstellation(body: HTMLElement, save: Save, selectionSound: () => void) {
  const view = body.querySelector<HTMLElement>('.sky-view')!,
    sheet = body.querySelector<HTMLElement>('.sky-sheet')!
  const select = body.querySelector('select')!,
    details = body.querySelector<HTMLElement>('.star-detail')!
  const nodes = Array.from(sheet.querySelectorAll<HTMLButtonElement>('button[data-star]'))
  let selected = 'armor',
    scale = 1,
    x = 0,
    y = 0
  function position() {
    const w = view.clientWidth,
      h = view.clientHeight
    const limit = (v: number, frame: number, paper: number) =>
      paper * scale < frame ? (frame - paper * scale) / 2 : clamp(v, frame - paper * scale, 0)
    x = limit(x, w, width)
    y = limit(y, h, height)
    sheet.style.transform = `translate3d(${x}px,${y}px,0) scale(${scale})`
    for (const b of body.querySelectorAll<HTMLButtonElement>('[data-zoom]')) {
      b.disabled = (scale <= 0.8 && b.dataset.zoom === 'out') || (scale >= 1.7 && b.dataset.zoom === 'in')
    }
  }
  function center(root = false) {
    const [sx, sy] = sky[selected]
    x = view.clientWidth / 2 - (root ? 305 : sx) * scale
    y = (root ? 100 : view.clientHeight * 0.48) - sy * scale
    position()
  }
  function refresh() {
    const t = TALENTS.find((t) => t.id === selected)!
    const lv = save.talents[t.id] || 0,
      locked = !!t.parent && !save.talents[t.parent],
      cost = t.cost * (lv + 1)
    const parent = TALENTS.find((p) => p.id === t.parent)
    for (const node of nodes) {
      const id = node.dataset.star!,
        t = TALENTS.find((t) => t.id === id)!,
        level = save.talents[id] || 0
      node.classList.toggle('lit', level > 0)
      node.classList.toggle('unlit', !!t.parent && !save.talents[t.parent])
      node.setAttribute('aria-pressed', String(id === selected))
      node.querySelector('small')!.textContent = level + '/5'
      const link = sheet.querySelector(`[data-link="${id}"]`)
      if (link) link.classList.toggle('lit', !!save.talents[t.parent])
    }
    select.value = selected
    details.style.setProperty('--star', ink(t.id))
    details.innerHTML = `<div class="star-inspect"><i>${icon(t.icon, 25)}</i><div><small>${sky[t.id][0] < 315 ? '塔基座' : '聚焦座'} · 永久天賦</small><h3>${t.name}</h3></div><b>${lv}／5 級</b></div>
    <p>${t.desc}</p><div class="star-steps" aria-hidden="true">${[1, 2, 3, 4, 5].map((n) => '<i class="' + (n <= lv ? 'on' : '') + '"></i>').join('')}</div>
    <button class="primary wide" data-action="buy-talent" data-id="${t.id}" ${locked || lv === 5 || cost > save.dust ? 'disabled' : ''}>${icon(locked ? 'branch' : 'gem', 17)}${locked ? '先點亮「' + parent!.name + '」' : lv === 5 ? '已達最高等級' : cost > save.dust ? '尚缺 ' + (cost - save.dust) + ' 星塵' : (lv ? '強化至 ' + (lv + 1) + ' 級' : '點亮星點') + ' · ' + cost + ' 星塵'}</button>`
  }
  function choose(id: string, focus = false) {
    selectionSound()
    selected = id
    refresh()
    if (focus) center()
  }
  function zoomAt(next: number, fromX: number, fromY: number, toX = fromX, toY = fromY) {
    const ratio = clamp(next, 0.8, 1.7) / scale
    x = toX - (fromX - x) * ratio
    y = toY - (fromY - y) * ratio
    scale = clamp(next, 0.8, 1.7)
    position()
  }
  const touches = new Map<number, { x: number; y: number }>()
  const local = (e: PointerEvent | WheelEvent) => {
    const r = view.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  let tap = '',
    moved = false,
    start = { x: 0, y: 0 }
  view.onpointerdown = (e) => {
    if (e.button !== 0 || touches.size >= 2) return
    const p = local(e)
    if (!touches.size) {
      start = p
      moved = false
      tap = (e.target as Element).closest<HTMLElement>('[data-star]')?.dataset.star ?? ''
    } else {
      moved = true
      tap = ''
    }
    touches.set(e.pointerId, p)
    view.setPointerCapture(e.pointerId)
  }
  view.onpointermove = (e) => {
    const old = touches.get(e.pointerId)
    if (!old) return
    const p = local(e)
    const other = Array.from(touches.entries()).find(([id]) => id !== e.pointerId)?.[1]
    touches.set(e.pointerId, p)
    if (other) {
      const before = Math.hypot(old.x - other.x, old.y - other.y),
        after = Math.hypot(p.x - other.x, p.y - other.y)
      if (before > 2)
        zoomAt(
          (scale * after) / before,
          (old.x + other.x) / 2,
          (old.y + other.y) / 2,
          (p.x + other.x) / 2,
          (p.y + other.y) / 2,
        )
    } else {
      if (Math.hypot(p.x - start.x, p.y - start.y) > 6) moved = true
      x += p.x - old.x
      y += p.y - old.y
      position()
    }
  }
  view.onpointerup = (e) => {
    if (!touches.delete(e.pointerId)) return
    if (!moved && !touches.size && tap) choose(tap)
    tap = ''
  }
  view.onlostpointercapture = view.onpointercancel = (e) => {
    touches.delete(e.pointerId)
    tap = ''
  }
  for (const b of nodes)
    b.onclick = (e) => {
      if (e.detail === 0) choose(b.dataset.star!, true)
    }
  select.onchange = () => choose(select.value, true)
  view.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      const p = local(e)
      zoomAt(scale * Math.exp(-e.deltaY * 0.002), p.x, p.y)
    },
    { passive: false },
  )
  for (const b of body.querySelectorAll<HTMLButtonElement>('[data-zoom]'))
    b.onclick = () => {
      selectionSound()
      if (b.dataset.zoom === 'reset') {
        scale = 1
        center()
        return
      }
      zoomAt(scale + (b.dataset.zoom === 'in' ? 0.2 : -0.2), view.clientWidth / 2, view.clientHeight / 2)
    }
  refresh()
  center(true)
  return { refresh, resize: position }
}
