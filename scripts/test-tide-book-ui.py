"""Check the tide book and play copied tide codes at 390×844."""
import argparse
import json

from playwright.sync_api import expect, sync_playwright
from pilot_voyage import KEY, make_helm
from importlib import import_module

surge_ui = import_module('test-surge-ui')


def verify(page, url, relative):
    legacy = {'seed': 0, 'waves': 1, 'kills': 9, 'precision': 2,
              'splits': [{'wave': 1, 'loss': 0, 'precision': 2, 'ms': 33000}]}
    page.add_init_script(f"""if (!localStorage.getItem({json.dumps(KEY)}))
        localStorage.setItem({json.dumps(KEY)}, {json.dumps(json.dumps({
            'bestTide': legacy, 'dust': 25, 'training': 'skipped',
            'control': 'relative' if relative else 'direct', 'typeSize': 'larger',
        }))});""")
    tap = lambda action: surge_ui.button(page, action).tap()
    page.goto(url)
    page.wait_for_function('!!navigator.serviceWorker.controller')
    page.context.set_offline(True)
    tap('tide-book')
    dialog = page.locator('dialog')
    expect(dialog).to_have_attribute('data-page', 'tide-book')
    expect(page.locator('.tide-book li')).to_have_count(1)
    assert dialog.evaluate('el => el.scrollWidth <= el.clientWidth + 1')
    for action in ['book-retry', 'book-pin', 'book-code']:
        assert surge_ui.button(page, action).bounding_box()['height'] >= 44
    tap('book-pin')
    expect(surge_ui.button(page, 'book-pin')).to_have_attribute('aria-pressed', 'true')
    tap('book-code')
    expect(page.locator('#tide-code-value')).to_have_value('TW-0000-0000')
    tap('copy-tide-code')
    expect(page.locator('#tide-copy-status')).to_contain_text('複製')
    page.locator('.sheet-return button').tap()
    expect(surge_ui.button(page, 'book-code')).to_be_focused()
    field = page.locator('#tide-code-entry')
    field.fill('TW-1234-XYZ0')
    field.press('Enter')
    expect(field).to_have_attribute('aria-invalid', 'true')
    field.fill('tw-0000-0001')
    page.locator('form.tide-code-form button').tap()
    expect(page.locator('#arena')).to_be_visible()
    surge_ui.clear_wave(page, make_helm(page, relative))
    tap('draft-retire')
    tap('retire')
    expect(dialog).to_have_attribute('data-page', 'result')
    tap('report-tide-code')
    expect(page.locator('#tide-code-value')).to_have_value('TW-0000-0001')
    page.locator('.sheet-return button').tap()
    expect(dialog).to_have_attribute('data-page', 'result')
    tap('home')
    expect(surge_ui.button(page, 'saved-tide')).to_contain_text('重挑釘選來潮')
    page.reload()
    tap('tide-book')
    expect(page.locator('.tide-book li')).to_have_count(2)
    expect(page.locator('.tide-book li').first).to_contain_text('TW-0000-0000')
    assert page.evaluate('k => JSON.parse(localStorage.getItem(k)).dust', KEY) >= 25
    page.locator('[data-action="book-retry"][data-id="1"]').tap()
    expect(page.locator('#field-pace')).to_contain_text('距清敵基準')
    surge_ui.clear_wave(page, make_helm(page, relative))
    tap('draft-retire')
    tap('retire')
    expect(page.locator('.pace-breakdown li')).to_have_count(1)
    expect(page.locator('.pace-breakdown li')).to_contain_text('第 1 波')
    page.locator('.pace-breakdown summary').tap()
    tap('report-tide-code')
    page.locator('.sheet-return button').tap()
    expect(page.locator('.pace-breakdown li')).to_be_hidden()
    assert dialog.evaluate('el => el.scrollWidth <= el.clientWidth + 1')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--url', default='http://127.0.0.1:4173/')
    parser.add_argument('--engine', choices=['chromium', 'webkit'], default='chromium')
    args = parser.parse_args()
    relative = args.engine == 'chromium'
    with sync_playwright() as pw:
        browser = getattr(pw, args.engine).launch(**({'channel': 'chrome'} if relative else {}))
        context = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                                      is_mobile=True, has_touch=True)
        page = context.new_page()
        if relative:
            context.new_cdp_session(page).send('Emulation.setSafeAreaInsetsOverride',
                                               {'insets': {'top': 44, 'bottom': 34}})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        verify(page, args.url, relative)
        assert not errors, errors
        print(f'{args.engine} · offline tide book, legacy pin, import, real battle, report and rematch passed')
