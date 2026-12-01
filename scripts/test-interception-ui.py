"""Exercise interception and both tide actions with timed shots and real touch input."""
import argparse
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
import tempfile
import threading
from playwright.sync_api import expect, sync_playwright
from pilot_voyage import KEY, make_helm

ROOT = Path(__file__).resolve().parents[1]
BUILD = """
import { build } from 'vite'
await build({logLevel:'error', build:{outDir:process.argv[1],emptyOutDir:false},plugins:[{
  name:'interception-fixture', enforce:'pre',
  transform(source,id) {
    if (!id.endsWith('/src/main.ts')) return
    return source + `
      import { CX, CY } from './space'
      window.interceptionFixture = {
        setup() { game.spawnTime = 120; game.tide = 83.5; game.hurt(60) },
        shoot() { game.fire(CX + 210, CY, Math.PI, 122, 4, true) },
        charge() { game.tide = 100 },
        counters() { return [game.blocks, game.interceptChains, game.repairs, game.bursts] }
      }
    `
  }
}]})
"""


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def play(browser, url, relative, screens):
    context = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                                  has_touch=True, is_mobile=True, service_workers='block')
    page = context.new_page()
    if relative:
        context.new_cdp_session(page).send('Emulation.setSafeAreaInsetsOverride',
                                          {'insets': {'top': 44, 'bottom': 34}})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    profile = {'runs': 1, 'control': 'relative' if relative else 'direct',
               'hand': 'left' if relative else 'right', 'typeSize': 'larger', 'colorAssist': True}
    key = json.dumps(KEY)
    page.add_init_script(f'if (!localStorage.getItem({key})) localStorage.setItem({key}, {json.dumps(json.dumps(profile))})')
    page.goto(url)
    expect(page.locator('html')).to_have_attribute('data-type-size', 'larger')
    page.locator('[data-action=start]').first.tap()
    page.evaluate('interceptionFixture.setup()')
    repair, burst = page.locator('#repair-tide'), page.locator('#burst')
    count, clock = page.locator('#intercept-count'), page.locator('#intercept-clock')
    hp = page.locator('#hud-hp')
    expect(hp).to_have_text('52 / 100')
    expect(repair).to_be_disabled()
    boxes = [page.locator('.pause-pad').bounding_box(), burst.bounding_box(), repair.bounding_box()]
    for box in boxes:
        assert box['height'] >= 44 and box['width'] >= 44
        assert box['x'] >= 0 and box['x'] + box['width'] <= 390
        assert box['y'] > 422 and box['y'] + box['height'] <= (810 if relative else 844)
    assert (boxes[0]['x'] > boxes[2]['x']) == relative
    move = make_helm(page, relative)
    move(124, 0)
    page.evaluate('interceptionFixture.shoot()')
    if screens and relative:
        page.screenshot(path=str(screens / 'intercept-bearing.png'))
    expect(count).to_have_text('1／3')
    page.locator('[data-action=pause]').tap()
    frozen = clock.text_content()
    page.wait_for_timeout(1100)
    assert clock.text_content() == frozen
    page.locator('[data-action=resume]').tap()
    expect(count).to_have_text('0／3', timeout=6000)
    for progress in ['1／3', '2／3', '0／3']:
        page.evaluate('interceptionFixture.shoot()')
        expect(count).to_have_text(progress)
    expect(repair).to_be_enabled()
    expect(burst).to_be_enabled()
    if screens and relative:
        page.screenshot(path=str(screens / 'tide-choice.png'))
    repair.tap()
    expect(hp).to_have_text('74 / 100')
    expect(burst).to_be_disabled()
    expect(repair).to_be_disabled()
    page.evaluate('interceptionFixture.charge()')
    expect(burst).to_be_enabled()
    burst.tap()
    expect(burst).to_be_disabled()
    assert page.evaluate('interceptionFixture.counters()') == [4, 1, 1, 1]
    page.locator('[data-action=pause]').tap()
    page.locator('[data-action=retire]').tap()
    expect(page.locator('.report-chips')).to_contain_text('三連攔 1')
    expect(page.locator('.report-chips')).to_contain_text('回護 1')
    page.reload()
    page.locator('[data-action=book][data-id=career]').tap()
    page.locator('.last-report summary').tap()
    expect(page.locator('.last-report')).to_contain_text('三連攔 1')
    expect(page.locator('.last-report')).to_contain_text('回護 1')
    assert not errors, errors
    context.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--engine', choices=['chromium', 'webkit', 'both'], default='both')
    parser.add_argument('--screens', type=Path)
    args = parser.parse_args()
    if args.screens:
        args.screens.mkdir(parents=True, exist_ok=True)
    engines = ['chromium', 'webkit'] if args.engine == 'both' else [args.engine]
    with tempfile.TemporaryDirectory() as directory, sync_playwright() as pw:
        subprocess.run(['node', '--input-type=module', '-e', BUILD, directory], cwd=ROOT, check=True)
        with ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=directory)) as server:
            threading.Thread(target=server.serve_forever, daemon=True).start()
            try:
                for engine in engines:
                    browser = getattr(pw, engine).launch(**({'channel': 'chrome'} if engine == 'chromium' else {}))
                    try:
                        play(browser, f'http://127.0.0.1:{server.server_port}/', engine == 'chromium', args.screens)
                        print(engine, '390×844 touch interception, expiry, repair, burst and report passed', flush=True)
                    finally:
                        browser.close()
            finally:
                server.shutdown()
