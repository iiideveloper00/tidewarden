import { icon } from './icons'
import { SCORES, type TrackId } from './score'
import type { Save } from './data'
import type { Soundscape } from './audio'

export const controlTips = {
  relative: '拇指可留在畫面下方。滑動帶領光核，放開再按也能接續原位。',
  offset: '光核瞄向指尖上方約一個指節，往內或往外拖曳可調整軌道。',
  direct: '光核瞄向你按住的位置，往內或往外拖曳可調整軌道。',
}

export function settingsMarkup(save: Save, track: TrackId) {
  const toggle = (id: string, label: string, on: boolean) =>
    `<label class="setting"><span>${label}</span><input type="checkbox" data-setting="${id}" ${on ? 'checked' : ''}><i class="switch" aria-hidden="true"></i></label>`
  const slider = (id: 'intensity' | 'musicVolume' | 'effectsVolume', label: string) => {
    const percent = Math.round(save[id] * 100)
    return `<label class="setting slider"><span>${label}</span><input aria-label="${label}" type="range" data-setting="${id}" min="0" max="100" value="${percent}"><output>${percent}%</output></label>`
  }
  const segment = (key: 'control' | 'hand' | 'typeSize' | 'quality' | 'dragSpeed', title: string, options: string[][]) =>
    `<fieldset class="mode-picker"><legend>${title}</legend><div>${options.map(([id, label]) =>
      `<label><input type="radio" name="${key}" data-setting="${key}" value="${id}" ${save[key] === id ? 'checked' : ''}><span>${label}</span></label>`
    ).join('')}</div></fieldset>`
  return `<div class="settings-list">
      <h3 class="setting-group">聲音與配樂</h3>
      ${slider('musicVolume','配樂音量')}${slider('effectsVolume','音效音量')}${toggle('muted','全部靜音',save.muted)}
      <section class="score-player" aria-label="航行曲目試聽">
        <label for="score-select">${icon('wave',17)}航行曲目</label>
        <select id="score-select">${Object.entries(SCORES).map(([id,s]) =>
          `<option value="${id}" ${id === track ? 'selected' : ''}>${s.place} · ${s.title}</option>`).join('')}</select>
        <p id="score-detail"></p><div><button data-action="audition"></button>
        <button data-action="audition-effects">${icon('sound',16)}試聽音效</button></div></section>
      <h3 class="setting-group">閱讀與光效</h3>
      ${segment('quality', '戰場畫質', [['auto','自動'],['balanced','均衡'],['low','省電']])}
      <p class="setting-note">自動會在幀率穩定時點亮柔光。均衡保留視差，省電使用靜態星景。</p>
      ${segment('typeSize', '介面字級', [['standard','標準'],['large','大字'],['larger','特大']])}
      ${toggle('colorAssist','色盲友善模式',save.colorAssist)}
      <p class="setting-note assist-legend"><span><i></i>友彈 · 淡藍線</span><span><i></i>敵彈 · 琥珀空心菱形</span></p>
      ${toggle('quietLight','減少閃爍',save.quietLight)}
      <p class="setting-note">收起命中閃白、柔光與鏡頭晃動，保留射線預警。</p>
      <h3 class="setting-group">操控與訓練</h3>
      <button class="practice-entry" data-action="practice">${icon('hand',22)}重看新手教學${icon('chevron',16)}</button>
      <button class="practice-entry" data-action="drills">${icon('aim',22)}守夜演練${icon('chevron',16)}</button>
      ${segment('control', '光核操作', [['relative', '相對拖曳'], ['offset', '指尖上方'], ['direct', '直接指向']])}
      <p class="setting-note" id="control-tip">${controlTips[save.control]}</p>
      ${segment('dragSpeed', '相對拖曳速度', [['steady', '細調'], ['standard', '標準'], ['swift', '快轉']])}
      <p class="setting-note">細調可縮小光核位移，快轉可用較短的滑動跨線。</p>
      ${segment('hand', '拇指操作側', [['left', '左手'], ['right', '右手']])}
      ${toggle('doubleTap', '雙點戰場施放技能', save.doubleTap)}
      <p class="setting-note">可用底部按鈕施放星潮爆發或呼喚漂燈。</p>
      ${toggle('haptics', '裝置震動', save.haptics)}
      ${typeof navigator.vibrate === 'function' ? '' : '<p class="setting-note">此瀏覽器未提供裝置震動。</p>'}
      <h3 class="setting-group">戰場演出</h3>${slider('intensity', '鏡頭與閃光強度')}
      ${toggle('shake', '畫面震動', save.shake)}${toggle('effects', '高密度粒子', save.effects)}
      <p class="setting-note">開啟後，戰場會依畫格時間調整粒子與拖尾。關閉可固定使用少量粒子。</p>
      </div>
      <button class="secondary wide" data-action="fullscreen">${icon('expand', 17)}<span data-fullscreen-label>${document.fullscreenElement ? '離開全螢幕' : '切換全螢幕'}</span></button>`
}

export function updateAudition(host: HTMLElement, sound: Soundscape) {
  const song = SCORES[host.querySelector<HTMLSelectElement>('#score-select')!.value as TrackId]
  host.querySelector('#score-detail')!.textContent = song.style + '　·　' + song.meter + ' 拍　·　每分鐘 ' + song.bpm + ' 拍'
  const button = host.querySelector<HTMLButtonElement>('[data-action="audition"]')!
  button.innerHTML = icon(sound.auditioning ? 'pause' : 'play', 15) + (sound.auditioning ? '停止試聽' : '試聽副歌')
  button.setAttribute('aria-pressed', String(sound.auditioning))
}

const ranges = ['effectsVolume', 'musicVolume', 'intensity'] as const
const switches = ['muted', 'shake', 'effects', 'haptics', 'quietLight', 'colorAssist', 'doubleTap'] as const

function showPercent(input: HTMLInputElement) {
  input.parentElement!.querySelector('output')!.textContent = input.value + '%'
}

export function syncSettings(host: HTMLElement, save: Save) {
  for (const input of host.querySelectorAll<HTMLInputElement>('input[data-setting]')) {
    const value = save[input.dataset.setting as keyof Save]
    if (input.type === 'range') {
      input.value = String(Math.round(Number(value) * 100))
      showPercent(input)
    } else input.checked = input.type === 'radio' ? input.value === value : value === true
  }
  host.querySelector('#control-tip')!.textContent = controlTips[save.control]
}

export function bindSettings(host: HTMLElement, save: Save, sound: Soundscape,
  edit: (change: () => void) => Promise<unknown>, apply: () => void) {
  // This subtree is replaced on navigation, including when returning from training.
  const form = host.querySelector<HTMLElement>('.settings-list')!
  const song = form.querySelector<HTMLSelectElement>('#score-select')!
  song.onchange = () => {
    if (sound.auditioning) sound.audition(song.value as TrackId)
    else sound.play('select')
    updateAudition(host, sound)
  }
  updateAudition(host, sound)
  for (const key of ranges) {
    const slider = form.querySelector<HTMLInputElement>(`[data-setting="${key}"]`)!
    slider.oninput = () => {
      showPercent(slider)
      if (key === 'musicVolume') sound.setVolumes(Number(slider.value) / 100, save.effectsVolume)
      if (key === 'effectsVolume') sound.setVolumes(save.musicVolume, Number(slider.value) / 100)
    }
    slider.onchange = async () => {
      const value = Number(slider.value) / 100
      await edit(() => { save[key] = value })
      if (key === 'intensity') apply()
    }
  }
  for (const key of switches) {
    const input = form.querySelector<HTMLInputElement>(`[data-setting="${key}"]`)!
    input.onchange = async () => {
      const value = input.checked
      await edit(() => { save[key] = value })
      if (key === 'muted') sound.setMuted(save.muted)
      apply()
      sound.play('select')
    }
  }
  function bindChoices<K extends 'control' | 'hand' | 'quality' | 'typeSize' | 'dragSpeed'>(key: K) {
    for (const input of form.querySelectorAll<HTMLInputElement>(`[data-setting="${key}"]`)) {
      input.onchange = async () => {
        const value = input.value as Save[K]
        await edit(() => { save[key] = value })
        form.querySelector('#control-tip')!.textContent = controlTips[save.control]
        apply()
        sound.play('select')
      }
    }
  }
  bindChoices('control')
  bindChoices('dragSpeed')
  bindChoices('hand')
  bindChoices('quality')
  bindChoices('typeSize')
}
