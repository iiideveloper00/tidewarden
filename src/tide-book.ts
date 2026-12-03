import type { Save } from './data'
import { icon } from './icons'
import { TIDE_BOOK_LIMIT, tideCode, type WatchScore } from './watch-record'

export function tideBookMarkup(save: Save) {
  const entries = [...save.tideBook].sort((a, b) =>
    Number(b.seed === save.pinnedTide) - Number(a.seed === save.pinnedTide))
  return `<form class="tide-code-form">
    <label for="tide-code-entry">輸入朋友的潮碼</label>
    <div><input id="tide-code-entry" name="code" placeholder="TW-1234-ABCD" required
      maxlength="20" autocomplete="off" autocapitalize="characters" enterkeyhint="go" spellcheck="false"
      aria-describedby="tide-code-help tide-code-error">
    <button type="submit" class="primary">迎戰</button></div>
    <small id="tide-code-help">潮碼重現無盡的來潮種子，裝配與接戰由你決定。</small>
    <small class="tide-code-error" id="tide-code-error" role="status"></small>
  </form>
  <section class="tide-book" aria-label="已記錄來潮">
    <h3>已記錄來潮 <small>${entries.length}／${TIDE_BOOK_LIMIT}</small></h3>
    ${entries.length ? `<ul>${entries.map(tide => {
      const pinned = tide.seed === save.pinnedTide
      return `<li>
        <header><strong>${tideCode(tide.seed)}</strong>${pinned ? '<span>已釘選</span>' : ''}</header>
        <p>清場 ${tide.waves} 波 · 擊破 ${tide.kills} · 精準攔截 ${tide.precision}</p>
        <div class="tide-book-actions">
          <button class="primary" data-action="book-retry" data-id="${tide.seed}">重挑</button>
          <button class="secondary" data-action="book-pin" data-id="${tide.seed}" aria-pressed="${pinned}">${pinned ? '取消釘選' : '釘選'}</button>
          <button class="secondary" data-action="book-code" data-id="${tide.seed}">潮碼</button>
        </div>
      </li>`
    }).join('')}</ul>` : '<p>無盡守夜清完至少一波後，來潮就會收進來潮簿。</p>'}
  </section>`
}

export function tideCodeMarkup(seed: number) {
  return `<div class="tide-code-form">
    <label for="tide-code-value">無盡守夜潮碼</label>
    <div><input id="tide-code-value" value="${tideCode(seed)}" readonly>
      <button class="primary" data-action="copy-tide-code">${icon('share', 15)}複製</button></div>
    <small>朋友可在甲板的「來潮簿」輸入潮碼迎戰。</small>
    <small id="tide-copy-status" role="status"></small>
  </div>`
}

export function deckTide(save: Save): WatchScore | undefined {
  return save.tideBook.find(tide => tide.seed === save.pinnedTide) ?? save.bestTide
}
