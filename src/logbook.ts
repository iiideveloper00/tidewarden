import { CARDS, CORES, EVOLUTIONS, FAMILIES, RARITIES, cardName, type Save } from './data'
import { AFFIXES, CAPTAINS, ROTATION, SPECIES } from './encounters'
import { icon } from './icons'
import { gearIcon } from './folio-art'
import {
  drawContracts,
  MEDALS,
  medalValue,
  WEAPONS,
  type Battery,
  type Period,
  type Weapon,
  type Report,
} from './journal'
import { random } from './calendar'

export const ARCHIVE_SIZE = SPECIES.length + CAPTAINS.length + CARDS.length + EVOLUTIONS.length
export type BookTab = 'missions' | 'medals' | 'career'
export type ArchiveTab = 'tides' | 'bosses' | 'cards' | 'evolutions'
const bookTabs = [
  ['missions', 'calendar', '委託'],
  ['medals', 'star', '成就'],
  ['career', 'activity', '統計'],
] as const
const number = (v: number) => Math.round(v).toLocaleString('zh-TW')
const time = (n: number) => Math.floor(n / 60) + ' 分 ' + Math.floor(n % 60) + ' 秒'
const escapeText = (v: string) => v.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const meter = (v: number, goal: number) =>
  '<i class="ink-meter" aria-hidden="true"><i style="width:' + Math.min(100, (100 * v) / goal) + '%"></i></i>'
const btn = (action: string, id: string, label: string, selected: boolean) =>
  `<button data-action="${action}" data-id="${id}" aria-pressed="${selected}">${label}</button>`
const readyCount = (save: Save, p: Period) => {
  const log = save.journal[p]
  return drawContracts(p, log.key).filter((c) => !log.claimed.includes(c.id) && log.progress[c.id] === c.goal)
    .length
}
export function bookEntry(save: Save) {
  const ready = readyCount(save, 'day') + readyCount(save, 'week')
  return `<section class="book-entry"><div><span class="entry-mark">${icon('book', 24)}</span><h2>守夜手帳</h2><small>${ready ? ready + ' 份委託可領獎' : '已獲 ' + save.journal.awards.length + ' 枚勳章'}</small></div><nav aria-label="守夜手帳">${bookTabs.map(([id, ic, title]) => `<button data-action="book" data-id="${id}">${icon(ic, 16)}${title}${id === 'missions' && ready ? '<i></i>' : ''}</button>`).join('')}</nav></section>`
}
function masthead(tab: BookTab, label: string, value: string, unit: string, note: string) {
  return `<div class="book-cover ${tab}"><canvas width="640" height="200" data-engraving="${tab}" aria-hidden="true"></canvas><div><small>${label}</small><strong>${value}<em>${unit}</em></strong><span>${note}</span></div></div>`
}
export function bookMarkup(save: Save, tab: BookTab, period: Period, group: string) {
  const j = save.journal
  let content = ''
  if (tab === 'missions') {
    const log = j[period],
      weekly = period === 'week'
    const list = drawContracts(period, log.key),
      ready = readyCount(save, period)
    content = masthead(
      tab,
      weekly ? '本週港務委託' : '今日港務委託',
      String(log.claimed.length),
      '／3 已領',
      log.key.replaceAll('-', ' · ') + (weekly ? ' 起' : ' 簽發'),
    )
    content += `<nav class="book-switch" aria-label="委託週期">${btn('period', 'day', '每日委託', !weekly)}${btn('period', 'week', '每週委託', weekly)}</nav>
    <div class="book-caption"><span>${weekly ? '每週一' : '每日'}零時換發</span><b>${ready ? ready + ' 份待領' : '返航時登錄進度'}</b></div>
    <div class="contract-list">${list
      .map((c) => {
        const n = log.progress[c.id] ?? 0,
          taken = log.claimed.includes(c.id),
          done = n >= c.goal
        return `<article class="contract ${taken ? 'claimed' : done ? 'ready' : ''}"><div class="contract-body"><small>${c.unit} · ${c.goal}</small><h3>${c.title}</h3>${meter(n, c.goal)}<span>${n} ／ ${c.goal}</span></div><div class="contract-pay"><strong>${icon('gem', 16)} ${c.reward}</strong><button data-action="claim" data-id="${c.id}" data-key="${log.key}" data-period="${period}" ${!done || taken ? 'disabled' : ''}>${taken ? '已領取' : done ? '領星塵' : '進行中'}</button></div></article>`
      })
      .join('')}</div><p class="book-note">依裝置本地日期換發。結算計入返航當日與當週，請於換發前領獎。</p>`
  } else if (tab === 'medals') {
    content = masthead(
      tab,
      '守夜勳章收藏',
      String(j.awards.length),
      '／' + MEDALS.length + ' 枚',
      '航程 · 戰技 · 觀測 · 整備',
    )
    const groups = ['全部', '航程', '戰技', '觀測', '整備', '已獲']
    const collected = group === '已獲'
    const medals = MEDALS.filter((m) =>
      collected ? j.awards.includes(m.id) : group === '全部' || m.group === group,
    )
    const ratio = (m: (typeof medals)[number]) => Math.min(1, medalValue(save, m) / m.goal)
    if (collected) medals.sort((a, b) => j.awards.indexOf(b.id) - j.awards.indexOf(a.id))
    else
      medals.sort(
        (a, b) => Number(j.awards.includes(a.id)) - Number(j.awards.includes(b.id)) || ratio(b) - ratio(a),
      )
    content += `<nav class="book-switch groups" aria-label="成就分類">${groups.map((g) => btn('medal-group', g, g, g === group)).join('')}</nav><div class="book-caption"><span>條件達成時自動授勳</span><b>${collected ? '最近獲得優先' : '依完成進度排列'}</b></div><div class="medal-list">${medals.length ? '' : '<p class="book-note">完成一次返航即可獲得第一枚航程勳章。</p>'}${medals
      .map((m) => {
        const done = j.awards.includes(m.id),
          n = Math.min(medalValue(save, m), m.goal)
        return `<article class="medal-row ${done ? 'earned' : ''}"><i class="seal">${icon(m.icon, 22)}</i><div><small>${m.group} · ${done ? '已獲得' : '未獲得'}</small><h3>${m.title}</h3><p>${m.label}　${number(n)}／${number(m.goal)}</p>${meter(n, m.goal)}</div><span class="medal-prize">${icon('gem', 14)} ${m.dust}${m.skin ? '<b>外型・' + CORES[m.skin].name + '</b>' : ''}</span></article>`
      })
      .join('')}</div>`
  } else {
    content = masthead(tab, '生涯航行紀錄', number(save.runs), '次返航', '最遠抵達第 ' + save.best + ' 波')
    const stats = [
      ['累計擊破', number(save.kills)],
      ['最高連擊', number(j.combo)],
      ['單局最多擊破', number(j.bestKills)],
      ['守夜時間', time(j.totals.time)],
      ['擊破首領', number(j.totals.bosses)],
      ['擊破菁英', number(j.totals.elites)],
      ['清場波數', number(j.totals.waves)],
      ['攔截敵彈', number(j.totals.blocks)],
      ['施放爆發', number(j.totals.bursts)],
      ['回收寶箱', number(j.totals.chests)],
      ['航行星塵', number(j.totals.dust)],
      ['已領委託', number(j.claims)],
    ]
    content += `<div class="career-stats">${stats.map(([k, v]) => `<div><small>${k}</small><strong>${v}</strong></div>`).join('')}</div>${damageChart(j.weapons, '生涯武器傷害')}
    ${j.last ? `<details class="last-report"><summary>最近一次返航 <span>${j.last.day}</span></summary><h3>${escapeText(j.last.place)}</h3>${reportDetail(j.last)}${damageChart(j.last.weapons, '該局武器傷害')}</details>` : '<p class="book-note">完成一次返航後，這裡會留存最近一局的航報。</p>'}
    <p class="book-note">歷代波次、擊破及守夜次數沿用舊紀錄。武器傷害與詳細戰績自 v1.4 起登錄。</p>`
  }
  return `<div class="book-scroll">${content}</div><nav class="book-bottom" aria-label="手帳分頁">${bookTabs.map(([id, ic, t]) => btn('book', id, icon(ic, 19) + t, id === tab)).join('')}</nav>`
}
export function reportDetail(r: Report) {
  return `<div class="report-chips"><span>第 <b>${r.wave}</b> 波</span><span>擊破 <b>${r.kills}</b></span><span>首領 <b>${r.bosses}</b></span>${combatChips(r)}</div>`
}
export function combatChips(r: Report) {
  const crossfire = r.crossfireClears ?? 0
  const rapid = Math.max(0, (r.surgeClears ?? 0) - crossfire)
  const orders = r.surgeClears
    ? `<span>${rapid ? '急潮清場 '+rapid+' 波' : ''}${rapid && crossfire ? ' · ' : ''}${crossfire ? '裂潮清場 '+crossfire+' 波' : ''} <b>＋${r.surgeDust ?? 0} 星塵</b></span>`
    : ''
  return `<span>最高連擊 <b>×${r.combo}</b></span>${r.overdrives ? '<span>超頻 <b>'+r.overdrives+'</b></span>' : ''}<span>爆發 <b>${r.bursts}</b></span><span>攔彈 <b>${r.blocks}</b></span>${r.interceptChains === undefined ? '' : `<span>三連攔 <b>${r.interceptChains}</b></span>`}${r.precisionBlocks ? '<span>精準攔截 <b>'+r.precisionBlocks+'</b></span>' : ''}${r.repairs === undefined ? '' : `<span>回護 <b>${r.repairs}</b></span>`}${r.cleanTide ? `<span>無損蓄潮 <b>＋${r.cleanTide}%</b></span>` : ''}${orders}`
}
export function damageChart(battery: Battery, title: string) {
  const rows = Object.entries(battery)
    .filter(([, v]) => v.damage > 0)
    .sort((a, b) => b[1].damage - a[1].damage)
  const total = rows.reduce((sum, [, hit]) => sum + hit.damage, 0)
  return `<section class="damage-chart"><header><h3>${title}</h3><small>有效傷害 ${number(total)}</small></header>${
    !total
      ? '<p>本次尚無造成傷害的武器。</p>'
      : rows
          .map(([id, hit], i) => {
            const share = (100 * hit.damage) / total
            return `<div class="damage-line" style="--bar:${['#74dfc9', '#e7c385', '#a6b6f2', '#b8d297'][i % 4]}"><div><strong>${WEAPONS[id as Weapon]}</strong><small>${number(hit.damage)} 傷害 · ${hit.kills} 擊破</small><b>${share < 0.1 ? '&lt;0.1' : Number(share.toFixed(1))}%</b></div>${meter(hit.damage, total)}</div>`
          })
          .join('')
  }<p>按實際扣除耐久計算。穿透、回程與附加攻擊分別歸給造成該次傷害的武器。</p></section>`
}
const archiveTabs = [
  ['tides', '暗潮'],
  ['bosses', '首領'],
  ['cards', '升級'],
  ['evolutions', '進化'],
] as const
export function archiveMarkup(save: Save, tab: ArchiveTab) {
  const tile = (art: string) => `<canvas aria-hidden="true" data-tile="${art}" width="72" height="72"></canvas>`
  const specimen = (key: string, image: string, title: string, meta: string, desc: string) => ({
    key,
    image,
    title,
    meta,
    desc,
  })
  const entries =
    tab === 'tides'
      ? SPECIES.map((s) =>
          specimen('tide/' + s.art, tile(s.art), s.name, '無盡第 ' + s.wave + ' 波起 · ' + s.trait, s.tip),
        )
      : tab === 'bosses'
        ? ROTATION.map((id, i) => {
            const b = CAPTAINS[id]
            return specimen(
              'boss/' + id,
              tile('boss' + id),
              b.name,
              '無盡第 ' + (i + 1) * 5 + ' 波 · ' + b.entry,
              b.stages.join(' › ') + '<br>' + b.tip,
            )
          })
        : tab === 'cards'
          ? CARDS.map((c) =>
              specimen(
                'card/' + c.id,
                gearIcon(c),
                c.name,
                RARITIES[c.rarity] + ' · ' + FAMILIES[c.family],
                c.desc,
              ),
            )
          : EVOLUTIONS.map((c) =>
              specimen(
                'evo/' + c.id,
                gearIcon(c),
                c.name,
                '黃金進化 · ' + FAMILIES[c.family],
                c.desc + '<br>' + cardName(c.base) + ' 5 級 ＋ ' + cardName(c.partner) + ' 1 級',
              ),
            )
  const seen = new Set(save.journal.seen)
  const count = entries.filter((e) => seen.has(e.key)).length
  const field = tab === 'tides' || tab === 'bosses'
  return `<nav class="archive-tabs" aria-label="圖鑑分類">${archiveTabs.map(([id, name]) => btn('archive-tab', id, name, tab === id)).join('')}</nav>
    <div class="folio-summary"><div><strong>${field ? '海域觀測' : '裝備登錄'}</strong><b>${count} ／ ${entries.length}</b></div>${meter(count, entries.length)}<p>${field ? '實際遇見後，會留下形貌與應對筆記。' : '實際裝配後，會留下圖示與效果紀錄。'}</p></div>
    <div class="folio">${entries
      .map((e, i) => ({ ...e, index: i + 1 }))
      .sort((a, b) => Number(seen.has(b.key)) - Number(seen.has(a.key)))
      .map((e) => {
        const n = String(e.index).padStart(2, '0')
        if (!seen.has(e.key))
          return `<article class="sealed-entry"><i>${icon('cross', 22)}</i><span>未${field ? '觀測' : '取得'}<small>檔案 ${n}</small></span></article>`
        return `<article class="archive-specimen"><i class="specimen-icon">${e.image}</i><div><small>${n} · ${e.meta}</small><h3>${e.title}</h3><p>${e.desc}</p></div></article>`
      })
      .join('')}${
      tab === 'tides' && count
        ? '<h3 class="folio-heading">菁英詞綴</h3>' +
          Object.values(AFFIXES)
            .map((a) => `<p class="affix-note"><b style="color:${a.color}">◆ ${a.name}</b>${a.tip}</p>`)
            .join('')
        : ''
    }</div>`
}

// Original copperplate-style harbor vignettes. Draw once when the corresponding page opens.
export function drawEngraving(parent: HTMLElement) {
  const canvas = parent.querySelector<HTMLCanvasElement>('canvas[data-engraving]')
  if (!canvas) return
  const c = canvas.getContext('2d')!
  const tab = canvas.dataset.engraving
  const rng = random(19372)
  c.clearRect(0, 0, 640, 200)
  const line = (points: number[], color: string, width = 1.4) => {
    c.beginPath()
    c.moveTo(points[0], points[1])
    for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
  const ink = tab === 'medals' ? '#e8cc8b' : tab === 'career' ? '#aec6e3' : '#a7d4c6'
  c.fillStyle = ink
  for (let i = 0; i < 65; i++) {
    const x = rng() * 640,
      y = rng() * 150
    c.globalAlpha = 0.2 + rng() * 0.5
    c.fillRect(x, y, 1 + rng() * 2, 1.5)
  }
  c.globalAlpha = 0.32
  for (let i = 0; i < 21; i++) {
    const points: number[] = []
    for (let x = 0; x < 650; x += 5)
      points.push(x, 144 + i * 3 + Math.sin(x * 0.026 + i * 0.29) * 4 + Math.sin(x * 0.044 + i * 0.2) * 1.5)
    line(points, ink, 1)
  }
  c.globalAlpha = 0.85
  if (tab === 'medals') {
    const x = 495,
      y = 93
    for (const radius of [44, 47, 58, 66]) {
      c.beginPath()
      c.arc(x, y, radius, 0, Math.PI * 2)
      c.strokeStyle = ink
      c.lineWidth = radius === 47 ? 2.5 : 1
      c.stroke()
    }
    for (let i = 0; i < 32; i++) {
      const a = (i * Math.PI) / 16,
        r = i % 4 ? 55 : 49
      line([x + Math.cos(a) * r, y + Math.sin(a) * r, x + Math.cos(a) * 62, y + Math.sin(a) * 62], ink, 1.5)
    }
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4,
        b = a + Math.PI / 8,
        len = i % 2 ? 24 : 40
      line(
        [x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, x + Math.cos(b) * 12, y + Math.sin(b) * 12, x, y],
        ink,
      )
    }
  } else if (tab === 'missions') {
    line([385, 135, 426, 130, 446, 129, 462, 125, 520, 128, 540, 121, 564, 132, 592, 139], ink, 2)
    line([452, 127, 469, 76, 490, 76, 507, 127], ink, 2.5)
    for (let i = 0; i < 8; i++) line([468 + i * 3, 81, 457 + i * 6, 125], ink, 0.9)
    line([462, 76, 496, 76, 496, 70, 462, 70, 462, 76, 469, 76, 469, 49, 489, 49, 489, 69], ink, 2)
    line([462, 49, 479, 35, 496, 49, 462, 49], ink, 2.2)
    line([479, 39, 479, 29], ink)
    c.globalAlpha = 0.46
    for (let i = 0; i < 8; i++) line([475, 59, 352 - i * 5, 40 + i * 5], ink, 1)
    line([485, 59, 602, 41], ink)
    line([485, 59, 601, 72], ink)
  } else {
    line([400, 126, 540, 126, 557, 113, 547, 138, 517, 145, 437, 143, 417, 136, 400, 126], ink, 2.5)
    for (const [x, top, width] of [
      [458, 49, 31],
      [504, 29, 40],
    ]) {
      line([x, top - 5, x, 126], ink, 2)
      line([x - 4, top, x - width, 113, x - 5, 108, x - 4, top, x + width * 0.68, 107, x + 4, 101], ink, 1.8)
      for (let i = 1; i < 5; i++) line([x - 4, top + 8, x - 5 - (i * (width - 5)) / 5, 109 + i * 0.65], ink, 0.8)
    }
    line([505, 27, 525, 31, 505, 36], ink)
    line([408, 125, 455, 58, 502, 33, 548, 123], ink)
  }
  c.globalAlpha = 1
}
