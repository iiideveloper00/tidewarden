export const VANGUARD_GOLD = '#ffd283'

export function traceVanguard(path: Pick<Path2D, 'moveTo' | 'lineTo' | 'closePath'>,
  x: number, y: number, vx: number, vy: number) {
  const dx = vx * .029, dy = vy * .029
  path.moveTo(x + dx * .4, y + dy * .4)
  path.lineTo(x - dx - dy * .44, y - dy + dx * .44)
  path.lineTo(x - dx * .72, y - dy * .72)
  path.lineTo(x - dx + dy * .44, y - dy - dx * .44)
  path.closePath()
}
