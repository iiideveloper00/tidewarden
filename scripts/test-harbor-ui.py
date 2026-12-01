"""Exercise first launch, paused replay and PNG export with real Chromium touch events."""
import argparse
import struct
import time
from playwright.sync_api import expect, sync_playwright


def drag(session, x, y, dx, dy):
    def touch(kind, points):
        session.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})

    touch("touchStart", [{"x": x, "y": y}])
    for step in range(1, 11):
        touch("touchMove", [{"x": x + dx * step / 10, "y": y + dy * step / 10}])
    touch("touchEnd", [])


def complete_lesson(page, session, pick='split', double_tap=False):
    field = page.locator(".lesson-field canvas[tabindex]").bounding_box()
    x = field["x"] + field["width"] * .64
    y = field["y"] + field["height"] * .72
    drag(session, x, y, -58, 0)
    page.locator('[data-lesson="1"] .lesson-field').wait_for()
    drag(session, x, y, 0, -min(110, field["height"] * .36))
    page.locator(f'[data-pick="{pick}"]').tap()
    if double_tap:
        canvas = page.locator('.lesson-field canvas[tabindex]').bounding_box()
        point = (round(canvas['x'] + canvas['width'] / 2), round(canvas['y'] + canvas['height'] / 2))
        page.touchscreen.tap(*point)
        page.touchscreen.tap(*point)
    else:
        page.locator('[data-lesson="burst"]').tap()
    page.locator('[data-lesson="4"] [data-lesson="exit"]').tap()


def profile(page):
    return page.evaluate("JSON.parse(localStorage.getItem('tidewarden.harbor.v1'))")


def verify(browser, url):
    context = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                                  has_touch=True, is_mobile=True, accept_downloads=True)
    page = context.new_page()
    session = context.new_cdp_session(page)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))

    def tap(action):
        scope = page.locator("dialog[open]") if page.locator("dialog[open]").count() else page
        scope.locator(f'[data-action="{action}"]:visible').first.tap()

    page.goto(url)
    tap("map")
    tap("campaign-start")
    complete_lesson(page, session)
    tap("pause")
    before = profile(page)
    assert before["training"] == "complete" and before["runs"] == 0
    tap("settings")
    page.locator('[data-setting="typeSize"][value="larger"]').check()
    page.locator('[data-setting="quietLight"]').check()
    page.locator('[data-setting="colorAssist"]').check()
    tap("practice")
    complete_lesson(page, session, 'power', double_tap=True)
    assert profile(page)["journal"] == before["journal"]
    tap("practice")
    complete_lesson(page, session, 'shield')
    page.locator(".sheet-return button").tap()
    tap("resume")
    tap("pause")
    tap("retire")
    tap("share-card")
    with page.expect_download() as response:
        tap("download")
    with response.value.path().open("rb") as image:
        header = image.read(24)
    assert header[:8] == b"\x89PNG\r\n\x1a\n"
    assert struct.unpack(">II", header[16:24]) == (1080, 1350)
    tap("back")
    tap("home")
    page.reload()
    restored = profile(page)
    assert restored["runs"] == 1 and restored["typeSize"] == "larger"
    assert restored["quietLight"] and restored["colorAssist"]
    tap("start")
    page.locator("#arena").wait_for()
    assert not page.locator("dialog[open]").count()
    # Keep steering across the wave transition, then tap the very first draft.
    # Chromium sometimes omits a compatibility click following a touch drag.
    choices = page.locator('dialog[open] [data-action="choose"]')
    deadline = time.monotonic() + 45
    while not choices.count() and time.monotonic() < deadline:
        drag(session, 180, 545, 48, -38)
        page.wait_for_timeout(180)
    assert choices.count() == 3
    card = choices.first
    box = card.bounding_box()
    drag(session, box["x"] + box["width"] / 2, box["y"] + box["height"] / 2, 0, -45)
    assert choices.count() == 3, "捲動選卡時誤觸裝配"
    launch = page.locator('#draft-launch')
    expect(launch).to_be_disabled()
    card.tap()
    expect(card).to_have_attribute('aria-pressed', 'true')
    expect(page.locator('#hud-wave')).to_have_text('01')
    expect(launch).to_be_enabled()
    selected = choices.nth(1)
    selected.tap()
    expect(card).to_have_attribute('aria-pressed', 'false')
    expect(page.locator('#draft-plan')).to_have_text(selected.locator('strong').inner_text())
    page.locator('[data-action="launch-wave"]').tap()
    page.wait_for_function("document.querySelector('#hud-wave').textContent === '02'")
    assert not errors, errors
    context.close()
    print("通過首航教學、暫停重練、戰報下載、存檔重讀與防止拖曳誤選、改選卡片與確認出航")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="http://localhost:4173/")
    parser.add_argument("--channel", help="可指定已安裝的瀏覽器，例如 chrome")
    args = parser.parse_args()
    with sync_playwright() as automation:
        chromium = automation.chromium.launch(channel=args.channel)
        try:
            verify(chromium, args.url)
        finally:
            chromium.close()
