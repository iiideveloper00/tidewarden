import type { Card } from './data'

// Each tracing occupies the same 40-unit observation plate. Repeated parts share a pivot at its centre.
const path = (d: string) => `<path d="${d}"/>`
const circle = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}"/>`
const copies = (shape: string, n: number) =>
  Array.from({ length: n }, (_, i) => `<g transform="rotate(${(360 * i) / n} 20 20)">${shape}</g>`).join('')
const diamond = path('M20 13 25 20 20 27 15 20Z')
const spike = path('m19 13 1-10 3 9-3-2Z')
const arc = path('m23 3-13 17h9l-3 16L31 16h-9Z')
const splash = copies(path('m18 10 2-6 2 6'), 8)
const bee = path('m20 14 4 6-4 8-4-8Zm-4 7-9-10 7 2 3 5m7 3 9-10-7 2-3 5')
const shield = path('m20 5 12 5v9q0 10-12 16Q8 29 8 19v-9Z')
const orbit = '<ellipse cx="20" cy="20" rx="16" ry="7" transform="rotate(-33 20 20)"/>'
const designs: Record<string, string> = {
  power: diamond + path('M2 13 16 17M2 27l14-5m8-2h14m-6-3 6 3-6 3'),
  tempo: path('M2 21h6l4-10 6 20 6-24 5 14h9M8 32h6m12-23h8'),
  split: path('m3 31 13-10 8-15m-8 15 20-8m-20 8 18 8') + diamond,
  pierce: path('m3 33 24-24 9-4-4 9L7 36ZM9 12q0-5 6-4m10 23q7 0 7-7'),
  seek: circle(28, 10, 5) + path('M3 34q16 4 14-10t8-13M25 4l3-3m6 11 4 1'),
  core: orbit + circle(18, 22, 6) + circle(31, 12, 3.5),
  well: path('M3 21C5 8 30 5 35 16s-14 19-22 13-1-16 11-15 8 11 0 12-10-5-4-6') + circle(20, 20, 1),
  arc,
  slow: path('M10 5h20m-20 30h20M12 6q0 9 8 14-8 7-8 14m16-28q0 9-8 14 8 8 8 14m-13-4 5-5 5 5z'),
  shield: shield + path('M13 19q7 5 14-2m-7-7v18'),
  drone: bee + path('M10 27l-4 5m24-5 4 5'),
  blast: splash + circle(20, 20, 6) + path('m17 17 4-4 5 3'),
  crit: copies(path('M20 2v7m-4 2 4-2 4 2'), 4) + diamond,
  speed: path('m4 25 9-9m-7 3 8-8m-1 19 8-8M12 26l11-15 12-6-6 12-14 11Z'),
  mass: path('m20 3 13 10-1 14-12 10L8 26 7 13Zm0 0 1 14 12-4m-12 4-14-4m14 4-1 20'),
  echo: path('m5 30 12-15m-7 20 13-15m-6 16 13-16M17 10q13 0 14 14m-8-20q12 1 13 13'),
  push: path('M4 30q19 3 26-19M7 22q12 1 16-13M11 15q5 0 6-6m9-1 6-5 3 8'),
  repair: path('m8 32 12-15q-4-11 8-13l-3 7 4 4 7-4q-1 10-12 10L12 35Z') + circle(11, 31, 1),
  hull: path('m4 21 6 10h19l7-10-16 4Zm5-7 11 3 11-3m-18-4 7 2 7-2M20 4v8'),
  tide: path('M20 3Q6 20 8 26q3 13 17 7 13-7-5-30Zm-6 22q6 5 12-3'),
  nova: circle(20, 20, 7) + copies(path('m20 4-3 7 4-2 2 4'), 6),
  blade: orbit + copies(path('M20 11q7-4 9-9l-2 10-7 3Z'), 3),
  mend: path('M20 34q-2-17 9-25m-9 17Q5 25 7 12q13 0 14 13m1-4Q20 6 33 4q3 15-11 17'),
  wake: path('M4 9q8 8 16 1t16-1M4 18q8 8 16 1t16-1M4 27q8 8 16 1t16-1'),
  prism: copies(spike, 6) + diamond,
  return: path('m5 33 21-23 9-5-4 10-18 18m-2-17Q3 22 7 29q6 8 18 3l7-6m-7 0 8-1-1 8'),
  quake: circle(20, 20, 8) + path('M3 15q8-14 20-11m4 2q10 6 9 15M6 24q7 17 24 9m-15-7 8-10-1 7 5-1'),
  storm: copies(path('M20 19 10 16l4-4-9-4m9 5-2-6'), 3) + circle(20, 20, 3),
  hive: bee + path('m3 21 5 5-1 8m30-13-5 5 1 8M17 9l3-5 3 5'),
  undertow: orbit + path('M3 31q11 6 20-1t13-2M5 9q8 4 15-3') + diamond,
  razor: copies(path('M20 16q7-6 10-13 0 12-7 17Z'), 6) + circle(20, 20, 3),
  ember: copies(path('M20 3q-10 9-7 13l4-3 3 4'), 4) + circle(20, 20, 5),
}
export function gearIcon(card: Card) {
  const evolved = card.rarity === 'evolved'
  const color = evolved ? '#ffda8b' : { beam: '#a7ddd6', field: '#c5b5ed', hull: '#a8d7aa' }[card.family]
  return `<svg class="gear-plate${evolved ? ' golden' : ''}" viewBox="0 0 48 48" aria-hidden="true" style="color:${color}"><g transform="translate(4 4)" stroke="currentColor" fill="none" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${designs[card.id]}</g>${evolved ? '<path d="M1 12V1h11m24 0h11v11M1 36v11h11m24 0h11V36" fill="none" stroke="currentColor"/>' : ''}</svg>`
}
