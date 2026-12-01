"""Play seven endless waves through the release UI using a single touch pointer."""
import argparse
import math
import re
import time
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from pilot_voyage import DIRECTIONS, KEY, make_helm


def run(browser, url, engine, screens):
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                              has_touch=True, is_mobile=True)
    page = ctx.new_page()
    if engine == 'chromium':
        ctx.new_cdp_session(page).send('Emulation.setSafeAreaInsetsOverride',
                                        {'insets': {'top':44,'bottom':34}})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url)
    page.locator('.hero').wait_for()
    page.evaluate('navigator.serviceWorker.ready')
    page.wait_for_function('!!navigator.serviceWorker.controller')
    ctx.set_offline(True)
    page.reload()

    def button(action):
        return page.locator(f'button[data-action="{action}"]:visible').first

    def capture(name):
        if screens:
            page.screenshot(path=str(screens / (name + '.png')), animations='disabled')

    if engine == 'webkit':
        page.locator('.deck-links [data-action="settings"]').tap()
        page.locator('label:has(input[value="direct"])').tap()
        page.locator('label:has(input[value="larger"])').tap()
        page.locator('.sheet-return button').tap()
    button('start').tap()
    page.locator('[data-lesson="exit"]').tap()
    move = make_helm(page, engine == 'chromium')
    strip = page.locator('.watch-strip')
    choices = page.locator('.card-slot')
    signal_waves = {2:'net', 4:'spool', 7:'ray'}
    for wave in range(1, 8):
        expect(page.locator('#hud-wave')).to_have_text(f'{wave:02}')
        if wave in signal_waves:
            kind = signal_waves[wave]
            expect(strip).to_have_attribute('data-kind', kind)
            button('pause').tap()
            frozen = strip.inner_text()
            page.wait_for_timeout(350)
            assert strip.inner_text() == frozen
            button('resume').tap()
            expect(page.locator('#rejoin-signal')).to_be_hidden()
            capture(kind)
            last = ''
            start = time.monotonic()
            while strip.get_attribute('data-stage') == 'working' and time.monotonic() - start < 15:
                label = strip.locator('span').inner_text()
                match = re.match(r'([東南西北]+)方', label)
                if not match:
                    continue
                a = DIRECTIONS.index(match[1]) * math.pi / 4
                if label != last:
                    def steer(r, dock=False):
                        move(math.cos(a)*r, math.sin(a)*r, dock)
                    if kind == 'net':
                        steer(66, True)
                        page.wait_for_timeout(230)
                        steer(146)
                    elif kind == 'spool':
                        steer(112, not last)
                    else:
                        steer(108, not last)
                    last = label
                page.wait_for_timeout(75)
            expect(strip).to_have_attribute('data-stage', 'landed')
            print(engine, wave, strip.inner_text().replace('\n', ' '), flush=True)
            if wave == 7:
                break
        deadline = time.monotonic() + 55
        step = 0
        while not page.locator('dialog[open]').count():
            assert time.monotonic() < deadline, wave
            if button('burst').is_enabled():
                button('burst').tap()
            if page.locator('dialog[open]').count():
                break
            a = step * .65
            move(99*math.cos(a), 99*math.sin(a))
            step += 1
            page.wait_for_timeout(210)
        expect(page.locator('dialog[open]')).to_have_attribute('data-page','upgrade')
        assert page.locator('dialog').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        if wave + 1 in signal_waves:
            order = button('signal')
            orders = button('draft-orders')
            expect(orders).to_contain_text('有打撈委託')
            orders.tap()
            expect(order).to_be_focused()
            expect(order).to_have_attribute('aria-pressed','false')
            box = order.bounding_box()
            assert box['height'] >= 44 and box['y'] >= 422 and box['y'] + box['height'] <= 844
            order.tap()
            expect(order).to_have_attribute('aria-pressed','true')
            note = page.locator('#draft-signal-note')
            expect(note).to_have_text('已接單 · 選卡出發')
            order.tap()
            expect(note).to_have_text('打撈可自由接單')
            order.tap()
            expect(note).to_have_text('已接單 · 選卡出發')
            button('draft-cards').tap()
            expect(orders).to_contain_text('已接單')
        if wave == 1:
            capture('order')
            ids = choices.evaluate_all('xs=>xs.map(x=>x.dataset.id)')
            page.locator('.supply-shop summary').tap()
            family = page.locator('[data-action="resupply"][data-id="field"]')
            family.scroll_into_view_if_needed()
            expect(family).to_be_in_viewport(ratio=1)
            box = family.bounding_box()
            assert box['height'] >= 44 and box['y'] + box['height'] <= (810 if engine == 'chromium' else 844)
            family.tap()
            assert set(choices.evaluate_all('xs=>xs.map(x=>x.dataset.id)')).isdisjoint(ids)
            expect(button('signal')).to_have_attribute('aria-pressed','true')
            expect(page.locator('#draft-signal-note')).to_have_text('已接單 · 選卡出發')
            expect(page.locator('.supply-note')).to_contain_text('餘 0 券')
        if wave == 7:
            break
        ids = choices.evaluate_all('xs=>xs.map(x=>x.dataset.id)')
        pick = next((c for c in ['core','split','drone','power','tempo','mass','shield'] if c in ids),ids[0])
        page.locator(f'.card-slot[data-id="{pick}"]').tap()
        page.locator('[data-action="launch-wave"]').tap()
    button('draft-retire').tap()
    button('retire').tap()
    expect(page.locator('.haul-summary')).to_contain_text('3／3 件 · 已計入 24 星塵')
    expect(page.locator('.find-collection .found')).to_have_count(3)
    log = page.locator('.watch-log')
    log.locator('summary').tap()
    expect(log.locator('li')).to_have_count(7)
    expect(log.locator('li p', has_text='入艙')).to_have_count(3)
    log.locator('summary').tap()
    page.locator('.find-collection').scroll_into_view_if_needed()
    capture('collection')
    button('report-clip').tap()
    page.locator('.clip-dock input').fill('1')
    button('back').tap()
    page.reload()
    button('special').tap()
    button('boards').tap()
    page.select_option('#board-select','standard')
    expect(page.locator('.find-collection .found')).to_have_count(3)
    capture('log')
    records = page.evaluate('k=>JSON.parse(localStorage.getItem(k)).records', KEY)
    assert records['finds'] == {'net':1,'spool':1,'ray':1} and records['bestWatch'] <= 6
    last = page.evaluate('k=>JSON.parse(localStorage.getItem(k)).journal.last', KEY)
    assert last['waves'] == 7 and last['picks'] == 6
    assert not errors, errors
    ctx.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--url',default='http://127.0.0.1:4173/')
    parser.add_argument('--engine',choices=['chromium','webkit'],default='chromium')
    parser.add_argument('--screens',type=Path)
    args = parser.parse_args()
    if args.screens:
        args.screens.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = getattr(pw,args.engine).launch(**({'channel':'chrome'} if args.engine=='chromium' else {}))
        try:
            run(browser,args.url,args.engine,args.screens)
        finally:
            browser.close()
