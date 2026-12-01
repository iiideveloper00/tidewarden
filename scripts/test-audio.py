"""Exercise the release mixer through touch controls and sample the real stereo output."""
import argparse
import math
import time
from playwright.sync_api import sync_playwright

KEY = "tidewarden.harbor.v1"
# Tap the output of the game's compressor, leaving its connection to the speakers intact.
METER = """
window.bakedImpacts = 0;
const render = OfflineAudioContext.prototype.startRendering;
OfflineAudioContext.prototype.startRendering = function() {
  return render.call(this).then(buffer => {
    if (buffer.getChannelData(0).some(v => Math.abs(v) > .002)) window.bakedImpacts++;
    return buffer;
  });
};
const compressor = AudioContext.prototype.createDynamicsCompressor;
AudioContext.prototype.createDynamicsCompressor = function() {
  const node = compressor.call(this);
  const split = this.createChannelSplitter(2);
  node.connect(split);
  const meters = [0,1].map(i => {
    const a = this.createAnalyser();
    a.fftSize = 1024;
    split.connect(a,i);
    return a;
  });
  window.readMix = async (ms, action) => {
    const data = new Float32Array(1024), frames = [];
    const start = performance.now();
    if (action) document.querySelector('[data-action="'+action+'"]').click();
    while (performance.now()-start < ms) {
      await new Promise(resolve => setTimeout(resolve,16));
      const frame = {ms:performance.now()-start, power:[], peak:0};
      for (const meter of meters) {
        meter.getFloatTimeDomainData(data);
        let sum=0;
        for (const v of data) { sum += v*v; frame.peak=Math.max(frame.peak,Math.abs(v)); }
        frame.power.push(sum/data.length);
      }
      frames.push(frame);
    }
    return frames;
  };
  return node;
};
"""


def power(frames, start=0, end=float("inf")):
    window = [f for f in frames if start <= f["ms"] <= end]
    assert window, (start, end)
    return [sum(f["power"][i] for f in window) / len(window) for i in (0, 1)]


def verify(browser, url):
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True,
                              device_scale_factor=2, has_touch=True)
    ctx.add_init_script(METER)
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url)
    page.evaluate("k=>localStorage.setItem(k, JSON.stringify({volume:.38,runs:7,dust:513,muted:false}))", KEY)
    page.reload()

    def button(action):
        scope = page.locator("dialog[open]") if page.locator("dialog[open]").count() else page
        return scope.locator('[data-action="'+action+'"]:visible').first

    def volume(key, percent):
        el = page.locator('[data-setting="'+key+'"]')
        el.fill(str(percent))
        page.wait_for_function("v=>JSON.parse(localStorage.getItem(v[0]))[v[1]] === v[2]",
                               arg=[KEY, key, percent / 100])

    def levels(duration, action=None):
        return page.evaluate("args=>window.readMix(...args)", [duration, action])

    button("settings").tap()
    page.evaluate("Promise.all(document.querySelector('#dialog-body').getAnimations().map(a=>a.finished))")
    assert page.locator('[data-setting="musicVolume"]').input_value() == "38"
    assert page.locator('[data-setting="effectsVolume"]').input_value() == "38"
    for selector in ['[data-setting="musicVolume"]', '[data-setting="effectsVolume"]',
                     '#score-select', '[data-action="audition"]', '[data-action="audition-effects"]']:
        box = page.locator(selector).bounding_box()
        assert box["height"] >= 43.99 and box["x"] >= 0 and box["x"] + box["width"] <= 390.01, (selector, box)

    volume("effectsVolume", 0)
    volume("musicVolume", 80)
    songs = page.locator("#score-select option").evaluate_all("es=>es.map(e=>[e.value,e.textContent])")
    assert len(songs) == 9
    button("audition").tap()
    for key, label in songs:
        page.select_option("#score-select", key)
        page.wait_for_timeout(200)
        frames = levels(720)
        peak = max(f["peak"] for f in frames)
        stereo = power(frames)
        assert min(stereo) > .000025 and peak < .98, (key, stereo, peak)
        print(f"{label}　雙聲道均方根 {stereo[0]**.5:.3f} / {stereo[1]**.5:.3f}　峰值 {peak:.3f}")

    volume("musicVolume", 0)
    page.wait_for_timeout(350)
    assert max(power(levels(220))) < 1e-8
    volume("effectsVolume", 90)
    frames = levels(800, "audition-effects")
    left = power(frames,30,260)
    right = power(frames,345,610)
    assert left[0] > max(1e-6, left[1]*2), left
    assert right[1] > max(1e-6, right[0]*2), right
    page.locator('[data-setting="muted"]').check()
    # Also exercise an ordinary UI cue while master mute is engaged.
    page.wait_for_timeout(330)
    page.select_option("#score-select", "reef")
    assert max(power(levels(240))) < 1e-8
    page.locator('[data-setting="muted"]').uncheck()
    volume("musicVolume", 31)
    volume("effectsVolume", 72)
    button("back").tap()
    button("start").tap()
    page.wait_for_function("window.bakedImpacts > 0 && Number(document.querySelector('#hud-kills')?.textContent) > 0")
    button("pause").tap()
    button("settings").tap()
    assert page.locator("#score-select").input_value() == "shoal"
    page.select_option("#score-select", "sentinel")
    button("audition").tap()
    assert min(power(levels(480))) > 1e-5
    button("back").tap()
    page.wait_for_timeout(1000)
    assert max(power(levels(220))) < 1e-8, "暫停時試聽未停止"
    button("resume").tap()
    assert min(power(levels(600))) > 1e-5
    button("pause").tap()
    button("retire").tap()
    page.locator('[data-page="result"]').wait_for()
    page.wait_for_timeout(1000)
    assert min(power(levels(800))) > 1e-5, "返航樂曲未響起"
    button("home").tap()
    page.evaluate("navigator.serviceWorker.ready")
    page.wait_for_function("!!navigator.serviceWorker.controller")
    ctx.set_offline(True)
    page.reload()
    button("settings").tap()
    assert page.locator("#score-select").input_value() == "harbor"
    assert page.locator('[data-setting="musicVolume"]').input_value() == "31"
    assert page.locator('[data-setting="effectsVolume"]').input_value() == "72"
    page.select_option("#score-select", "eye")
    button("audition").tap()
    assert min(power(levels(800))) > 1e-5
    assert not errors, errors
    ctx.close()
    desktop = browser.new_page(viewport={"width": 1280, "height": 900})
    desktop.goto(url)
    frame = desktop.frame_locator(".phone-bezel iframe")
    frame.locator('[data-action="settings"]').first.click()
    assert frame.locator("#score-select option").count() == 9
    assert "phone=0" in desktop.locator("iframe").get_attribute("src")
    desktop.close()
    print("通過雙軌隔離、立體定位、靜音、暫停續播、結算、舊檔、離線試聽與手機框")


def voyage(browser, url):
    ctx = browser.new_context(viewport={"width":390,"height":844},has_touch=True,is_mobile=True,device_scale_factor=2)
    ctx.add_init_script(METER)
    page = ctx.new_page()
    errors = []
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(url)
    talents = {k:5 for k in "armor focus guard regen cadence ballast charge lens swift edge reserve".split()}
    page.evaluate("s=>localStorage.setItem('tidewarden.harbor.v1', JSON.stringify(s))",
                  {"training":"complete","control":"direct","runs":12,"talents":talents,
                   "campaign":{"clears":[0,0,0,-1,-1],"keeper":0}})
    page.reload()

    def tap(action):
        scope = page.locator("dialog[open]") if page.locator("dialog[open]").count() else page
        scope.locator('[data-action="'+action+'"]:visible').first.tap()

    tap("map")
    page.locator('[data-action="sector"][data-id="3"]').tap()
    tap("campaign-start")
    box = page.locator("#arena").bounding_box()
    cx, cy = box["x"]+box["width"]/2, box["y"]+box["height"]*.51
    checked = []
    start = time.monotonic()
    while time.monotonic()-start < 160 and not page.locator('dialog[data-page="result"][open]').count():
        cards = page.locator('dialog[open] [data-action="choose"]')
        if cards.count():
            options = cards.evaluate_all("es=>es.map(e=>e.dataset.id)")
            choice = next((k for k in ("core","power","drone","arc","blast","tempo") if k in options),options[0])
            page.locator('[data-action="choose"][data-id="'+choice+'"]').tap()
            page.locator('[data-action="launch-wave"]').tap()
            continue
        boss = page.locator("#battle-signal").get_attribute("data-scene") == "boss"
        if not checked or (boss and "sentinel" not in checked):
            tap("pause")
            tap("settings")
            track = page.locator("#score-select").input_value()
            assert track == ("sentinel" if boss else "reef"), track
            checked.append(track)
            tap("back")
            tap("resume")
            assert max(f["peak"] for f in page.evaluate("readMix(400)")) > .025
        if page.locator("#burst").is_enabled():
            tap("burst")
        angle = (time.monotonic()-start)*1.6
        page.touchscreen.tap(round(cx+100*math.cos(angle)),round(cy+100*math.sin(angle)))
        page.wait_for_timeout(140)
    assert page.locator("dialog[open] #dialog-title").text_content(timeout=3000) == "星域通航"
    report = page.evaluate("JSON.parse(localStorage.getItem('tidewarden.harbor.v1')).journal.last")
    assert checked == ["reef","sentinel"] and report["picks"] == 4 and report["bosses"] == 1, (checked,report)
    assert not errors, errors
    print(f"鳴弧礁帶五波通航，四次裝配、擊破 {report['kills']} 隻暗潮，確認星域與首領的暫停續播")
    ctx.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="http://localhost:4173/")
    parser.add_argument("--channel")
    parser.add_argument("--voyage", action="store_true", help="另以觸控完成五波鳴弧礁帶戰役")
    args = parser.parse_args()
    with sync_playwright() as automation:
        browser = automation.chromium.launch(channel=args.channel)
        try:
            verify(browser, args.url)
            if args.voyage:
                voyage(browser, args.url)
        finally:
            browser.close()
