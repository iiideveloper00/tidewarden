"""Walk the release UI with touch input in two engines, using isolated browser profiles."""
import argparse
import json
import math
from pathlib import Path
import re
from playwright.sync_api import expect, sync_playwright
from pilot_voyage import run_route


KEY = 'tidewarden.harbor.v1'
PORTRAIT = {'width': 390, 'height': 844}
LANDSCAPE = {'width': 844, 'height': 390}


class Pilot:
    def __init__(self, page):
        self.page = page
        self.dialog = page.locator('dialog[open]')

    def button(self, action, item=None):
        scope = self.dialog if self.dialog.count() else self.page
        selector = f'[data-action="{action}"]'
        if item is not None:
            selector += f'[data-id="{item}"]'
        return scope.locator(selector + ':visible').first

    def tap(self, action, item=None):
        button = self.button(action, item)
        button.tap()

    def view(self, name):
        expect(self.dialog).to_have_attribute('data-page', name)
        assert self.dialog.evaluate('e => e.scrollWidth <= e.clientWidth + 1'), name
        assert '??' not in self.dialog.inner_text(), name
        # Compare rendered text lines with the button, including wrapped Chinese labels.
        overflow = self.dialog.evaluate("""e => {
          const bad = [];
          for (const b of e.querySelectorAll('button,summary')) {
            if (!b.offsetWidth || b.closest('.sky-sheet')) continue;
            const box = b.getBoundingClientRect(), text = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
            while (text.nextNode()) {
              const node = text.currentNode;
              if (!node.textContent.trim() || node.parentElement.closest('svg')) continue;
              const r = new Range(); r.selectNodeContents(node);
              if (Array.from(r.getClientRects()).some(t => t.width && (t.right>box.right+2 ||
                t.left<box.left-2 || t.bottom>box.bottom+2 || t.top<box.top-2))) bad.push(node.textContent);
            }
          }
          return bad;
        }""")
        assert not overflow, (name, overflow)

    def values(self, selector):
        return self.page.locator(selector + ' option').evaluate_all('options => options.map(o => o.value)')

    def picks(self, action):
        return self.dialog.locator(f'[data-action="{action}"]').evaluate_all('buttons => buttons.map(b => b.dataset.id)')

    def profile(self):
        return self.page.evaluate('key => JSON.parse(localStorage.getItem(key))', KEY)

    def wait_save(self, key, value):
        self.page.wait_for_function('([k, prop, v]) => JSON.parse(localStorage.getItem(k))[prop] === v',
                                    arg=[KEY, key, value])

    def foldouts(self):
        for summary in self.dialog.locator('summary').all():
            summary.tap()
            assert summary.evaluate('s => s.parentElement.open')
            summary.tap()


def settings(pilot, ctx, url):
    page, tap = pilot.page, pilot.tap
    tap('mute')
    pilot.wait_save('muted', True)
    page.locator('.deck-links [data-action="settings"]').tap()
    pilot.view('settings')
    expect(page.locator('#dialog-title')).to_have_text('終端設定')
    # A genuine first touch must wake the context even on the WebKit path.
    audio = page.evaluate("!!(window.AudioContext || window.webkitAudioContext)")
    if audio:
        page.wait_for_function("window.testAudio?.state === 'running'")
    for key in ['muted', 'colorAssist', 'quietLight', 'haptics', 'shake', 'effects']:
        label = page.locator(f'label:has(input[data-setting="{key}"])')
        checked = label.locator('input').is_checked()
        label.tap()
        pilot.wait_save(key, not checked)
    for key in ['quality', 'typeSize', 'control', 'dragSpeed', 'hand']:
        for radio in page.locator(f'label:has(input[data-setting="{key}"])').all():
            value = radio.locator('input').input_value()
            radio.tap()
            pilot.wait_save(key, value)
    for key, value in [('musicVolume', 41), ('effectsVolume', 68), ('intensity', 23)]:
        page.locator(f'[data-setting="{key}"]').fill(str(value))
        pilot.wait_save(key, value / 100)
    tap('audition')
    if not audio:
        expect(page.locator('#toast')).to_have_text('此瀏覽器未能啟動音訊')
    for track in pilot.values('#score-select'):
        page.select_option('#score-select', track)
        assert page.locator('#score-detail').inner_text()
    tap('audition')
    tap('audition-effects')
    tap('fullscreen')
    if page.evaluate('!!document.fullscreenElement'):
        tap('fullscreen')
    tap('practice')
    pilot.view('training')
    page.locator('[data-lesson="exit"]').tap()
    pilot.view('settings')
    peer = ctx.new_page()
    peer.goto(url)
    other = Pilot(peer)
    other.tap('settings')
    for key, value in [('hand', 'left'), ('control', 'relative'), ('dragSpeed', 'standard'), ('quality', 'balanced'),
                       ('typeSize', 'large'), ('typeSize', 'larger')]:
        selector = f'input[data-setting="{key}"][value="{value}"]'
        peer.locator('label').filter(has=peer.locator(selector)).tap()
        other.wait_save(key, value)
        expect(page.locator(selector)).to_be_checked()
    assert '拇指' in page.locator('#control-tip').inner_text()
    peer.close()
    page.bring_to_front()
    tap('back')


def drills(pilot, engine):
    page, tap = pilot.page, pilot.tap
    relative = engine == 'chromium'
    tap('settings')
    tap('drills')
    pilot.view('drills')
    profile = pilot.profile()
    assert profile['control'] == ('relative' if relative else 'direct')
    session = page.context.new_cdp_session(page) if relative else None
    heading = page.locator('#drill-title')
    count = page.locator('#drill-progress')
    skill = page.locator('[data-drill="skill"]')
    thumb = []

    def start(name=None):
        if name:
            tap('drill-start', name)
        else:
            page.locator('[data-drill="retry"]').tap()
        thumb[:] = [87 * math.cos(-math.pi * .22), 87 * math.sin(-math.pi * .22)]
        pilot.view('training')

    def exit_drill():
        page.locator('[data-drill="exit"]').tap()
        pilot.view('drills')

    def aim(dx, dy):
        box = page.locator('.lesson-field canvas[tabindex]').bounding_box()
        assert box['height'] >= 320 and box['width'] == 390, box
        scale = min(box['width'] / 400, box['height'] / 620)
        if session:
            if thumb[0] * dx + thumb[1] * dy < -8000:
                # Lift and regrip around the orbit instead of crossing its inner clamp.
                aim(0, -144)
            parts = max(1, math.ceil(math.hypot(dx - thumb[0], dy - thumb[1]) / 100))
            x, y = box['x'] + box['width'] * .5, box['y'] + box['height'] * .69
            sx, sy = (dx - thumb[0]) * scale / (1.35 * parts), (dy - thumb[1]) * scale / (1.35 * parts)
            for _ in range(parts):
                for event, points in [('touchStart', [{'x': x, 'y': y}]),
                                      ('touchMove', [{'x': x + sx, 'y': y + sy}]), ('touchEnd', [])]:
                    session.send('Input.dispatchTouchEvent', {'type': event, 'touchPoints': points})
        else:
            page.touchscreen.tap(box['x'] + box['width'] / 2 + dx * scale,
                                 box['y'] + box['height'] / 2 + (6.2 + dy) * scale)
        thumb[:] = [dx, dy]

    def intercept(shots=3):
        for number, (dx, dy) in enumerate([(-144, 0), (144, 0), (0, -144)][:shots], 1):
            aim(dx, dy)
            try:
                expect(count).to_have_text(f'精準攔截 {number}／3', timeout=4500)
            except AssertionError as error:
                raise AssertionError(page.locator('#drill-tip').inner_text()) from error

    start('intercept')
    expect(heading).to_have_text('這次差一點', timeout=6000)
    start()
    intercept()
    expect(heading).to_have_text('演練達標')
    expect(page.locator('#drill-tip')).to_contain_text('完成 2 次換線，額外蓄 8% 潮汐')
    expect(page.locator('#drill-tip')).to_contain_text('反潮掃彈 2 發')
    exit_drill()

    start('breach')
    intercept(2)
    expect(skill).to_have_text('星潮爆發')
    skill.tap()
    expect(heading).to_have_text('這次差一點')
    expect(page.locator('#drill-tip')).to_contain_text('先扣住爆發')
    start()
    intercept()
    expect(skill).to_have_text('破潮 · 可擊破')
    skill.tap()
    expect(heading).to_have_text('演練達標')
    exit_drill()

    start('relay')
    aim(0, -144)
    skill.tap()
    expect(skill).to_be_disabled()
    aim(144, 0)
    expect(count).to_have_text('留燈攔彈 1／3')
    skill.tap()
    aim(0, -144)
    expect(heading).to_have_text('演練達標')
    expect(page.locator('#drill-tide')).to_have_text('潮汐 12%')
    exit_drill()
    assert pilot.profile() == profile
    tap('back')
    pilot.view('settings')
    tap('back')
    print(engine, '三關守夜演練、失手重試與存檔隔離通過', flush=True)


def claim_together(pilot, ctx, url):
    # Queue two real claims behind a held Web Lock, then release both contenders.
    page = pilot.page
    peer_page = ctx.new_page()
    peer_page.goto(url)
    peer = Pilot(peer_page)
    peer.tap('book', 'missions')
    pilot.tap('period', 'day')
    before = pilot.profile()
    claim = pilot.button('claim')
    task = claim.get_attribute('data-id')
    reward = int(claim.locator('..').locator('strong').inner_text().strip())
    page.evaluate("""async key => {
      await new Promise(ready => {
        navigator.locks.request(key, () => new Promise(release => { window.releaseClaim=release; ready() }));
      });
    }""", KEY)
    pilot.tap('claim', task)
    peer.tap('claim', task)
    page.evaluate('window.releaseClaim()')
    expect(pilot.button('claim', task)).to_have_text('已領取')
    expect(peer.button('claim', task)).to_have_text('已領取')
    after = pilot.profile()
    assert after['journal']['claims'] == before['journal']['claims'] + 1
    # First claimed contract also grants the 港務新手 medal.
    assert 'tasks-1' in after['journal']['awards'] and 'tasks-1' not in before['journal']['awards']
    assert after['dust'] == before['dust'] + reward + 8
    peer_page.close()
    page.bring_to_front()


def harbor(pilot, ctx, url):
    page, tap = pilot.page, pilot.tap
    tap('guide')
    tap('map')
    for sector in range(5):
        tap('sector', sector)
        expect(pilot.button('sector', sector)).to_have_attribute('aria-pressed', 'true')
    page.set_viewport_size(LANDSCAPE)
    page.wait_for_function("document.querySelector('.chart-scroll').clientHeight >= 64")
    tap('sector', 0)
    tap('depths')
    for _ in range(10):
        tap('depth-step', 1)
    assert pilot.button('depth-step', 1).is_disabled()
    tap('depth-step', -1)
    tap('map-back')
    tap('keepers')
    for keeper in range(4):
        tap('preview-keeper', keeper)
    tap('equip-keeper')
    pilot.view('map')
    page.set_viewport_size(PORTRAIT)
    tap('back')
    tap('keepers')
    tap('preview-keeper', 0)
    tap('equip-keeper')
    expect(pilot.dialog).not_to_be_visible()
    tap('cores')
    for skin in range(6):
        tap('pick-core', skin)
        if pilot.button('equip').is_enabled():
            tap('equip')
            pilot.wait_save('skin', skin)
    page.locator('.sheet-return button').tap()
    tap('talents')
    selector = '.chart-controls select'
    for node in pilot.values(selector):
        page.select_option(selector, node)
        page.locator(f'[data-star="{node}"]').tap()
        expect(page.locator(f'[data-star="{node}"]')).to_have_attribute('aria-pressed', 'true')
        tap('buy-talent', node)
        page.wait_for_function('([k,id])=>JSON.parse(localStorage.getItem(k)).talents[id] >= 1', arg=[KEY,node])
    for zoom in ['out', 'in', 'reset']:
        page.locator(f'[data-zoom="{zoom}"]').tap()
    tap('back')
    tap('archive')
    for group in pilot.picks('archive-tab'):
        tap('archive-tab', group)
        pilot.view('archive')
    tap('back')
    for tab in ['missions', 'medals', 'career']:
        tap('book', tab)
        if tab == 'missions':
            claim_together(pilot, ctx, url)
            for period in ['week', 'day']:
                tap('period', period)
                for task in pilot.picks('claim'):
                    b = pilot.button('claim', task)
                    if b.is_enabled():
                        b.tap()
                    expect(b).to_have_text('已領取')
        if tab == 'medals':
            for group in pilot.picks('medal-group'):
                tap('medal-group', group)
        for dest in ['missions', 'medals', 'career']:
            tap('book', dest)
        tap('back')


def sail(pilot, engine):
    page, tap = pilot.page, pilot.tap
    tap('map')
    tap('sector', 0)
    tap('campaign-start')
    expect(page.locator('#arena')).to_be_visible()
    page.set_viewport_size(LANDSCAPE)
    pilot.view('pause')
    frozen = page.locator('#hud-time').text_content()
    page.wait_for_timeout(1200)
    assert frozen == page.locator('#hud-time').text_content()
    page.set_viewport_size(PORTRAIT)
    tap('guide')
    tap('drills')
    tap('drill-start', 'intercept')
    expect(page.locator('#drill-progress')).to_be_visible()
    page.locator('[data-drill="exit"]').tap()
    pilot.view('drills')
    tap('back')
    pilot.view('guide')
    tap('back')
    assert frozen == page.locator('#hud-time').text_content()
    tap('archive')
    tap('back')
    pilot.foldouts()
    tap('resume')
    # Actual history navigation dispatches pagehide/hidden and restores the frozen document.
    if engine == 'chromium':
        page.evaluate("""window.addEventListener('pageshow', e => { window.fromHistory = e.persisted })""")
        page.goto('about:blank')
        page.go_back(wait_until='commit')
        page.wait_for_function('window.fromHistory === true')
        pilot.view('pause')
    else:
        tap('pause')
    tap('retire')
    pilot.view('result')
    pilot.foldouts()
    tap('share-card')
    pilot.view('share')
    with page.expect_download() as completed:
        tap('download')
    assert completed.value.suggested_filename.endswith('.png')
    tap('native-share')
    assert page.evaluate('window.sharedFile'), '分享按鈕沒有交付檔案'
    tap('back')
    tap('result-map')
    for sector in range(1,5):
        tap('sector', sector)
        name = page.locator('#route-detail h3').inner_text()
        tap('campaign-start')
        expect(page.locator('.sailing-strip')).to_contain_text(name)
        tap('pause')
        tap('retire')
        tap('result-map')
    tap('back')
    tap('book', 'career')
    pilot.foldouts()
    tap('back')
    tap('daily')
    tap('daily-start')
    expect(page.locator('#relay')).to_have_count(0)
    page.locator('[data-action="recipes"]').wait_for(timeout=55000)
    tap('recipes')
    tap('back')
    tap('choose')
    page.locator('[data-action="launch-wave"]').tap()
    expect(page.locator('#hud-wave')).to_have_text('02')
    tap('pause')
    tap('retire')
    tap('again')
    tap('pause')
    tap('retire')
    tap('home')
    tap('start')
    pilot.button('signal').wait_for(timeout=55000)
    tap('signal')
    expect(pilot.button('signal')).to_have_attribute('aria-pressed', 'true')
    tap('reserve-card')
    expect(pilot.button('reserve-card')).to_have_attribute('aria-pressed', 'true')
    tap('reserve-card')
    expect(pilot.button('reserve-card')).to_have_attribute('aria-pressed', 'false')
    page.locator('.supply-shop summary').tap()
    tap('resupply', 'hull')
    expect(page.locator('.supply-note')).to_contain_text('已換入守備')
    tap('undo-supply')
    expect(page.locator('.supply-shop summary')).to_contain_text('1 張券')
    tap('resupply', 'hull')
    expect(page.locator('.supply-note')).to_contain_text('已換入守備')
    tap('draft-retire')
    pilot.view('draft-return')
    tap('back')
    pilot.view('upgrade')
    expect(pilot.button('signal')).to_have_attribute('aria-pressed', 'true')
    expect(page.locator('.supply-note')).to_contain_text('已換入守備')
    tap('choose')
    page.locator('[data-action="launch-wave"]').tap()
    expect(page.locator('.watch-strip')).to_have_attribute('data-kind', 'net')
    relay = pilot.button('relay')
    expect(relay).to_be_enabled()
    expect(relay).to_be_in_viewport(ratio=1)
    assert relay.bounding_box()['height'] >= 44
    assert relay.bounding_box()['x'] < 32  # Left-hand setting from the cross-page sync.
    before_relay = int(page.locator('#hud-tide').inner_text().rstrip('%'))
    tap('relay')
    expect(relay).to_be_disabled()
    expect(page.locator('#relay-tip')).to_have_text('3 發 · 5 秒')
    expect(page.locator('#hud-tide')).to_have_text(f'{before_relay - 30}%')
    tap('pause')
    expect(page.locator('.pause-order').filter(has_text='留燈')).to_be_visible()
    tap('retire')
    page.locator('.watch-log summary').tap()
    expect(page.locator('.watch-log li').first).to_contain_text('留燈攔')
    tap('home')
    for mode in ['rush', 'weekly', 'zen']:
        tap('special')
        tap('special', mode)
        pilot.foldouts()
        tap('boards')
        for key in pilot.values('#board-select'):
            page.select_option('#board-select', key)
            expect(page.locator('#board-select')).to_have_value(key)
        tap('back')
        tap('special-start', mode)
        if mode == 'zen':
            tap('burst')
            assert pilot.button('burst').is_disabled()
        tap('pause')
        if mode == 'zen':
            tap('settings')
            tap('practice')
            page.locator('[data-lesson="exit"]').tap()
            expect(page.locator('#score-select')).to_have_value('stillwater')
            tap('back')
        tap('retire')
        tap('report-clip')
        pilot.view('replay')
        page.locator('[data-rate]').tap()
        page.locator('[data-playback]').tap()
        tap('back')
        tap('boards')
        tap('back')
        tap('home')


def boot(browser, url):
    mobile = browser.new_context(viewport=PORTRAIT, has_touch=True, is_mobile=True, service_workers='block')
    page = mobile.new_page()
    page.route('**/assets/main-*.js', lambda route: route.abort())
    page.goto(url)
    retry = page.get_by_role('button', name='重新載入')
    expect(retry).to_be_visible()
    page.unroute('**/assets/main-*.js')
    retry.tap()
    expect(page.locator('.hero')).to_be_visible()
    version = json.loads((Path(__file__).resolve().parents[1] / 'package.json').read_text(encoding='utf8'))['version']
    expect(page.locator('.deck-wrap footer')).to_contain_text('v' + version)
    assert not page.frames[1:]
    mobile.close()
    desktop = browser.new_context(viewport={'width': 1280, 'height': 900})
    page = desktop.new_page()
    page.goto(url)
    frame = page.frame_locator('.phone-bezel iframe')
    frame.locator('[data-action="guide"]').click()
    expect(frame.locator('#dialog-title')).to_have_text('操作指南')
    assert 'phone=0' in page.locator('iframe').get_attribute('src')
    desktop.close()
    installed = browser.new_context(viewport={'width': 1024, 'height': 768})
    installed.add_init_script("""{
      const media=window.matchMedia.bind(window);
      window.matchMedia=q=>q.includes('display-mode: fullscreen') ? {matches:true} : media(q);
    }""")
    page = installed.new_page()
    page.goto(url)
    expect(page.locator('.hero')).to_be_visible()
    assert not page.frames[1:]
    installed.close()


def check(browser, engine, url):
    boot(browser, url)
    ctx = browser.new_context(viewport=PORTRAIT, device_scale_factor=2, is_mobile=True,
                              has_touch=True, locale='zh-TW', accept_downloads=True)
    ctx.add_init_script("""{
      document.addEventListener('click', event => {
        const id = event.target.closest?.('button[data-action]')?.dataset.action;
        if (!id) return;
        const list = new Set(JSON.parse(sessionStorage.getItem('qa.actions') || '[]'));
        list.add(id); sessionStorage.setItem('qa.actions', JSON.stringify([...list]));
      }, true);
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (Audio) window.AudioContext = class extends Audio {
        constructor(...args) { super(...args); window.testAudio = this }
      };
      // Inspect file handoff without invoking the host operating system's share sheet.
      Object.defineProperty(navigator,'canShare',{value:({files})=>files[0] instanceof File});
      Object.defineProperty(navigator,'share',{value:async ({files})=>{
        window.sharedFile = files[0].type === 'image/png' && files[0].size > 0;
        throw new DOMException('取消','AbortError');
      }});
    }""")
    page = ctx.new_page()
    if engine == 'chromium':
        ctx.new_cdp_session(page).send('Emulation.setSafeAreaInsetsOverride',
                                       {'insets': {'top': 44, 'bottom': 34}})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(8000)
    pilot = Pilot(page)
    page.goto(url)
    page.locator('#deck .hero').wait_for()
    if engine == 'chromium':
        session = ctx.new_cdp_session(page)
        session.send('Input.synthesizeScrollGesture', {'x': 185, 'y': 340, 'yDistance': 240,
                     'speed': 800, 'gestureSourceType': 'touch'})
        assert page.evaluate("scrollY === 0 && document.querySelector('#deck').scrollTop === 0")
    pilot.tap('map')
    pilot.tap('sector', 4)
    assert pilot.button('campaign-start').is_disabled()
    pilot.tap('keepers')
    pilot.tap('preview-keeper', 1)
    assert pilot.button('equip-keeper').is_disabled()
    pilot.tap('back')
    pilot.tap('back')
    # A legacy returning player, plus claimable tasks to exercise all purchase/claim buttons.
    page.evaluate("""k => {
      const {journal} = JSON.parse(localStorage.getItem(k));
      for (const p of ['day','week']) journal[p].progress =
        Object.fromEntries(['kills','waves','picks','blocks','bursts','bosses','elites','combo'].map(id=>[id,999]));
      journal.combo = 12;
      journal.seen = ['evo/hive','evo/ember','evo/razor'];
      localStorage.setItem(k, JSON.stringify({runs:7, dust:7000, kills:85, volume:0,
        skins:[0,1], skin:1, campaign:{clears:[10,2,1,0,0]}, journal}));
    }""", KEY)
    page.reload()
    page.wait_for_function("document.querySelector('footer') && !document.querySelector('#ignition')")
    migrated = pilot.profile()
    assert migrated['musicVolume'] == migrated['effectsVolume'] == 0
    assert migrated['training'] == 'skipped' and migrated['control'] == 'direct' and migrated['skin'] == 1
    settings(pilot, ctx, url)
    print(engine, '設定、音訊能力檢查與跨頁同步通過', flush=True)
    if engine == 'webkit':
        pilot.tap('settings')
        page.locator('label:has(input[data-setting="control"][value="direct"])').tap()
        pilot.tap('back')
    drills(pilot, engine)
    harbor(pilot, ctx, url)
    print(engine, '星圖、派任、工坊、18 星點、六張委託及圖鑑通過', flush=True)
    sail(pilot, engine)
    page.evaluate('navigator.serviceWorker.ready')
    page.wait_for_function('!!navigator.serviceWorker.controller')
    ctx.set_offline(True)
    page.reload(wait_until='domcontentloaded')
    pilot.tap('special')
    pilot.tap('boards')
    pilot.tap('latest-clip')
    pilot.view('replay')
    pilot.tap('back')
    pilot.tap('back')
    pilot.tap('back')
    if engine == 'webkit':
        pilot.tap('settings')
        page.locator('label:has(input[data-setting="control"][value="direct"])').tap()
        pilot.tap('back')
    run_route(page, relative=engine == 'chromium')
    pilot.tap('report-moment')
    pilot.view('replay')
    expect(page.locator('[data-review]')).to_be_visible()
    pilot.tap('back')
    pilot.tap('report-drill')
    pilot.view('training')
    page.locator('[data-drill=exit]').tap()
    pilot.view('result')
    pilot.tap('next-passage')
    expect(page.locator('.sailing-strip')).to_contain_text('垂井雙星')
    pilot.tap('pause')
    pilot.tap('retire')
    pilot.tap('home')
    pilot.tap('start')
    pilot.tap('pause')
    pilot.tap('retire')
    pilot.view('result')
    assert pilot.profile()['journal']['claims'] == 6
    source = (Path(__file__).resolve().parents[1] / 'src/main.ts').read_text(encoding='utf8')
    actions = set(re.findall(r"case '([a-z-]+)':", source))
    # The timed scenarios are covered by test-interception-ui.py and test-surge-ui.py.
    actions.difference_update({'repair-tide', 'watch-ward', 'surge', 'opening-order', 'draft-orders', 'draft-cards',
                               'rematch', 'saved-tide', 'oath', 'match-tide'})
    clicked = set(page.evaluate("JSON.parse(sessionStorage.getItem('qa.actions'))"))
    assert actions <= clicked, ('未操作的按鈕', sorted(actions - clicked))
    assert not errors, errors
    print(engine, len(actions), '種按鈕動作、六模式、旋轉暫停、戰報、分享交付、離線重開與返航通過', flush=True)
    ctx.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--url', default='http://127.0.0.1:4173/')
    parser.add_argument('--engine', choices=['chromium', 'webkit', 'both'], default='both')
    parser.add_argument('--channel', default='chrome')
    parser.add_argument('--drills-only', action='store_true')
    args = parser.parse_args()
    with sync_playwright() as playwright:
        for name in (['chromium', 'webkit'] if args.engine == 'both' else [args.engine]):
            browser = getattr(playwright, name).launch(**({'channel': args.channel, 'ignore_default_args':
                ['--disable-back-forward-cache']} if name == 'chromium' else {}))
            try:
                if args.drills_only:
                    context = browser.new_context(viewport=PORTRAIT, is_mobile=True, has_touch=True, device_scale_factor=2)
                    page = context.new_page()
                    errors = []
                    page.on('pageerror', lambda error: errors.append(str(error)))
                    page.goto(args.url)
                    page.locator('#deck .hero').wait_for()
                    pilot = Pilot(page)
                    pilot.tap('settings')
                    for setting, value in [('control', 'relative' if name == 'chromium' else 'direct'),
                                           ('typeSize', 'larger'), ('hand', 'left')]:
                        page.locator(f'label:has(input[data-setting="{setting}"][value="{value}"])').tap()
                    pilot.tap('back')
                    drills(pilot, name)
                    assert not errors, errors
                    context.close()
                else:
                    check(browser, name, args.url)
            finally:
                browser.close()
