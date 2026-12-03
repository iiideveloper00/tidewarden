import type { Game, WatchEntry } from './game'

export const WATCH_LOG_LIMIT = 12

export interface WatchSplit {
  wave: number
  loss: number
  precision: number
  ms?: number
  combatMs?: number
  order?: WatchEntry['order']
}

export function timedSplit(split: WatchSplit | undefined, order: WatchSplit['order']) {
  return split && split.order === order ? split.combatMs ?? split.ms : undefined
}

export function paceText(delta: number) {
  const tenths = Math.round(Math.abs(delta) / 100)
  return tenths === 0 ? '同速' : (delta < 0 ? '快 ' : '慢 ') + (tenths / 10).toFixed(1) + ' 秒'
}

export function comparablePace(current: WatchSplit, previous?: WatchSplit) {
  if (!previous || previous.order !== current.order) return
  const combat = previous.combatMs !== undefined && current.combatMs !== undefined
  const baseline = combat ? previous.combatMs : previous.ms
  const elapsed = combat ? current.combatMs : current.ms
  if (baseline !== undefined && elapsed !== undefined) return { delta: elapsed - baseline, combat }
}

export interface WatchScore {
  seed: number
  waves: number
  kills: number
  precision: number
  splits: WatchSplit[]
}

function count(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

export function readWatchScore(raw: unknown): WatchScore | undefined {
  if (!raw || typeof raw !== 'object') return
  const { seed, waves, kills, precision, splits } = raw as Partial<WatchScore>
  if (!count(seed) || seed > 0xffffffff || !count(waves) || !waves || !count(kills) || !count(precision)) return
  const clean: WatchSplit[] = []
  if (Array.isArray(splits)) for (const split of splits.slice(-WATCH_LOG_LIMIT)) {
    if (!split || !count(split.wave) || split.wave < 1 || split.wave > waves || !count(split.loss) || !count(split.precision)) continue
    if (clean.some(other => other.wave === split.wave)) continue
    const order = split.order === 'rapid' || split.order === 'crossfire' ? split.order : undefined
    const ms = count(split.ms) ? { ms: split.ms } : {}
    const combat = count(split.combatMs) && (!count(split.ms) || split.combatMs <= split.ms)
      ? { combatMs: split.combatMs } : {}
    clean.push({ wave: split.wave, loss: split.loss, precision: split.precision, ...ms, ...combat, order })
  }
  return { seed, waves, kills, precision, splits: clean }
}

export function watchSplit(entry: WatchEntry): WatchSplit {
  const combat = entry.combatSeconds === undefined ? {} : { combatMs: Math.round(entry.combatSeconds * 1000) }
  return { wave: entry.wave, loss: Math.ceil(entry.loss), precision: entry.precision,
    ms: Math.round(entry.seconds * 1000), ...combat, order: entry.order }
}

export function watchScore(game: Game): WatchScore {
  return {
    seed: game.seed, waves: game.waves, kills: game.kills, precision: game.precisionBlocks,
    splits: game.watchEntries(false).map(watchSplit),
  }
}

export function recordWatch(best: WatchScore | undefined, score: WatchScore) {
  if (!score.waves) return best
  if (!best || best.seed !== score.seed) return score
  for (const metric of ['waves', 'kills', 'precision'] as const) {
    if (score[metric] !== best[metric]) return score[metric] > best[metric] ? score : best
  }
  return best
}
