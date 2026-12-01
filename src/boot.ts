// 開機入口：寬螢幕（桌機、平板橫放）把遊戲放進置中的手機直式框，
// 框內是同一個遊戲的 iframe，所以版面、@media、觸控座標都和真手機一致。
// 手機、已安裝的 PWA、或網址加 ?phone=0 時直接載入遊戲。

const PHONE_W = 430
const PHONE_H = 932
const params = new URLSearchParams(location.search)
const embedded = window.self !== window.top
const standalone = matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)').matches
  || (navigator as Navigator & { standalone?: boolean }).standalone === true
const handset = matchMedia('(pointer: coarse)').matches && Math.min(screen.width,screen.height) < 600
const wide = !handset && innerWidth >= 600 && innerWidth > innerHeight * 0.75

if (!embedded && !standalone && wide && params.get('phone') !== '0') {
  document.getElementById('ignition')?.remove()
  mountPhoneShell()
} else {
  void ignite()
}

async function ignite() {
  const splash = document.getElementById('ignition')!
  let quiet = matchMedia('(prefers-reduced-motion: reduce)').matches
  try {
    quiet ||= JSON.parse(localStorage.getItem('tidewarden.harbor.v1') || '{}')?.quietLight === true
  } catch { /* Storage may be unavailable during first paint. */ }
  if (!quiet) splash.classList.add('waking')
  try {
    await import('./main')
    if (!quiet && splash.animate) {
      splash.style.pointerEvents = 'none'
      await splash.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' }).finished.catch(() => {})
    }
    splash.remove()
  } catch {
    splash.classList.remove('waking')
    splash.querySelector('span')!.textContent = '未能載入遊戲，請重新連線後再試。'
    const retry = document.createElement('button')
    retry.textContent = '重新載入'
    retry.onclick = () => location.reload()
    splash.append(retry)
  }
}

function mountPhoneShell() {
  const style = document.createElement('style')
  style.textContent = `
    html, body { margin: 0; height: 100%; overflow: hidden; background: #04070d; }
    body {
      display: grid; grid-template: minmax(0,1fr) / minmax(0,1fr); place-items: center;
      background:
        radial-gradient(60% 50% at 50% 40%, rgba(64, 196, 190, 0.16), transparent 70%),
        radial-gradient(40% 40% at 80% 90%, rgba(120, 90, 220, 0.12), transparent 70%),
        #04070d;
      font-family: system-ui, "Noto Sans TC", "Microsoft JhengHei", sans-serif;
    }
    .phone-shell { display: flex; flex-direction: column; align-items: center; gap: 14px; }
    .phone-bezel {
      position: relative; padding: 12px; border-radius: 52px;
      background: linear-gradient(145deg, #1b2533, #0a0f17 60%, #151d29);
      box-shadow: 0 0 0 1px rgba(150, 220, 230, 0.18), 0 30px 80px rgba(0, 0, 0, 0.65), 0 0 120px rgba(64, 196, 190, 0.12);
    }
    .phone-bezel iframe { display: block; border: 0; border-radius: 40px; background: #080e17; }
    .phone-caption { color: rgba(190, 225, 230, 0.55); font-size: 13px; letter-spacing: 0.08em; }
  `
  document.head.append(style)

  const shell = document.createElement('div')
  shell.className = 'phone-shell'
  const bezel = document.createElement('div')
  bezel.className = 'phone-bezel'
  const frame = document.createElement('iframe')
  frame.title = '星潮守夜人'
  frame.allow = 'autoplay; fullscreen; web-share'
  const inner = new URLSearchParams(params)
  inner.set('phone', '0')
  frame.src = location.pathname + '?' + inner.toString() + location.hash
  const caption = document.createElement('div')
  caption.className = 'phone-caption'
  caption.textContent = '星潮守夜人　／　單手直式航行'
  bezel.append(frame)
  shell.append(bezel, caption)
  document.getElementById('app')?.remove()
  document.body.append(shell)

  const fit = () => {
    // 高度塞滿視窗（留邊框和說明文字空間），寬度照手機比例。
    const available = Math.max(1, innerHeight - 88)
    const h = Math.max(640, Math.min(PHONE_H, available))
    const w = Math.max(360, Math.round((h * PHONE_W) / PHONE_H))
    frame.style.width = w + 'px'
    frame.style.height = h + 'px'
    shell.style.transform = 'scale(' + Math.min(1, available / h, innerWidth / (w + 32)) + ')'
  }
  fit()
  addEventListener('resize', fit)
  // 讓鍵盤操作（方向鍵、空白鍵、Esc）直接進遊戲。
  frame.addEventListener('load', () => frame.contentWindow?.focus())
  addEventListener('pointerdown', () => frame.contentWindow?.focus())
}
