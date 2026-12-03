"""Sail the first sector using only the release UI. Shared by the mobile regression walk."""
import argparse
import math
import re
import time
from pathlib import Path
from playwright.sync_api import TimeoutError as PlaywrightTimeout, expect, sync_playwright

KEY = 'tidewarden.harbor.v1'
DIRECTIONS = ['東', '東南', '南', '西南', '西', '西北', '北', '東北']


def make_helm(page, relative=False, session=None):
    if relative and session is None:
        session = page.context.new_cdp_session(page)
    thumb = [87 * math.cos(-math.pi * .22), 87 * math.sin(-math.pi * .22)]

    def move(dx, dy, dock=False, timeout=None):
        rect = page.locator('#arena').bounding_box(timeout=timeout)
        k = min(rect['width'] / 400, rect['height'] / 620)
        if session:
            x, y = rect['x'] + rect['width'] * .5, rect['y'] + rect['height'] * .68
            def swipe(sx, sy):
                for kind, points in [('touchStart', [{'x':x,'y':y}]),
                                     ('touchMove', [{'x':x+sx,'y':y+sy}]), ('touchEnd', [])]:
                    session.send('Input.dispatchTouchEvent', {'type':kind, 'touchPoints':points})
            if dock:
                # Acquire the outer rim by bearing, then ease inward. Sweeps around a burst
                # or an opening draft may have ended before the last touch reached the canvas.
                length = math.hypot(dx, dy)
                ux, uy = dx/length, dy/length
                for _ in range(5):
                    swipe(ux*100*k, uy*100*k)
                thumb[:] = [151*ux,151*uy]
            segments = max(1, math.ceil(math.hypot(dx-thumb[0], dy-thumb[1]) / 95))
            sx, sy = (dx-thumb[0])*k/1.35/segments, (dy-thumb[1])*k/1.35/segments
            for _ in range(segments):
                swipe(sx, sy)
        else:
            page.touchscreen.tap(rect['x']+rect['width']/2+dx*k, rect['y']+rect['height']/2+(6.2+dy)*k)
        thumb[:] = [dx, dy]

    return move


def run_route(page, relative=False, screens=None, retire_after_rescue=False):
    def button(action):
        return page.locator(f'[data-action="{action}"]:visible').first

    def capture(name):
        if screens:
            page.screenshot(path=str(screens / (name + '.png')), animations='disabled')

    move = make_helm(page, relative)
    button('map').tap()
    page.locator('[data-action="sector"][data-id="0"]').tap()
    button('depths').tap()
    lower = page.locator('[data-action="depth-step"][data-id="-1"]')
    while lower.is_enabled():
        lower.tap()
    button('map-back').tap()
    button('campaign-start').tap()
    if page.locator('[data-lesson="exit"]:visible').count():
        page.locator('[data-lesson="exit"]').tap()
    signal = page.locator('#pilot-signal')
    samples = []
    for wave in range(1, 6):
        if wave in [2, 4]:
            expect(page.locator('#field-remaining')).to_contain_text('方', timeout=500)
            expect(page.locator('#field-remaining')).to_be_visible()
        if wave in [1, 3]:
            for stage, radius in [('meet', 118), ('guide', 88)]:
                if stage == 'meet':
                    page.wait_for_function("""() => {
                        const signal = document.querySelector('#pilot-signal')
                        return !signal.hidden && ['meet', 'guide'].includes(signal.dataset.stage)
                    }""", timeout=9000)
                    if signal.get_attribute('data-stage') == 'guide':
                        # The prior wave may have left the core on the first light.
                        continue
                expect(signal).to_have_attribute('data-stage', stage, timeout=9000)
                bearing = re.search(r'([東南西北]+)方', signal.inner_text())[1]
                a = DIRECTIONS.index(bearing) * math.pi / 4
                if wave == 1 and stage == 'meet':
                    capture('battle')
                    # Measure presented frames while steering toward both light stations.
                    page.evaluate("""() => {window.pilotFrames=[]; let prev;
                      requestAnimationFrame(function tick(t){if(prev) pilotFrames.push(t-prev);
                        prev=t; if(pilotFrames.length<180) requestAnimationFrame(tick)})}""")
                move(math.cos(a)*radius, math.sin(a)*radius, dock=True)
            expect(signal).to_have_attribute('data-stage', 'home', timeout=4500)
            if retire_after_rescue:
                button('pause').tap()
                button('retire').tap()
                expect(page.locator('.pilot-report')).to_contain_text('已計入航行星塵 ＋8')
                assert page.evaluate('k=>JSON.parse(localStorage.getItem(k)).campaign.flags[0]', KEY) == 7
                button('report-clip').tap()
                seek = page.locator('.clip-dock input')
                seek.fill(str(float(seek.get_attribute('max')) * .7))
                expect(page.locator('.clip-dock [data-playback]')).to_contain_text('繼續')
                button('back').tap()
                return
        deadline = time.monotonic() + 50
        i = 0
        while not page.locator('dialog[open]').count():
            assert time.monotonic() < deadline, (wave, 'clear timeout')
            burst = page.locator('[data-action="burst"]:enabled:visible')
            if burst.count():
                try:
                    burst.tap(timeout=650)
                except PlaywrightTimeout:
                    # The auto-fire can finish the wave while Playwright is tapping.
                    if not page.locator('dialog[open]').count():
                        raise
            if page.locator('dialog[open]').count():
                break
            a = (.8*i - 1.6)
            try:
                move(math.cos(a)*99, math.sin(a)*99, timeout=1000)
            except PlaywrightTimeout:
                # A clear can remove the arena between the dialog check and the swipe.
                if page.locator('dialog[open]').count():
                    break
                raise
            i += 1
            page.wait_for_timeout(320)
        if wave == 5:
            break
        expect(page.locator('dialog[open]')).to_have_attribute('data-page', 'upgrade')
        if wave in [1, 3]:
            forge = button('forge')
            expect(forge).to_be_enabled()
            box = forge.bounding_box()
            assert box['height'] >= 44 and box['y'] >= page.viewport_size['height'] * .5
            assert box['y'] + box['height'] <= page.viewport_size['height'] + 1
            if wave == 1:
                capture('forge')
                samples = page.evaluate('window.pilotFrames')
            sides = page.locator('.card-slot').evaluate_all('xs=>xs.slice(1).map(x=>x.dataset.id)')
            page.locator('.card-slot').first.tap()
            launch = button('launch-wave')
            expect(launch).to_be_enabled()
            forge.tap()
            expect(forge).to_have_count(0)
            expect(launch).to_be_disabled()
            assert page.locator('.card-slot').evaluate_all('xs=>xs.slice(1).map(x=>x.dataset.id)') == sides
        choice = page.locator('.card-slot').first
        expect(choice).to_contain_text('專武補給')
        if wave == 4:
            expect(choice).to_contain_text('黃金進化')
            capture('evolution')
        choice.tap()
        page.locator('[data-action="launch-wave"]').tap()
    expect(page.locator('#dialog-title')).to_have_text('星域通航')
    expect(page.locator('.pilot-report')).to_contain_text('2／2')
    flags = page.locator('.pilot-report .route-flags')
    flags.locator('summary').tap()
    expect(flags).to_contain_text('3／3')
    expect(flags.locator('li').first).to_be_visible()
    assert page.evaluate('k=>JSON.parse(localStorage.getItem(k)).campaign.flags[0]', KEY) == 7
    capture('flags')
    if samples:
        samples.sort()
        print(f'390×844 引航期間 {len(samples)} 幀，中位數 {samples[len(samples)//2]:.1f} ms，P95 {samples[int(len(samples)*.95)]:.1f} ms', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--url', default='http://127.0.0.1:4173/')
    parser.add_argument('--engine', choices=['chromium','webkit'], default='chromium')
    parser.add_argument('--screens', type=Path)
    args = parser.parse_args()
    if args.screens:
        args.screens.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = getattr(pw, args.engine).launch(**({'channel':'chrome'} if args.engine=='chromium' else {}))
        ctx = browser.new_context(viewport={'width':390,'height':844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        page = ctx.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(args.url)
        page.locator('.hero').wait_for()
        if args.engine == 'webkit':
            page.locator('.deck-links [data-action="settings"]').tap()
            page.locator('label:has(input[data-setting="control"][value="direct"])').tap()
            page.locator('.sheet-return button').tap()
        run_route(page, args.engine=='chromium', args.screens)
        page.reload()
        page.locator('[data-action="map"]').first.tap()
        page.locator('[data-action="sector"][data-id="0"]').tap()
        expect(page.locator('.route-flags summary')).to_contain_text('3／3')
        if args.screens:
            page.locator('.route-flags summary').tap()
            expect(page.locator('.route-flags li').last).to_be_visible()
            page.screenshot(path=str(args.screens / 'chart.png'), animations='disabled')
        page.locator('[data-action="back"]:visible').first.tap()
        run_route(page, args.engine=='chromium', retire_after_rescue=True)
        assert not errors, errors
        print('雙燈引航、拇指精鍛、首領前進化、通關升旗、留芯返航與回放通過', flush=True)
        browser.close()
