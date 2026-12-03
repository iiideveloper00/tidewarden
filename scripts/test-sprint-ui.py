"""Play a production short voyage with touch controls at 390×844."""
import argparse
import math
import re
import time
from pathlib import Path

from playwright.sync_api import TimeoutError, expect, sync_playwright

from pilot_voyage import DIRECTIONS, KEY, make_helm


def verify(page, url, kit, relative, screens):
    page.add_init_script("""if (!localStorage.getItem('tidewarden.harbor.v1')) {
      localStorage.setItem('tidewarden.harbor.v1', JSON.stringify({
        dust: 390, training: 'skipped', typeSize: 'larger', talents: {armor: 4},
        control: %s, muted: true
      }))
    }""" % ('"relative"' if relative else '"direct"'))
    page.goto(url, wait_until='domcontentloaded')
    page.wait_for_function('!!navigator.serviceWorker.controller')
    page.context.set_offline(True)
    modal = page.locator('dialog[open]')

    def button(action, value=None):
        selector = f'button[data-action="{action}"]'
        if value:
            selector += f'[data-id="{value}"]'
        return page.locator(selector + ':visible').first

    def capture(name):
        if screens:
            page.screenshot(path=str(screens / f'{kit}-{name}.png'), animations='disabled')

    expect(button('sprint-dock')).to_be_in_viewport(ratio=1)
    button('sprint-dock').tap()
    button('sprint-kit', kit).tap()
    expect(button('sprint-kit', kit)).to_have_attribute('aria-pressed', 'true')
    for action in modal.locator('.voyage-tabs button, .sprint-kits button, .dock-pair button').all():
        assert action.bounding_box()['height'] >= 44
    expect(button('special-start', 'sprint')).to_be_in_viewport(ratio=1)
    assert modal.evaluate('d => d.scrollWidth <= d.clientWidth + 1')
    capture('dock')
    move = make_helm(page, relative)

    def clear_wave(wave):
        deadline = time.monotonic() + 48
        step = 0
        while not modal.count():
            assert time.monotonic() < deadline, (kit, wave, 'clear timeout')
            status = page.locator('#field-remaining').text_content()
            bearing = re.search(r'([東南西北]+)方', status)
            angle = DIRECTIONS.index(bearing[1]) * math.pi / 4 if bearing else step * .65
            radius = 123 if bearing else 94
            move(radius * math.cos(angle), radius * math.sin(angle))
            burst = button('burst')
            if not modal.count() and burst.is_enabled() and (wave == 3 or '殘敵' in status):
                try:
                    burst.tap(timeout=500)
                except TimeoutError:
                    if not modal.count() and burst.is_enabled():
                        raise
            page.wait_for_timeout(145)
            step += 1

    button('sprint-plan').tap()
    expect(modal).to_have_attribute('data-page', 'sprint-plan')
    planned = []
    for group in modal.locator('.sprint-practice-cards').all():
        choice = group.locator('button').nth(1)
        planned.append(choice.get_attribute('data-id').split('/')[1])
        choice.tap()
        expect(choice).to_have_attribute('aria-pressed', 'true')
    expect(button('sprint-plan-start')).to_be_in_viewport(ratio=1)
    button('sprint-plan-start').tap()
    expect(page.locator('#hud-hp')).to_have_text('100 / 100')
    for wave, name in enumerate(['破浪', '換舷', '斬冠'], 1):
        expect(page.locator('#mode-signal')).to_contain_text(name)
        if wave == 3:
            expect(page.locator('#field-pace')).to_contain_text(re.compile(r'距[金銀銅]燈截止'))
        else:
            expect(page.locator('#field-pace')).to_contain_text('金燈配速')
        if wave == 1:
            button('pause').tap()
            paused = page.locator('#mode-signal').text_content()
            page.wait_for_timeout(450)
            assert page.locator('#mode-signal').text_content() == paused
            button('resume').tap()
            capture('battle')
        clear_wave(wave)
        if wave < 3:
            expect(modal).to_have_attribute('data-page', 'upgrade')
            expect(modal.locator('#draft-forecast')).to_contain_text(re.compile(r'0:\d\d\.\d\d'))
            expect(modal.locator('#draft-forecast')).to_contain_text('金燈配速')
            expect(modal.locator('.card-slot')).to_have_count(3)
            expect(modal.locator('.card-slot[aria-pressed=true]')).to_have_attribute('data-id', planned[wave - 1])
            button('launch-wave').tap()
    expect(modal.locator('#dialog-title')).to_have_text('短航通關')
    expect(button('again')).to_be_in_viewport(ratio=1)
    modal.evaluate('d => d.scrollTop = d.scrollHeight')
    expect(button('again')).to_be_in_viewport(ratio=1)
    modal.evaluate('d => d.scrollTop = 0')
    expect(modal.locator('.sprint-summary li')).to_have_count(3)
    expect(modal.locator('.sprint-summary li').last).to_contain_text('單波')
    expect(modal.locator('.sprint-summary li').last).to_contain_text('累計')
    modal.locator('.sprint-split-title [data-id="3"]').tap()
    expect(modal.locator('.sprint-practice-cards')).to_have_count(2)
    for stage in range(2):
        expect(modal.locator('.sprint-practice-cards').nth(stage).locator('button').nth(1)).to_have_attribute('aria-pressed', 'true')
    modal.locator('.sheet-return button').tap()
    assert modal.evaluate('d => d.scrollWidth <= d.clientWidth + 1')
    capture('result')
    read = lambda: page.evaluate('k => JSON.parse(localStorage.getItem(k))', KEY)
    save = read()
    key = 'sprint/' + kit
    best = save['records']['boards'][key][0]
    assert save['dust'] > 390 and save['talents']['armor'] == 4
    assert best['cleared'] and best['waves'] == 3 and best['splits'][-1] == best['ms']
    assert best['sprintPicks'] == planned
    assert save['records']['sprintPlans'][kit]['/'.join(planned)] == best
    expect(modal.locator('.sprint-summary')).to_contain_text('建立同補給正式紀錄')
    assert sum(save['records']['sprintSegments'][kit]) == best['ms']
    expect(modal.locator('.sprint-summary li').first).to_contain_text('單波最佳')
    expect(modal.locator('.sprint-summary li').last).to_contain_text('補給')
    button('boards').tap()
    expect(modal.locator('#board-select')).to_have_value(key)
    expect(modal.locator('.ranking li')).to_have_count(1)
    modal.locator('.sheet-return button').tap()
    button('again').tap()
    expect(page.locator('#field-pace')).to_contain_text('距同補給基準')
    clear_wave(1)
    expect(modal.locator('.card-slot[aria-pressed=true]')).to_have_attribute('data-id', best['sprintPicks'][0])
    expect(button('launch-wave')).to_be_enabled()
    modal.locator('.card-slot').last.tap()
    expect(modal.locator('.card-slot').last).to_have_attribute('aria-pressed', 'true')
    expect(modal.locator('#draft-forecast')).to_contain_text('改裝後追配裝榜')
    button('launch-wave').tap()
    expect(page.locator('#field-pace')).to_contain_text('距累計基準')
    clear_wave(2)
    expect(modal.locator('.card-slot[aria-pressed=true]')).to_have_attribute('data-id', best['sprintPicks'][1])
    button('launch-wave').tap()
    expect(page.locator('#field-pace')).to_contain_text(re.compile(r'[金銀銅]燈'))
    button('pause').tap()
    button('retire').tap()
    expect(modal.locator('.sprint-summary')).to_contain_text('短航未完成')
    assert read()['records']['boards'][key] == [best]
    button('sprint-practice', '3').tap()
    expect(modal).to_have_attribute('data-page', 'sprint-practice')
    modal.locator('.sheet-return button').tap()
    expect(modal.locator('.sprint-summary')).to_contain_text('短航未完成')
    button('sprint-rig').tap()
    expect(button('sprint-kit', kit)).to_have_attribute('aria-pressed', 'true')
    expect(modal.locator('.personal-line')).to_contain_text('個人最佳')
    other = 'tide' if kit == 'twin' else 'twin'
    button('sprint-kit', other).tap()
    expect(modal.locator('.personal-line')).to_contain_text('尚無完航')
    button('sprint-kit', kit).tap()
    before_drill = read()
    wave = {'lance': 1, 'twin': 2, 'tide': 3}[kit]
    name = ['破浪', '換舷', '斬冠'][wave - 1]
    modal.locator('.sprint-practice-menu summary').tap()
    button('sprint-practice', str(wave)).tap()
    if wave > 1:
        group = modal.locator('.sprint-practice-cards').first
        group.locator('button').last.tap()
        expect(group.locator('button').last).to_have_attribute('aria-pressed', 'true')
        assert group.locator('button').last.bounding_box()['height'] >= 44
    expect(button('sprint-practice-start', str(wave))).to_be_in_viewport(ratio=1)
    capture('practice-brief')
    button('sprint-practice-start', str(wave)).tap()
    expect(page.locator('#mode-signal')).to_contain_text('演練 · ' + name)
    expect(page.locator('#hud-hp')).to_have_text('100 / 100')
    if wave > 1:
        expect(page.locator('.shield-readout')).to_be_visible()
    clear_wave(wave)
    expect(modal.locator('#dialog-title')).to_have_text(name + '清場')
    expect(modal).to_contain_text('這套裝備的新紀錄')
    ledger = page.evaluate("JSON.parse(localStorage.getItem('tidewarden.sprint-practice.v1'))")
    assert len(ledger) == 1
    assert next(iter(ledger)).startswith(f'{kit}/{wave}' + ('/shield' if wave > 1 else ''))
    if wave > 1:
        button('sprint-practice', str(wave)).tap()
        expect(modal.locator('.sprint-practice-cards').first.locator('button').last).to_have_attribute('aria-pressed', 'true')
        modal.locator('.sheet-return button').tap()
    capture('practice-result')
    button('sprint-practice-retry').tap()
    expect(page.locator('#field-pace')).to_contain_text('距演練最佳')
    button('pause').tap()
    button('sprint-practice-retry').tap()
    expect(page.locator('#hud-hp')).to_have_text('100 / 100')
    expect(page.locator('#mode-signal')).to_contain_text('演練 · ' + name)
    if wave > 1:
        expect(page.locator('.shield-readout')).to_be_visible()
    button('pause').tap()
    button('sprint-rig').tap()
    assert read() == before_drill
    page.reload(wait_until='domcontentloaded')
    assert read()['records']['boards'][key] == [best]
    assert read()['talents']['armor'] == 4
    expect(button('sprint-dock')).to_contain_text('燈' if best['ms'] <= 55000 else '通航')
    button('sprint-dock').tap()
    expect(button('sprint-kit', kit)).to_have_attribute('aria-pressed', 'true')
    expect(button('sprint-best')).to_be_visible()
    button('sprint-plan').tap()
    assert [choice.get_attribute('data-id').split('/')[1]
            for choice in modal.locator('[data-action="sprint-plan-pick"][aria-pressed="true"]').all()] == planned
    expect(modal.locator('.personal-line')).to_contain_text('同補給正式最佳')
    modal.locator('.sprint-comparison summary').tap()
    expect(modal.locator('[data-action="sprint-plan-combo"]')).to_have_count(9)
    expect(modal.locator('.sprint-comparison summary')).to_contain_text('1／9')
    modal.locator('[data-action="sprint-plan-combo"]').last.tap()
    expect(modal.locator('.sprint-comparison')).to_have_attribute('open', '')
    expect(modal.locator('.personal-line')).to_contain_text('尚無完航')
    button('sprint-plan-combo', '/'.join(planned)).tap()
    expect(button('sprint-plan-start')).to_be_in_viewport(ratio=1)
    modal.locator('.sheet-return button').tap()
    modal.locator('.sprint-segment-records summary').tap()
    expect(modal.locator('.sprint-segment-records dd').first).to_be_visible()
    modal.locator('.sprint-practice-menu summary').tap()
    button('sprint-practice', str(wave)).tap()
    if wave > 1:
        expect(modal).to_contain_text('尚無演練紀錄')
        modal.locator('.sprint-practice-cards').first.locator('button').last.tap()
    expect(modal).to_contain_text('這套最佳')
    if wave > 1:
        compare = modal.locator('.sprint-comparison')
        compare.locator('summary').tap()
        rows = compare.locator('button')
        expect(rows).to_have_count(3 if wave == 2 else 9)
        expect(button('sprint-practice-start', str(wave))).to_be_in_viewport(ratio=1)
        expect(rows.first).to_contain_text('最快')
        expect(rows.last).to_contain_text('未清場')
        rows.last.tap()
        expect(button('sprint-practice-start', str(wave))).to_be_in_viewport(ratio=1)
        expect(compare).to_have_attribute('open', '')
        expect(rows.last).to_have_attribute('aria-pressed', 'true')
        expect(modal.locator('.personal-line')).to_contain_text('尚無演練紀錄')
        rows.first.tap()
        expect(modal.locator('.personal-line')).to_contain_text('這套最佳')
        assert rows.first.bounding_box()['height'] >= 44
        assert modal.evaluate('d => d.scrollWidth <= d.clientWidth + 1')
        capture('comparison')
    modal.locator('.sheet-return button').tap()
    button('sprint-best').tap()
    clear_wave(1)
    expect(modal.locator('.card-slot[aria-pressed=true]')).to_have_attribute('data-id', best['sprintPicks'][0])
    print(f'{kit} · {best["splits"]} ms · 離線通航、停表、逐波戰報、第 {wave} 波演練、重置及存檔隔離通過', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--url', default='http://127.0.0.1:4173/')
    parser.add_argument('--engine', choices=['chromium', 'webkit'], default='chromium')
    parser.add_argument('--kit', choices=['lance', 'twin', 'tide'], default='lance')
    parser.add_argument('--screens', type=Path)
    args = parser.parse_args()
    if args.screens:
        args.screens.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        chrome = args.engine == 'chromium'
        browser = getattr(pw, args.engine).launch(**({'channel': 'chrome'} if chrome else {}))
        ctx = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                                  is_mobile=True, has_touch=True)
        page = ctx.new_page()
        if chrome:
            ctx.new_cdp_session(page).send('Emulation.setSafeAreaInsetsOverride',
                                           {'insets': {'top': 44, 'bottom': 34}})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        verify(page, args.url, args.kit, chrome, args.screens)
        assert not errors, errors
        if chrome:
            desktop = browser.new_page(viewport={'width': 1280, 'height': 900})
            desktop.goto(args.url)
            frame = desktop.locator('.phone-bezel iframe')
            expect(frame).to_have_attribute('src', re.compile(r'[?&]phone=0'))
            content = frame.content_frame
            content.locator('button[data-action="special"]').click()
            content.locator('button[data-action="special"][data-id="sprint"]').click()
            expect(content.locator('button[data-action="special-start"]')).to_be_visible()
