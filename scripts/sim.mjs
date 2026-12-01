import { parseArgs } from 'node:util'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { availableParallelism } from 'node:os'
import { readFile, writeFile } from 'node:fs/promises'

const help = `以 60 Hz 執行實戰。無盡以清完目標波為勝，戰役以通航為勝。
  npm run sim
  npm run sim -- --runs 384 --seed 1201 --waves 25 --json before.json
  npm run sim -- --runs 384 --seed 1201 --waves 25 --compare before.json

  --runs    局數，預設 128        --seed     首局種子，每局加一
  --waves   無盡目標波，預設 25   --jobs     平行工作數，最多 32
  --sector  戰役星域 1–5         --depth    戰役深潮 0–10
  --keeper  名冊順序 1–4，預設岬青
  --prefer  優先選取的卡片 id，以逗號分隔，例如 core,split
  --json    匯出逐局及彙總資料    --compare  與先前輸出的同種子報告配對`

function options() {
  const { values: v } = parseArgs({ options: { help: { type: 'boolean', short: 'h' }, ...Object.fromEntries(
    ['runs','seed','waves','sector','depth','keeper','jobs','json','compare','prefer'].map(k => [k, { type: 'string' }])) } })
  if (v.help) {
    console.log(help)
    process.exit(0)
  }
  function integer(name, fallback, min, max) {
    const n = Number(v[name] ?? fallback)
    if (!Number.isSafeInteger(n) || n < min || n > max)
      throw new Error('--' + name + ' 必須是 ' + min + ' 至 ' + max + ' 的整數')
    return n
  }
  const sector = v.sector === undefined ? undefined : integer('sector', 1, 1, 5)
  if (v.depth !== undefined && sector === undefined) throw new Error('--depth 需搭配 --sector')
  return { runs: integer('runs', 128, 1, 100000), seed: integer('seed', 1201, 0, 0xffffffff),
    waves: sector === undefined ? integer('waves', 25, 1, 150) : integer('waves', 5, 5, 5),
    sector, depth: integer('depth', 0, 0, 10), jobs: integer('jobs', Math.min(8, availableParallelism()), 1, 32),
    keeper: integer('keeper', 1, 1, 4), prefer: v.prefer?.split(',').map(id => id.trim()) ?? [],
    json: v.json, compare: v.compare }
}

const fraction = (a, b) => b ? a / b : null
const pct = rate => rate === null ? '—' : (rate * 100).toFixed(1) + '%'
const counters = () => ({ runs: 0, wins: 0 })
function count(row, won) { row.runs++; if (won) row.wins++ }
function summarize(config, runs, cards, bosses) {
  const waves = Array.from({ length: config.waves }, (_, i) => ({ wave: i + 1, entered: 0, deaths: 0, entryHull: 0 }))
  const upgrades = Object.fromEntries(cards.map(({ id, name }) => [id, { name, offers: 0, picks: 0, ...counters() }]))
  const fights = new Map(), pairs = new Map()
  // Compare builds at the same landmark. Starting gear does not count as a draft.
  const landmark = Math.min(6, config.waves - 1)
  for (const run of runs) {
    const won = run.outcome === 'win'
    for (let i = 0; i < run.wave; i++) {
      waves[i].entered++
      waves[i].entryHull += run.entryHull[i]
    }
    if (!won) waves[run.wave - 1].deaths++
    for (const { id, offered } of run.picks) {
      upgrades[id].picks++
      for (const offer of offered) upgrades[offer].offers++
    }
    for (const id of new Set(run.picks.map(p => p.id))) count(upgrades[id], won)
    if (run.picks.length >= landmark) {
      const early = [...new Set(run.picks.slice(0, landmark).map(p => p.id))].sort()
      for (let i = 0; i < early.length; i++) for (const other of early.slice(i + 1)) {
        const key = early[i] + '+' + other
        if (!pairs.has(key)) pairs.set(key, counters())
        count(pairs.get(key), won)
      }
    }
    for (const entry of run.encounters) {
      const key = entry.wave + '/' + entry.id
      if (!fights.has(key)) fights.set(key, { wave: entry.wave, name: bosses[entry.id], seen: 0, times: [] })
      const fight = fights.get(key)
      fight.seen++
      if (entry.seconds !== null) fight.times.push(entry.seconds)
    }
  }
  for (const row of Object.values(upgrades)) {
    row.pickRate = fraction(row.picks, row.offers)
    row.winRate = fraction(row.wins, row.runs)
  }
  for (const wave of waves) {
    wave.deathRate = fraction(wave.deaths, wave.entered)
    wave.entryHull = fraction(wave.entryHull, wave.entered)
  }
  const bossTimes = [...fights.values()].sort((a,b) => a.wave - b.wave).map(({ times, ...fight }) => {
    times.sort((a,b) => a-b)
    const quantile = p => times[Math.ceil(p * times.length) - 1] ?? null
    return { ...fight, kills: times.length, median: quantile(.5), p90: quantile(.9) }
  })
  const combos = [...pairs].map(([pair, stat]) => ({ pair, ...stat, winRate: stat.wins / stat.runs }))
    .sort((a,b) => b.winRate - a.winRate || b.runs - a.runs || a.pair.localeCompare(b.pair, 'en'))
  const { jobs, json, compare, ...settings } = config
  return { settings, wins: runs.filter(r => r.outcome === 'win').length, upgrades, waves, bossTimes, landmark, combos, runs }
}

function print(report) {
  const { sector, depth, keeper, prefer } = report.settings
  console.log('%s｜守夜人 %d｜%s', sector ? '戰役星域 ' + sector + ' · 深潮 ' + depth : '無盡守夜',
    keeper, prefer.length ? '偏選 ' + prefer.join('、') : '依耐久、配方與個別偏好選卡')
  console.log('起始種子 %d｜共 %d 局｜清完 %d 波 %d 局（%s）', report.settings.seed, report.runs.length,
    report.settings.waves, report.wins, pct(report.wins / report.runs.length))
  console.table(Object.entries(report.upgrades).map(([id,c]) => ({ 卡片: c.name, id, 提供: c.offers, 選取: c.picks,
    選取率: pct(c.pickRate), 選過局: c.runs, 勝局: c.wins, 勝率: pct(c.winRate) })))
  console.table(report.waves.map(w => ({ 波次: w.wave, 進入: w.entered, 平均入波耐久: pct(w.entryHull), 塔毀: w.deaths, 死亡率: pct(w.deathRate) })))
  if (!report.bossTimes.length) console.log('本批未遭遇首領。')
  else console.table(report.bossTimes.map(b => ({ 波次: b.wave, 首領: b.name, 遭遇: b.seen, 擊殺: b.kills,
    '中位秒': b.median?.toFixed(2) ?? '—', 'P90 秒': b.p90?.toFixed(2) ?? '—' })))
  const leading = report.combos.filter(c => c.runs >= 10).slice(0,8)
  if (!leading.length) return
  console.log('前 %d 次選卡的組合，至少十局，依達標率列出前八組', report.landmark)
  console.table(leading.map(c => ({
    組合: c.pair.split('+').map(id => report.upgrades[id].name).join('＋'), 局數: c.runs, 勝局: c.wins, 勝率: pct(c.winRate) })))
}

function pairedResults(before, after) {
  const sameRoute = ['seed', 'runs', 'waves', 'sector', 'depth'].every(k => before.settings?.[k] === after.settings[k])
  if (!sameRoute || (before.settings.keeper ?? 1) !== after.settings.keeper ||
      before.runs?.length !== after.runs.length) throw new Error('比較需要相同的種子範圍、局數、守夜人與航線')
  let gained = 0, lost = 0
  for (let i = 0; i < after.runs.length; i++) {
    const a = before.runs[i], b = after.runs[i]
    if (a.seed !== b.seed || !['win', 'death'].includes(a.outcome)) throw new Error('逐局種子或勝負資料無法配對')
    if (a.outcome !== b.outcome) {
      if (b.outcome === 'win') gained++
      else lost++
    }
  }
  return { previousPreference: before.settings.prefer, previousWins: before.wins, gained, lost,
    deltaPoints: 100 * (gained - lost) / after.runs.length }
}

if (isMainThread) {
  const config = options()
  const baseline = config.compare ? JSON.parse(await readFile(config.compare, 'utf8')) : undefined
  const { build } = await import('vite')
  const result = await build({ configFile: false, logLevel: 'error', publicDir: false, build: {
    ssr: 'scripts/sim-engine.mjs', write: false, minify: false, target: 'es2022' } })
  const moduleUrl = 'data:text/javascript;base64,' + Buffer.from(result.output[0].code).toString('base64')
  const { cards, bosses } = await import(moduleUrl)
  for (const id of config.prefer) if (!cards.some(c => c.id === id)) throw new Error('未知卡片：' + id)
  const jobs = Math.min(config.jobs, config.runs)
  const groups = await Promise.all(Array.from({ length: jobs }, (_, index) => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { moduleUrl, config, index, jobs } })
    worker.once('message', resolve)
    worker.once('error', reject)
    worker.once('exit', code => { if (code) reject(new Error('模擬工作中斷 ' + code)) })
  })))
  const runs = groups.flat().sort((a,b) => a.index - b.index)
  const report = summarize(config, runs, cards, bosses)
  print(report)
  if (baseline) {
    report.comparison = pairedResults(baseline, report)
    const { gained, lost, deltaPoints } = report.comparison
    console.log('相同種子配對｜敗轉勝 %d 局｜勝轉敗 %d 局｜達標率差 %s 個百分點', gained, lost, deltaPoints.toFixed(2))
  }
  if (config.json) await writeFile(config.json, JSON.stringify(report, null, 2) + '\n')
} else {
  const { moduleUrl, config, index, jobs } = workerData
  const { fly } = await import(moduleUrl)
  const runs = []
  for (let i = index; i < config.runs; i += jobs)
    runs.push({ index: i, ...fly((config.seed + i) >>> 0, config) })
  parentPort.postMessage(runs)
}
