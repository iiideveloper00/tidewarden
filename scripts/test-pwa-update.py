"""Exercise install, waiting, activation and offline boot against a local release."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
import shutil
import tempfile
import threading

from playwright.sync_api import expect, sync_playwright


class ReleaseHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        # SimpleHTTPRequestHandler rounds mtime to seconds; both fixtures may be written in one second.
        if 'If-Modified-Since' in self.headers:
            del self.headers['If-Modified-Since']
        super().do_GET()

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def log_message(self, *args):
        pass


def verify(browser, directory):
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(ReleaseHandler, directory=str(directory)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_port}/'
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    try:
        page = ctx.new_page()
        page.goto(origin)
        page.wait_for_function('!!navigator.serviceWorker.controller')
        old = page.evaluate("(async () => (await caches.keys()).find(n=>n.startsWith('tidewarden-')))()")
        page.locator('[data-action="start"]').tap()
        page.locator('[data-lesson="exit"]').tap()
        page.locator('#arena').wait_for()
        # The second fixture has a distinct cache and HTML, and uses exactly the release worker logic.
        index = directory / 'index.html'
        index.write_text(index.read_text(encoding='utf8').replace('<html ', '<html data-update="2" '), encoding='utf8')
        worker = directory / 'sw.js'
        source = worker.read_text(encoding='utf8')
        assert re.search(r'const cacheName = "' + re.escape(old) + '"', source)
        worker.write_text(source.replace(old, old + '-next'), encoding='utf8')
        page.evaluate('''async () => {
          window.releaseRegistration = await navigator.serviceWorker.ready;
          await window.releaseRegistration.update();
        }''')
        page.wait_for_function('!!window.releaseRegistration.waiting')
        assert page.evaluate('''async k => (await (await (await caches.open(k)).match('/index.html')).text())
            .includes('data-update="2"')''', old + '-next'), '新版快取混入舊入口'
        assert page.evaluate('k=>caches.has(k)', old)
        ctx.set_offline(True)
        # Another offline window must still receive the old release while the voyage is open.
        twin = ctx.new_page()
        twin.goto(origin + '?phone=0')
        expect(twin.locator('[data-action="start"]')).to_be_visible()
        assert twin.locator('html').get_attribute('data-update') is None
        twin.close()
        if not page.locator('dialog[open]').count():
            page.locator('[data-action="pause"]').tap()
        page.locator('[data-action="retire"]').tap()
        page.locator('dialog[data-page="result"]').wait_for()
        waiting = ctx.service_workers[-1]
        page.close()
        # Await activation from the worker, without opening another old-version client.
        waiting.evaluate("""old => new Promise((resolve,reject) => {
          const until = Date.now() + 10000;
          async function check() {
            if (!await caches.has(old)) resolve();
            else if (Date.now() > until) reject(Error('新版尚未接手'));
            else setTimeout(check, 50);
          }
          check();
        })""", old)
        fresh = ctx.new_page()
        fresh.goto(origin)
        fresh.wait_for_function('!!navigator.serviceWorker.controller')
        expect(fresh.locator('html')).to_have_attribute('data-update', '2')
        fresh.locator('[data-action="start"]').tap()
        expect(fresh.locator('#arena')).to_be_visible()
        assert fresh.evaluate("JSON.parse(localStorage.getItem('tidewarden.harbor.v1')).runs") == 1
        assert not fresh.evaluate('k=>caches.has(k)', old)
        print('新版等待、舊分頁離線出航與結算、關閉後啟用新版及保留存檔通過')
    finally:
        ctx.close()
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--channel', default='chrome')
    args = parser.parse_args()
    dist = Path(__file__).resolve().parents[1] / 'dist'
    with tempfile.TemporaryDirectory() as temp, sync_playwright() as playwright:
        directory = Path(temp) / 'release'
        shutil.copytree(dist, directory)
        browser = playwright.chromium.launch(channel=args.channel)
        try:
            verify(browser, directory)
        finally:
            browser.close()
