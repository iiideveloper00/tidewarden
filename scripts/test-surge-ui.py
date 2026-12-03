"""Play the new voyage flows from the production UI at 390×844."""
import argparse
import math
import time

from playwright.sync_api import expect, sync_playwright

from pilot_voyage import KEY, make_helm, run_route


def button(page, action):
    return page.locator(f'button[data-action="{action}"]:visible').first


def clear_wave(page, steer, use_burst=True):
    deadline = time.monotonic() + 50
    step = 0
    while not page.locator('dialog[open]').count():
        assert time.monotonic() < deadline, page.locator('#hud-wave').inner_text()
        burst = button(page, 'burst')
        if use_burst and burst.is_enabled():
            burst.tap()
        if page.locator('dialog[open]').count():
            break
        angle = step * .65
        steer(99 * math.cos(angle), 99 * math.sin(angle))
        step += 1
        page.wait_for_timeout(210)
    expect(page.locator('dialog')).to_have_attribute('data-page', 'upgrade')


def check_supply(page, cards):
    def ids():
        return cards.evaluate_all('cards => cards.map(card => card.dataset.id)')

    def track(recipe):
        button(page, 'recipes').tap()
        page.locator('#recipe-track').select_option(recipe)
        page.locator('.sheet-return button').tap()

    original = ids()
    recipe, part = next((recipe, part) for recipe, part in
                        [('prism', 'split'), ('return', 'pierce'), ('quake', 'blast'), ('storm', 'arc')]
                        if part not in original)
    track(recipe)
    tracked = ids()
    assert part in tracked and len(set(tracked)) == 3 and tracked[:2] == original[:2]
    expect(page.locator('.draft-track-line')).to_contain_text('本波已供應')
    expect(cards.filter(has=page.locator('.tracked-part'))).to_have_attribute('data-id', part)
    shop = page.locator('.supply-shop')
    shop.locator('summary').tap()
    family = button(page, 'resupply')
    family.scroll_into_view_if_needed()
    expect(family).to_be_in_viewport(ratio=1)
    preview = family.locator('small b').all_text_contents()
    assert preview and family.bounding_box()['height'] >= 44
    family.tap()
    assert part in ids()
    names = cards.locator('.card-copy strong').all_text_contents()
    assert all(name in names for name in preview), (preview, names)
    expect(cards.locator('.supplied-part')).to_have_count(len(preview))
    undo = button(page, 'undo-supply')
    undo.scroll_into_view_if_needed()
    expect(undo).to_be_in_viewport(ratio=1)
    assert undo.bounding_box()['height'] >= 44
    undo.tap()
    assert ids() == tracked
    expect(shop.locator('summary')).to_contain_text('1 張券')
    expect(shop).to_have_attribute('open', '')
    track('')
    assert ids() == original
    expect(page.locator('.draft-track-line')).to_have_count(0)
    if page.evaluate("document.querySelector('dialog').scrollWidth > document.querySelector('dialog').clientWidth"):
        raise AssertionError('補給頁超出手機寬度')


def endless(page, relative, crossfire=False, use_guard=False, session=None):
    button(page, 'start').tap()
    if page.locator('[data-lesson="exit"]:visible').count():
        page.locator('[data-lesson="exit"]').tap()
    steer = make_helm(page, relative, session)
    cards = page.locator('.card-slot')
    expect(page.locator('#field-remaining')).to_contain_text('增援')
    expect(page.locator('#field-remaining')).to_be_visible()
    clear_wave(page, steer, use_burst=False)
    expect(page.locator('#hud-wave')).to_have_text('01')
    expect(page.locator('.watch-recap')).to_contain_text('本波')
    assert button(page, 'surge').count() == 0
    original_draft = cards.evaluate_all('cards => cards.map(card => card.dataset.id)')
    check_supply(page, cards)
    panel = page.locator('.opening-brief')
    panel.locator('summary').tap()
    rush = panel.locator('[data-id="rush"]')
    guard = panel.locator('[data-id="guard"]')
    rush.tap()
    expect(rush).to_have_attribute('aria-pressed', 'true')
    expect(page.locator('#opening-budget')).to_contain_text('確認出航後 · 蓄潮')
    guard.tap()
    expect(rush).to_have_attribute('aria-pressed', 'false')
    guard.tap()
    expect(guard).to_have_attribute('aria-pressed', 'false')
    expect(page.locator('#opening-budget')).to_contain_text('優先消耗餘潮')
    (guard if use_guard else rush).tap()
    oath = page.locator('.oath-dock')
    summary = oath.locator('summary')
    assert summary.bounding_box()['height'] >= 44
    summary.tap()
    vow = oath.locator('[data-id="overdrive"]')
    other = oath.locator('[data-id="guard"]')
    other.tap()
    expect(other).to_have_attribute('aria-pressed', 'true')
    vow.tap()
    expect(other).to_have_attribute('aria-pressed', 'false')
    vow.tap()
    expect(vow).to_have_attribute('aria-pressed', 'false')
    vow.tap()
    assert vow.bounding_box()['height'] >= 44
    # Keep the selection while inspecting the equipment sheet.
    button(page, 'recipes').tap()
    page.locator('.sheet-return button').tap()
    expect(panel).to_have_attribute('open', '')
    expect(oath).to_have_attribute('open', '')
    expect(vow).to_have_attribute('aria-pressed', 'true')
    tactic = '潮幕' if use_guard else '突擊'
    expect(page.locator('#opening-selection')).to_have_text('已選' + tactic)
    cards.first.tap()
    page.locator('[data-action="launch-wave"]').tap()
    expect(page.locator('#field-opening')).to_contain_text(tactic)
    expect(page.locator('#field-oath')).to_have_text('追光 · 超頻 0／2')
    clear_wave(page, steer, use_burst=False)
    expect(page.locator('.oath-recap')).to_contain_text('待完成')
    expect(page.locator('.opening-outcome')).to_contain_text('潮幕吸收' if use_guard else '突擊期間射擊')
    surge = button(page, 'surge')
    split = page.locator('[data-action="surge"][data-id="crossfire"]')
    orders = button(page, 'draft-orders')
    expect(orders).to_contain_text('可接急潮／裂潮')
    orders.tap()
    expect(surge).to_be_focused()
    expect(surge).to_be_in_viewport(ratio=1)
    expect(surge).to_contain_text('精準攔 1 發')
    expect(split).to_contain_text('精準攔 2 發')
    expect(surge).to_have_attribute('aria-pressed', 'false')
    surge.tap()
    expect(surge).to_have_attribute('aria-pressed', 'true')
    surge.tap()
    expect(surge).to_have_attribute('aria-pressed', 'false')
    surge.tap()
    if crossfire:
        split.tap()
        expect(page.locator('.draft-heading .tide-brief summary')).to_contain_text('裂潮已接')
        expect(surge).to_have_attribute('aria-pressed', 'false')
        expect(split).to_have_attribute('aria-pressed', 'true')
        split.tap()
        expect(split).to_have_attribute('aria-pressed', 'false')
        expect(page.locator('.draft-heading .tide-brief summary')).not_to_contain_text('裂潮已接')
        split.tap()
    button(page, 'draft-cards').tap()
    expect(cards.first).to_be_focused()
    expect(orders).to_contain_text('已接裂潮' if crossfire else '已接急潮')
    offers = cards.evaluate_all('cards => cards.map(card => card.dataset.id)')
    installed = cards.first.locator('.card-copy strong').inner_text()
    button(page, 'recipes').tap()
    expect(page.locator('#dialog-title')).to_have_text('裝配與配方')
    expect(page.locator('.draft-gear')).to_contain_text('傷害／發')
    expect(page.locator('.draft-gear-items > span').first).to_be_visible()
    expect(page.locator('#recipe-track')).to_be_visible()
    page.locator('.sheet-return button').tap()
    expect(split if crossfire else surge).to_have_attribute('aria-pressed', 'true')
    expect(page.locator('.draft-heading .tide-brief summary')).to_contain_text('裂潮已接' if crossfire else '急潮已接')
    assert cards.evaluate_all('cards => cards.map(card => card.dataset.id)') == offers
    cards.first.tap()
    page.locator('[data-action="launch-wave"]').tap()
    expect(page.locator('#hud-wave')).to_have_text('03')
    expect(page.locator('.watch-strip')).to_have_attribute('data-stage', 'crossfire' if crossfire else 'surge')
    if crossfire:
        expect(page.locator('#rejoin-signal')).to_contain_text('拖曳迎擊')
        expect(page.locator('.watch-strip')).to_contain_text('下一批')
        expect(page.locator('#field-remaining')).to_contain_text('方')
    button(page, 'pause').tap()
    expect(page.locator('.pause-order')).to_contain_text('追光')
    button(page, 'resume').tap()
    expect(page.locator('#rejoin-signal')).to_be_visible()
    expect(page.locator('#rejoin-signal')).to_be_hidden()
    clear_wave(page, steer, use_burst=False)
    expect(page.locator('.oath-recap')).to_contain_text('星塵 ＋10、換補券 ＋1')
    label = '裂潮清場' if crossfire else '急潮清場'
    expect(page.locator('.watch-recap')).to_contain_text(label)
    button(page, 'draft-retire').tap()
    button(page, 'retire').tap()
    expect(page.locator('.report-chips')).to_contain_text(label)
    log = page.locator('.watch-log')
    log.locator('summary').tap()
    expect(log.locator('li')).to_have_count(3)
    expect(log.locator('li').first).to_contain_text(installed)
    expect(log.locator('li').first).to_contain_text('已清場')
    expect(log.locator('li').first).to_contain_text('裂潮' if crossfire else '急潮')
    expect(log.locator('li').first).to_contain_text('追光誓約 · 達成')
    button(page, 'boards').tap()
    page.locator('.sheet-return button').tap()
    expect(log).to_have_attribute('open', '')
    page.reload()
    last = page.evaluate('key => JSON.parse(localStorage.getItem(key)).journal.last', KEY)
    assert last['surgeClears'] == 1 and last['surgeDust'] in ([14, 22] if crossfire else [8, 12]), last
    assert last.get('crossfireClears', 0) == int(crossfire), last
    saved_tide = button(page, 'saved-tide')
    expect(saved_tide).to_contain_text('清場 3 波')
    saved_tide.tap()
    pace = page.locator('#field-pace')
    expect(pace).to_be_visible()
    expect(pace).to_contain_text('距清敵基準')
    clear_wave(page, make_helm(page, relative, session), use_burst=False)
    first_draft = cards.evaluate_all('cards => cards.map(card => card.dataset.id)')
    assert first_draft == original_draft
    expect(page.locator('.watch-split')).to_contain_text('下波基準')
    expect(page.locator('#draft-forecast')).to_contain_text('追速')
    replay_steer = make_helm(page, relative, session)
    cards.first.tap()
    page.locator('[data-action="launch-wave"]').tap()
    clear_wave(page, replay_steer)
    match = button(page, 'match-tide')
    expect(match).to_contain_text('裂潮' if crossfire else '急潮')
    expect(match).to_have_attribute('aria-pressed', 'true')
    expect(page.locator('#draft-forecast')).to_contain_text('追速')
    (split if crossfire else surge).tap()
    expect(match).to_have_attribute('aria-pressed', 'false')
    expect(page.locator('#draft-forecast')).to_contain_text('指令不同')
    match.tap()
    match.tap()
    expect(match).to_have_attribute('aria-pressed', 'true')
    expect(split if crossfire else surge).to_have_attribute('aria-pressed', 'true')
    button(page, 'draft-retire').tap()
    button(page, 'retire').tap()
    expect(page.locator('.watch-comparison header')).to_contain_text('最佳航次 → 本次')
    expect(page.locator('.watch-pace-summary')).to_contain_text('／2 波更快')
    log.locator('summary').tap()
    expect(log.locator('.watch-split').first).to_contain_text('塔損')
    if session:
        page.wait_for_function("getComputedStyle(document.querySelector('.result-actions')).paddingBottom === '42px'")
    page.locator('dialog').evaluate('e => e.scrollTop = 0')
    for action in ['rematch', 'again']:
        box = button(page, action).bounding_box()
        assert box and box['height'] >= 44 and box['y'] + box['height'] <= 844 - (34 if relative else 0), (action, box)
    expect(button(page, 'retry-baseline')).to_be_visible()
    button(page, 'retry-baseline').tap()
    expect(page.locator('#hud-wave')).to_have_text('01')
    clear_wave(page, make_helm(page, relative, session), use_burst=False)
    assert cards.evaluate_all('cards => cards.map(card => card.dataset.id)') == first_draft
    button(page, 'draft-retire').tap()
    button(page, 'retire').tap()
    expect(page.locator('.watch-comparison dl')).to_contain_text('3 → 1')
    assert page.locator('dialog').evaluate('e => e.scrollWidth <= e.clientWidth + 1')
    button(page, 'again').tap()
    expect(pace).to_be_hidden()
    button(page, 'pause').tap()
    button(page, 'retire').tap()
    expect(page.locator('.watch-comparison')).to_have_count(0)
    log.locator('summary').tap()
    expect(log.locator('li')).to_have_count(1)
    expect(log.locator('li').first).to_contain_text('未清場')
    button(page, 'home').tap()
    expect(saved_tide).to_contain_text('清場 3 波')
    print(f'離線{label}、補給裝配、暫停接舵、返航及存讀通過', flush=True)


def campaign(page, relative):
    run_route(page, relative)
    log = page.locator('.watch-log')
    log.locator('summary').tap()
    expect(log.locator('li')).to_have_count(5)
    expect(log.locator('li').first).to_contain_text('第 5 波')
    expect(log.locator('li').last).to_contain_text('燈船入港')
    next_route = button(page, 'next-passage')
    expect(next_route).to_have_text('前往垂井雙星')
    expect(page.locator('.report-dock')).to_be_in_viewport(ratio=1)
    assert next_route.bounding_box()['height'] >= 48
    next_route.tap()
    expect(page.locator('#hud-wave')).to_have_text('01／5')
    expect(page.locator('.sailing-strip')).to_contain_text('垂井雙星 · 深潮 0')
    button(page, 'pause').tap()
    button(page, 'retire').tap()
    expect(page.locator('[data-page="result"]')).to_be_visible()
    assert next_route.count() == 0
    button(page, 'again').tap()
    expect(page.locator('#hud-wave')).to_have_text('01／5')
    expect(page.locator('.sailing-strip')).to_contain_text('垂井雙星 · 深潮 0')
    print('戰役五波通航、下一星域與原星域重挑通過', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--url', default='http://127.0.0.1:4173/')
    parser.add_argument('--engine', choices=['chromium', 'webkit'], default='chromium')
    parser.add_argument('--campaign', action='store_true')
    parser.add_argument('--crossfire', action='store_true')
    parser.add_argument('--guard', action='store_true', help='使用潮幕驗收無盡守夜')
    args = parser.parse_args()
    relative = args.engine == 'chromium'
    with sync_playwright() as pw:
        browser = getattr(pw, args.engine).launch(**({'channel': 'chrome'} if relative else {}))
        context = browser.new_context(viewport={'width':390, 'height':844}, device_scale_factor=2,
                                      is_mobile=True, has_touch=True)
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        session = None
        if relative:
            session = context.new_cdp_session(page)
            session.send('Emulation.setSafeAreaInsetsOverride', {'insets': {'top':44, 'bottom':34}})
        page.goto(args.url)
        page.locator('.hero').wait_for()
        page.wait_for_function('!!navigator.serviceWorker.controller')
        context.set_offline(True)
        button(page, 'settings').last.tap()
        page.locator('label:has(input[value="larger"])').tap()
        if not relative:
            page.locator('label:has(input[data-setting="control"][value="direct"])').tap()
        page.locator('.sheet-return button').tap()
        if args.campaign:
            campaign(page, relative)
        else:
            endless(page, relative, args.crossfire, args.guard, session)
        assert not errors, errors
