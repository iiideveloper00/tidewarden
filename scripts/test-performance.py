"""Build an instrumented release in a temporary directory and measure the normal battle loop."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import subprocess
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BUILD = """
import { build } from 'vite'
await build({ logLevel: 'error', build: { outDir: process.argv[1], emptyOutDir: false }, plugins: [{
  name: 'local-performance-fixture',
  enforce: 'pre',
  transform(source, id) {
    if (!id.endsWith('/src/main.ts')) return
    return source.replace('new Game(save, sound, m, rematch?.seed ?? seed)', 'new Game(save, sound, m, 61743)') +
      "\\nimport { measure } from '/scripts/perf-scene.mjs'; window.measureTide = (n, dense) => measure(game, paint, n, dense)"
  }
}] })
"""


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def run(channel, samples, dense, audio):
    with tempfile.TemporaryDirectory() as temp:
        subprocess.run(["node", "--input-type=module", "-e", BUILD, temp], cwd=ROOT, check=True)
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temp))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(channel=channel)
                context = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                                              has_touch=True, is_mobile=True, service_workers="block")
                page = context.new_page()
                errors = []
                page.on("pageerror", lambda e: errors.append(str(e)))
                profile = {"runs": 1, "muted": not audio, "colorAssist": dense}
                page.add_init_script("localStorage.setItem('tidewarden.harbor.v1', JSON.stringify(" + json.dumps(profile) + "))")
                page.goto(f"http://127.0.0.1:{server.server_port}/")
                page.locator('[data-action="start"]').first.tap()
                page.locator("#arena").wait_for()
                session = context.new_cdp_session(page)
                session.send("Emulation.setCPUThrottlingRate", {"rate": 4})
                result = page.evaluate("args => window.measureTide(...args)", [samples, dense])
                result.update(chrome=browser.version, throttle=4, viewport=[390,844], dpr=2, audio=audio)
                print(json.dumps(result, indent=2))
                assert not errors, errors
                assert result["minVisible"] >= (1000 if dense else 800) and result["draws"] == samples
                assert result["assist"] == dense and max(result["tiers"]) <= (0 if dense else 1)
                assert result["kills"] > 0 and result["blocks"] > 0
                assert abs(result["steps"] - 60 * result["seconds"]) <= 2, "邏輯步進落後"
                assert result["fps"] >= 59 and result["p95"] <= 17.5 and result["late"] <= .01 * samples, "畫格預算未達標"
                browser.close()
        finally:
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--channel", default="chrome")
    parser.add_argument("--frames", type=int, default=600)
    parser.add_argument("--dense", action="store_true", help="使用色盲友善彈道與 1,024 個戰鬥物件")
    parser.add_argument("--audio", action="store_true", help="壓測時同時播放配樂和戰鬥音效")
    args = parser.parse_args()
    if args.frames < 120:
        parser.error("至少取樣 120 個畫格")
    run(args.channel, args.frames, args.dense, args.audio)
