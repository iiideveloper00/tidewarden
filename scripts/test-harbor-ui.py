"""Exercise first launch, paused replay and PNG export with real Chromium touch events."""
import argparse
import math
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


def complete_lesson(page, session, pick='split', double_tap=False, retry='', control='relative'):
    field = page.locator(".lesson-field canvas[tabindex]")
    position = (87 * math.cos(-math.pi * .22), 87 * math.sin(-math.pi * .22))

    def aim(target):
        nonlocal position
        box = field.bounding_box()
        scale = min(box["width"] / 400, box["height"] / 620)
        if control != 'relative':
            x = box["x"] + box["width"] / 2 + target[0] * scale
            y = box["y"] + box["height"] / 2 + (target[1] + 6.2) * scale
            if control == 'offset':
                x += 18
                y += 58
            drag(session, x + 20, y, -20, 0)
            return
        x = box["x"] + box["width"] * .36
        y = box["y"] + box["height"] * .68
        dx, dy = ((dest - start) * scale / 1.35 for start, dest in zip(position, target))
        drag(session, x, y, dx, dy)
        position = target

    aim((-50, -55))
    page.locator('[data-lesson="1"] .lesson-field').wait_for()
    aim((0, -145))
    confirm = page.locator('[data-lesson="equip"]')
    expect(confirm).to_be_disabled()
    page.locator('[data-pick="power"]').tap()
    page.locator(f'[data-pick="{pick}"]').tap()
    expect(page.locator('[data-pick][aria-pressed="true"]')).to_have_attribute('data-pick', pick)
    confirm.tap()
    charge = page.locator('#lesson-charge')
    expect(charge).to_have_attribute('value', '95')
    if retry == 'inner':
        aim((90, 0))
        expect(page.locator('#lesson-tip')).to_contain_text('擋住了')
        expect(charge).to_have_attribute('value', '95')
    if retry == 'miss':
        expect(page.locator('#lesson-tip')).to_contain_text('這發漏過了')
        expect(charge).to_have_attribute('value', '95')
    aim((148, 0))
    expect(charge).to_have_attribute('value', '100')
    if double_tap:
        canvas = page.locator('.lesson-field canvas[tabindex]').bounding_box()
        point = (round(canvas['x'] + canvas['width'] / 2), round(canvas['y'] + canvas['height'] / 2))
        page.touchscreen.tap(*point)
        page.touchscreen.tap(*point)
    else:
        page.locator('[data-lesson="burst"]').tap()
    expect(page.locator('.lesson-seal')).to_be_visible()
    page.locator('[data-lesson="5"] [data-lesson="exit"]').tap()


def profile(page):
    return page.evaluate("JSON.parse(localStorage.getItem('tidewarden.harbor.v1'))")


def verify(browser, url):
    context = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                                  has_touch=True, is_mobile=True, accept_downloads=True)
    page = context.new_page()
    session = context.new_cdp_session(page)
    session.send('Emulation.setSafeAreaInsetsOverride', {'insets': {'top': 44, 'bottom': 34}})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))

    def tap(action):
        scope = page.locator("dialog[open]") if page.locator("dialog[open]").count() else page
        scope.locator(f'[data-action="{action}"]:visible').first.tap()

    page.goto(url)
    tap("map")
    tap("campaign-start")
    complete_lesson(page, session, retry='miss')
    tap("pause")
    before = profile(page)
    assert before["training"] == "complete" and before["runs"] == 0
    tap("settings")
    page.locator('[data-setting="typeSize"][value="larger"]').check()
    page.locator('[data-setting="quietLight"]').check()
    page.locator('[data-setting="colorAssist"]').check()
    tap("practice")
    complete_lesson(page, session, 'power', double_tap=True, retry='inner')
    assert profile(page)["journal"] == before["journal"]
    page.locator('label:has([data-setting="control"][value="offset"])').tap()
    tap("practice")
    complete_lesson(page, session, 'shield', control='offset')
    page.locator('label:has([data-setting="control"][value="relative"])').tap()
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
