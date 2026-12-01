"""Exercise daily settlement and endless recipe tracking with the release touch UI."""
import argparse
from datetime import datetime, timezone
import math
import time

from playwright.sync_api import expect, sync_playwright
from pilot_voyage import KEY, make_helm


def run(browser, engine, url):
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                              has_touch=True, is_mobile=True, timezone_id='Asia/Taipei')
    page = ctx.new_page()
    page.clock.set_fixed_time(datetime(2026, 12, 1, 4, tzinfo=timezone.utc))
    relative = engine == 'chromium'
    if relative:
        ctx.new_cdp_session(page).send('Emulation.setSafeAreaInsetsOverride', {'insets':{'top':44,'bottom':34}})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(url)
    page.locator('.hero').wait_for()
    page.wait_for_function('!!navigator.serviceWorker.controller')
    ctx.set_offline(True)
    page.reload()

    def action(name):
        return page.locator(f'button[data-action="{name}"]:visible').first

    def tap(name):
        action(name).tap()

    def clear(move):
        started = time.monotonic()
        tick = 0
        while not page.locator('dialog[open]').count():
            assert time.monotonic() - started < 50, page.locator('#hud-wave').inner_text()
            if action('burst').is_enabled():
                action('burst').tap()
            if page.locator('dialog[open]').count():
                break
            arc = tick * .73
            move(103 * math.cos(arc), 103 * math.sin(arc))
            page.wait_for_timeout(210)
            tick += 1
        expect(page.locator('dialog')).to_have_attribute('data-page', 'upgrade')

    page.locator('.deck-links [data-action="settings"]').tap()
    page.locator('label:has(input[value="larger"])').tap()
    if not relative:
        page.locator('label:has(input[value="direct"])').tap()
    page.locator('.sheet-return button').tap()
    tap('daily')
    expect(page.locator('.tide-orders li')).to_have_count(3)
    tap('daily-start')
    page.locator('[data-lesson="exit"]').tap()
    expect(page.locator('.daily-strip')).to_contain_text('清場 0／5')
    move = make_helm(page, relative)
    for wave in range(1, 6):
        clear(move)
        if wave in (2, 4):
            brief = page.locator('.draft-heading .tide-brief')
            expect(brief).to_contain_text('第 '+str(wave+1)+' 波')
            brief.locator('summary').tap()
            expect(brief.locator('div')).to_be_visible()
            if wave == 4:
                expect(brief).to_contain_text('旋幕水母')
        ids = page.locator('.card-slot').evaluate_all('buttons=>buttons.map(b=>b.dataset.id)')
        pick = next((i for i in ['core','split','drone','power','tempo'] if i in ids), ids[0])
        page.locator(f'.card-slot[data-id="{pick}"]').tap()
        page.locator('[data-action="launch-wave"]').tap()
    tap('pause')
    page.locator('.tide-brief summary').tap()
    expect(page.locator('.tide-orders')).to_contain_text('清場 5／5')
    tap('retire')
    expect(page.locator('.tide-orders')).to_contain_text('本局入帳')
    ledger = page.evaluate('k=>JSON.parse(localStorage.getItem(k)).records.dailyOrders',KEY)
    assert list(ledger) == ['2026-12-01'] and ledger['2026-12-01'] & 3 == 3, ledger
    tap('again')
    tap('pause')
    tap('retire')
    expect(page.locator('dialog')).to_have_attribute('data-page', 'result')
    after_retry, second_day = page.evaluate('''k => {
      const save = JSON.parse(localStorage.getItem(k))
      return [save.records.dailyOrders, save.journal.last?.dailyKey]
    }''', KEY)
    assert after_retry == ledger and second_day in ledger, (ledger, after_retry, second_day)
    expect(page.locator('.tide-orders')).to_contain_text('已入帳')
    expect(page.locator('.tide-orders')).not_to_contain_text('本局入帳')
    tap('home')
    tap('start')
    move = make_helm(page, relative)
    clear(move)
    summary = page.locator('.draft-heading .tide-brief summary')
    expect(summary).to_contain_text('第 2 波')
    summary.tap()
    tap('recipes')
    select = page.locator('#recipe-track')
    expect(select.locator('option')).to_have_count(9)
    select.select_option(index=1)
    chosen = select.input_value()
    tap('back')
    tap('choose')
    page.locator('[data-action="launch-wave"]').tap()
    clear(move)
    expect(page.locator('.tracked-part')).to_be_visible()
    tap('recipes')
    expect(select).to_have_value(chosen)
    select.select_option('')
    tap('back')
    expect(page.locator('.tracked-part')).to_have_count(0)
    assert page.locator('dialog').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    tap('choose')
    page.locator('[data-action="launch-wave"]').tap()
    expect(page.locator('#hud-wave')).to_have_text('03')
    assert not errors, errors
    print(engine, '390×844 offline, largest text, order settlement and tracked draft passed', flush=True)
    ctx.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--url', default='http://127.0.0.1:4173/')
    parser.add_argument('--engine', choices=['chromium','webkit'], default='chromium')
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = getattr(pw,args.engine).launch(**({'channel':'chrome'} if args.engine=='chromium' else {}))
        try:
            run(browser,args.engine,args.url)
        finally:
            browser.close()
