const paths: Record<string, string> = {
  share: '<circle cx="6" cy="12" r="2.6"/><circle cx="17" cy="5" r="2.6"/><circle cx="17" cy="19" r="2.6"/><path d="m8.4 10.6 6.3-4.1m-6.3 6.9 6.3 4.1"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  gem: '<path d="m3 8 5-5h8l5 5-9 13zM3 8h18M8 3l4 18 4-18"/>',
  crystal: '<path d="m12 2 7 10-7 10-7-10zM12 2v20M5 12l7 3 7-3"/>',
  sound: '<path d="M3 9h4l5-4v14l-5-4H3zM16 8c3 2 3 6 0 8M19 5c5 4 5 10 0 14"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6"/>',
  settings:
    '<path d="m9 3-.5 2-2 .9-2-.6-2 3.4L4 10.2v2.6l-1.5 1.5 2 3.4 2-.6 2 .9.5 2h4l.6-2 2-.9 2 .6 2-3.4-1.6-1.5v-2.6l1.6-1.5-2-3.4-2 .6-2-.9-.6-2z" transform="translate(1 .5)"/><circle cx="12" cy="12" r="3"/>',
  play: '<path fill="currentColor" stroke="none" d="M6 3.5 20 12 6 20.5z"/>',
  book: '<path d="M3 5c3-1 6-1 9 1 3-2 6-2 9-1v14c-3-1-6-1-9 1-3-2-6-2-9-1zM12 6v14"/>',
  wave: '<path d="M2 8q4-5 9 0t11 0M2 13q4-5 9 0t11 0M2 18q4-5 9 0t11 0"/>',
  aim: '<circle cx="12" cy="12" r="7"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/><circle cx="12" cy="12" r="1.5"/>',
  flag: '<path d="M5 21V3m0 1c5-4 9 4 15 0v10c-6 4-10-4-15 0"/>',
  activity: '<path d="M2 13h4l3-8 5 15 3-10 2 3h3"/>',
  cross: '<path d="M12 1v7m0 8v7M1 12h7m8 0h7"/><path d="m12 9 3 3-3 3-3-3z"/>',
  shield: '<path d="m12 2 8 3v6c0 5-3 8-8 11-5-3-8-6-8-11V5zM8 12l3 3 5-6"/>',
  time: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  bolt: '<path d="M14 2 4 14h7l-1 8L21 9h-8z"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  pause: '<path fill="currentColor" stroke="none" d="M6 4h4v16H6zm8 0h4v16h-4z"/>',
  orbit:
    '<circle cx="12" cy="12" r="3"/><ellipse cx="12" cy="12" rx="11" ry="5" transform="rotate(-38 12 12)"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
  plus: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
  split: '<path d="M5 20 17 8m-6 6V4m0 10h10"/>',
  swarm: '<path d="m12 2 5 5-5 5-5-5zM5 12l4 4-4 4-4-4zm14 1 4 4-4 4-4-4z"/>',
  layers: '<path d="m2 8 10-6 10 6-10 6zm0 5 10 6 10-6M2 18l10 5 10-5"/>',
  wind: '<path d="M2 8h13q6 0 4-4M2 12h17q6 0 2 6M5 16h7q4 0 3 4"/>',
  expand: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  unlock: '<path d="M7 10V7a5 5 0 0 1 10 0M4 10h16v11H4zM12 14v3"/>',
  check: '<path d="m4 12 5 5L21 5"/>',
  hand: '<path d="M8 13V5q2-3 4 0v6-2q2-3 4 0v2q2-3 4 0v5l-4 6H9l-6-9q0-3 3-2z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 10h18m-13 5h4"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  star: '<path d="m12 2 2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z"/>',
  branch:
    '<circle cx="6" cy="5" r="2"/><circle cx="17" cy="6" r="2"/><circle cx="10" cy="19" r="2"/><path d="m6 7 4 10 7-9"/>',
  archive: '<rect x="3" y="3" width="18" height="5" rx="1"/><path d="M5 8v13h14V8M9 12h6"/>',
}
export function icon(name: string, size = 20) {
  return (
    '<svg class="ico" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    (paths[name] || paths.star) +
    '</svg>'
  )
}
export const logo =
  '<svg class="brand-mark" viewBox="0 0 40 40" aria-hidden="true"><g fill="currentColor"><path d="m20 2 8 7v2H12V9zM14 13h3v7h-3zm9 0h3v7h-3zM11 21h18v3H11zm5 5h8l3 8h-5l-1-4h-2l-1 4h-5zM7 36h26v2H7zM1 13l10 2v2L1 20zm38 0-10 2v2l10 3z"/><path fill="#e7fff5" d="M18 12h4v7h-4z"/></g></svg>'
