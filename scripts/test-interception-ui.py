"""Exercise battle readouts, tide actions and draft return with real touch input."""
import argparse
import json
import math
import re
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
        setup() {
          game.spawnTime = game.fireTime = 120
          const target = game.boss = game.spawn(0, 0, {x: CX + 190, y: CY})
          target.speed = 0
          target.attack = 120
          target.hp = target.max = 1000
          game.tide = 83.5
          game.hurt(60)
        },
        shoot() { game.fire(CX + 210, CY, Math.PI, 122, 4, true) },
        sweepVolley() {
          game.fire(CX + 200, CY, Math.PI, 122, 4, true)
          game.fire(CX + 223, CY - 10, Math.PI, 122, 4, true)
          game.fire(CX + 232, CY + 10, Math.PI, 122, 4, true)
        },
        bossWindup(seconds) { game.boss.attack = seconds },
        afterwave() {
          game.budget = 0
          game.enemies.clear()
          game.bullets.clear()
          game.tide = 45
          game.fire(CX + 224, CY, Math.PI, 125, 8, true)
        },
        calmField() {
          game.budget = 0
          game.enemies.clear()
          game.bullets.clear()
        },
        openingState() { return { time: game.waveTime, angle: game.targetAngle, arrows: game.riposteCount } },
        openingTarget() {
          const a = game.reinforcementAngle
          game.spawnTime = 120
          const target = game.spawn(0, -1, { x: CX + Math.cos(a) * 160, y: CY + Math.sin(a) * 160 })
          target.speed = 0
          target.attack = 120
          target.hp = target.max = 1000
        },
        vanguard() { return game.vanguardStatus },
        urgent() { game.fire(CX - 108, CY, 0, 138, 4, true) },
        laneState() { return [game.laneSwitches, game.switchTide, game.laneSwitchTime] },
        clearRelayPreview() { game.bullets.clear() },
        shootWest() { game.fire(CX - 154, CY, 0, 180, 4, true) },
        flank() { game.fire(CX - 228, CY, 0, 100, 4, true) },
        clearFlank() { for (const p of game.bullets.items) if (p.enemy && p.vx === 100) p.alive = false },
        relayTime() { return game.relay.remaining },
        waitToShift() { game.relay.remaining = 1.9 },
        forecast() { game.spawnTime = 0.8 },
        firePrimary() { game.fireTime = 0 },
        riposteHits() { return game.riposteHits },
        charge() { game.tide = 100 },
        chargeTo(tide) { game.tide = tide },
        nearRound() { game.fire(CX - 115, CY, Math.PI, 0, 4, true) },
        farRound() { game.fire(CX - 110, CY, 0, 220, 8, true) },
        lowBoss() { game.boss.hp = 180 },
        routeState() { return [game.seed, game.passage.sector, game.depth] },
        defeat() { game.hurt(10000) },
        critical() {
          game.spawnTime = 120
          game.hp = 24
          game.tide = 78
          game.hurt(4, 'shot', {x: CX - 100, y: CY})
        },
        armBurst() {
          for (let i = 0; i < 3; i++) game.intercept({ x: CX + 130, y: CY, vx: -120, vy: 0 })
          game.tide = 100
          game.boss.hp = 320
        },
        battleTime() { return game.time },
        aim() { return game.targetAngle },
        targetX() { return Math.cos(game.targetAngle) * game.targetRadius },
        reflected() { return game.weapons.counter?.damage },
        swept() { return game.counterSwept },
        breach() { return game.bossBreach },
        counterReplayOffset() {
          const frame = lastClip?.frames.find(f => f.counter && f.breach)
          return frame ? frame.time - lastClip.start + 0.04 : null
        },
        breakShield() {
          game.levels.shield = game.shield = 1
          game.hurt(10)
          game.shieldTime = 1.6
        },
        counters() { return [game.blocks, game.interceptChains, game.repairs, game.bursts] },
        relaySetup() {
          game.budget = 2
          game.spawnTime = 120
          game.enemies.clear()
          for (let i = 0; i < 2; i++) {
            const enemy = game.spawn(0, -1, {x: CX, y: CY + 175 + i * 10})
            game.damage(enemy, enemy.max)
          }
          game.tide = 65
        },
        coreX() { return game.cores[0].x - CX },
        stragglers() {
          game.budget = 0
          game.fireTime = 120
          game.enemies.clear()
          game.combo = game.comboTime = 0
          for (let i = 0; i < 4; i++) {
            const enemy = game.spawn(0, -1, {x: CX - 160 + i * 10, y: CY + 198})
            enemy.speed = 0
            enemy.attack = 120
          }
          for (const enemy of game.enemies.items.slice(0, 2)) game.damage(enemy, enemy.max)
        },
        tempoSetup() {
          game.spawnTime = 120
          game.fireTime = 0
          game.tide = 100
          game.combo = 7
          game.comboTime = game.comboWindow
          for (let i = 0; i < 4; i++) {
            const e = game.spawn(0, -1, {x: CX - 165 + i * 8, y: CY + 170})
            e.speed = 0
            e.attack = 120
          }
          game.damage(game.enemies.items[0], 1000)
          game.enemies.items[1].submerged = true
          game.fire(CX + 170, CY, Math.PI, 30, 4, true)
        },
        primaryVolleys() { return game.volley },
        pursuitSetup() {
          game.enemies.clear()
          game.bullets.clear()
          game.spawned = 1
          game.budget = 2
          game.spawnTime = 1.35
          game.roamingEntryAngle = 0
          game.fireTime = 120
          game.tide = 45
        },
        pursuitLead() {
          const lead = game.pursuitTarget
          game.spawnTime = 120
          lead.x = CX + 166
          lead.y = CY
          lead.speed = 0
          lead.hp = 1
          game.fireTime = 0
        },
        wardSetup() {
          game.bullets.clear()
          game.shield = 0
          game.hp = game.maxHp
          game.tide = 55
          game.fire(CX - 110, CY, 0, 105, 8, true)
        },
        replaceWardWithRepair() {
          game.hp -= 10
          game.tide = 100
          hud(true)
        },
        wardResult() { return game.watchWard },
        finishWave() {
          game.budget = 0
          game.enemies.clear()
          game.tide = 40
        }
      }
    `
  }
}]})
"""


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def play_lane_switch(browser, url, relative):
    context = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                                  has_touch=True, is_mobile=True, service_workers='block')
    page = context.new_page()
    if relative:
        context.new_cdp_session(page).send('Emulation.setSafeAreaInsetsOverride',
                                          {'insets': {'top': 44, 'bottom': 34}})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    profile = {'runs': 1, 'control': 'relative' if relative else 'direct', 'hand': 'left',
               'typeSize': 'larger', 'colorAssist': True, 'quietLight': True}
    page.add_init_script(f'localStorage.setItem({json.dumps(KEY)}, {json.dumps(json.dumps(profile))})')
    page.goto(url)
    page.locator('[data-action=start]').first.tap()
    page.locator('#rejoin-signal').wait_for(state='hidden')
    page.evaluate('interceptionFixture.setup(); interceptionFixture.chargeTo(40)')
    move = make_helm(page, relative)
    move(124, 0)
    page.evaluate('interceptionFixture.shoot()')
    strip = page.locator('.intercept-strip')
    expect(strip.locator('span')).to_contain_text('換線')
    page.locator('[data-action=pause]').tap()
    held = page.evaluate('interceptionFixture.laneState()[2]')
    page.wait_for_timeout(450)
    assert page.evaluate('interceptionFixture.laneState()[2]') == held
    page.locator('[data-action=resume]').tap()
    page.locator('#rejoin-signal').wait_for(state='hidden')
    page.evaluate("""() => {
        const ctx = CanvasRenderingContext2D.prototype
        const lineTo = ctx.lineTo
        ctx.lineTo = function(x, y) {
            if (x === 11 && y === 6) window.sawSwitchLane = true
            return lineTo.call(this, x, y)
        }
        const arc = ctx.arc
        ctx.arc = function(x, y, r, ...args) {
            if (x === 0 && y === 0 && r === 11 && this.strokeStyle === '#ffb3cc') window.sawUrgent = true
            return arc.call(this, x, y, r, ...args)
        }
        interceptionFixture.flank()
    }""")
    page.wait_for_function('window.sawSwitchLane')
    move(-124, 0)
    page.wait_for_function('interceptionFixture.laneState()[0] === 1')
    assert page.evaluate('interceptionFixture.laneState()[1]') == 4
    expect(strip.locator('span')).to_have_text('下發反潮')
    assert strip.evaluate('e => e.scrollWidth <= e.clientWidth')
    page.evaluate('interceptionFixture.urgent()')
    page.wait_for_function('window.sawUrgent')
    move(-72, 0)
    expect(page.locator('#intercept-count')).to_have_text('0／3')
    assert page.evaluate('interceptionFixture.laneState()[0]') == 1
    expect(page.locator('#hud-hp')).to_have_text('52 / 100')
    page.locator('[data-action=pause]').tap()
    page.locator('[data-action=retire]').tap()
    page.locator('.watch-log summary').tap()
    expect(page.locator('.watch-log')).to_contain_text('換線攔截 1 次 · ＋4% 潮汐')
    assert not errors, errors
    context.close()


def play_drag_speeds(browser, url):
    context = browser.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    page = context.new_page()
    profile = json.dumps({'runs': 1, 'muted': True, 'control': 'relative'})
    page.add_init_script(f'if (!localStorage.getItem("{KEY}")) localStorage.setItem("{KEY}", {json.dumps(profile)})')
    session = context.new_cdp_session(page)
    for name, speed in [('steady', 1.05), ('standard', 1.35), ('swift', 1.75)]:
        page.goto(url)
        page.locator('[data-action=settings]').first.tap()
        if name == 'steady':
            expect(page.locator('[data-setting=dragSpeed][value=standard]')).to_be_checked()
        page.locator(f'label:has([data-setting=dragSpeed][value={name}])').tap()
        page.wait_for_function('([key, name]) => JSON.parse(localStorage.getItem(key)).dragSpeed === name',
                               arg=[KEY, name])
        page.reload()
        page.locator('[data-action=start]').first.tap()
        arena = page.locator('#arena').bounding_box()
        scale = min(arena['width'] / 400, arena['height'] / 620)
        x, y = arena['x'] + arena['width'] / 2, arena['y'] + arena['height'] * .68
        before = page.evaluate('interceptionFixture.targetX()')
        for kind, points in [('touchStart', [{'x': x, 'y': y}]),
                             ('touchMove', [{'x': x - 32, 'y': y}]), ('touchEnd', [])]:
            session.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': points})
        after = page.evaluate('interceptionFixture.targetX()')
        assert abs((before - after) * scale - 32 * speed) < 1, (name, before, after)
    context.close()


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
    page.locator('[data-action=settings]').first.tap()
    toggle = page.locator('[data-setting=doubleTap]')
    expect(toggle).to_be_checked()
    page.get_by_text('雙點戰場施放技能', exact=True).tap()
    expect(toggle).not_to_be_checked()
    page.wait_for_function('k => JSON.parse(localStorage.getItem(k)).doubleTap === false', arg=KEY)
    page.reload()
    page.locator('[data-action=start]').first.tap()
    page.evaluate('interceptionFixture.setup()')
    repair, burst = page.locator('#repair-tide'), page.locator('#burst')
    count, clock = page.locator('#intercept-count'), page.locator('#intercept-clock')
    hp = page.locator('#hud-hp')
    expect(hp).to_have_text('52 / 100')
    captain = page.locator('.captain-readout')
    expect(captain.locator('.captain-line strong')).to_have_text('旋幕水母 · 旋幕')
    expect(captain.get_by_role('meter')).to_have_attribute('aria-valuenow', '100')
    expect(captain.locator('.captain-meter em')).to_be_hidden()
    assert captain.evaluate('e => e.scrollWidth <= e.clientWidth')
    page.evaluate('interceptionFixture.bossWindup(0.7)')
    expect(captain.locator('.captain-cue')).to_have_text('旋彈展開 · 優先接直射彈')
    page.evaluate('interceptionFixture.bossWindup(120)')
    expect(repair).to_be_disabled()
    boxes = [page.locator('.pause-pad').bounding_box(), burst.bounding_box(), repair.bounding_box()]
    for box in boxes:
        assert box['height'] >= 44 and box['width'] >= 44
        assert box['x'] >= 0 and box['x'] + box['width'] <= 390
        assert box['y'] > 422 and box['y'] + box['height'] <= (810 if relative else 844)
    assert (boxes[0]['x'] > boxes[2]['x']) == relative
    move = make_helm(page, relative)
    move(124, 0)
    page.evaluate("""() => {
        const prototype = CanvasRenderingContext2D.prototype
        const lineTo = prototype.lineTo
        prototype.lineTo = function(x, y) {
            if (x === -1 && y === -2) {
                window.sawFlankChevron = true
                prototype.lineTo = lineTo
            }
            return lineTo.call(this, x, y)
        }
        interceptionFixture.flank()
        interceptionFixture.shoot()
    }""")
    page.wait_for_function('window.sawFlankChevron === true')
    if screens and relative:
        page.screenshot(path=str(screens / 'intercept-bearing.png'))
    page.evaluate('interceptionFixture.clearFlank()')
    expect(count).to_have_text('1／3')
    expect(clock).to_contain_text('折潮箭')
    meter = page.locator('.intercept-meter')
    assert 0 < meter.evaluate('e=>e.value') <= 4
    page.locator('[data-action=pause]').tap()
    expect(page.locator('.pause-captain')).to_contain_text('優先攔截直指燈塔的光彈')
    frozen = clock.text_content()
    frozen_meter = meter.evaluate('e=>e.value')
    page.wait_for_timeout(1100)
    assert clock.text_content() == frozen
    assert meter.evaluate('e=>e.value') == frozen_meter
    page.locator('[data-action=resume]').tap()
    expect(count).to_have_text('0／3', timeout=6000)
    expect(clock).not_to_contain_text('折潮箭')
    for progress in ['1／3', '2／3', '0／3']:
        if progress == '0／3':
            expect(page.locator('.intercept-strip > span')).to_have_text('下發反潮')
            page.evaluate("""() => {
                const ctx = CanvasRenderingContext2D.prototype
                const arc = ctx.arc
                ctx.arc = function(x,y,r,start,end) {
                    if (r === 176 && this.getLineDash().length === 2) window.sawCounterForecast = true
                    return arc.call(this,x,y,r,start,end)
                }
                const stroke = ctx.stroke
                ctx.stroke = function(...args) {
                    if (this.strokeStyle === '#8effdf' && this.lineWidth === 1.5) window.sawSweep = true
                    return stroke.apply(this, args)
                }
                const clock = document.querySelector('#intercept-clock')
                new MutationObserver(() => {
                    if (clock.textContent.startsWith('反潮掃彈')) window.sweepReadout = clock.textContent
                }).observe(clock, {childList: true})
            }""")
        page.evaluate('interceptionFixture.sweepVolley()' if progress == '0／3' else 'interceptionFixture.shoot()')
        if progress == '0／3':
            page.wait_for_function('window.sawCounterForecast === true')
            page.wait_for_function('window.sawSweep === true')
            if screens and relative:
                page.screenshot(path=str(screens / 'counter-forecast.png'))
        expect(count).to_have_text(progress)
        if progress == '0／3':
            assert page.evaluate('interceptionFixture.swept()') == 2
            expect(page.locator('#surge-seal')).to_be_visible()
            expect(burst).to_contain_text('潮印爆發')
            expect(repair).to_contain_text('潮印回護')
            assert page.evaluate('window.sweepReadout') == '反潮掃彈 2 發'
            assert clock.evaluate('e => e.scrollWidth <= e.clientWidth')
        if progress == '2／3':
            expect(clock).to_contain_text('折潮箭 ×2 · 先')
    page.evaluate('interceptionFixture.shoot()')
    expect(count).to_have_text('1／3')
    reserve = page.locator('#tide-reserve')
    expect(reserve).to_be_visible()
    assert page.locator('.intercept-strip').evaluate('e=>e.scrollWidth <= e.clientWidth')
    stored = float(reserve.text_content().split('＋')[1].rstrip('%'))
    assert page.evaluate('interceptionFixture.reflected()') == 22
    expect(captain.locator('.captain-breach')).to_contain_text('破綻 ＋25%')
    expect(captain.locator('.captain-breach')).to_contain_text('集火')
    assert 0 < captain.get_by_role('progressbar').evaluate('e => e.value') <= 3
    page.evaluate('interceptionFixture.firePrimary()')
    page.wait_for_function('interceptionFixture.riposteHits() === 1')
    page.locator('[data-action=pause]').tap()
    breach = page.evaluate('interceptionFixture.breach()')
    assert breach > 0
    page.wait_for_timeout(400)
    assert page.evaluate('interceptionFixture.breach()') == breach
    frozen_time = page.evaluate('interceptionFixture.battleTime()')
    frozen_aim = page.evaluate('interceptionFixture.aim()')
    page.locator('[data-action=resume]').tap()
    expect(page.locator('#rejoin-signal')).to_be_visible()
    expect(burst).to_be_disabled()
    move(20, 100)
    assert page.evaluate('interceptionFixture.aim()') != frozen_aim
    assert page.evaluate('interceptionFixture.battleTime()') == frozen_time
    expect(repair).to_be_enabled()
    expect(burst).to_be_enabled()
    page.evaluate('interceptionFixture.nearRound()')
    expect(page.locator('#burst-tip')).to_have_text('破潮 · 首領 −40%')
    expect(captain.locator('.captain-clearance')).to_have_text('爆發 · 消 1 發敵彈')
    assert abs(float(captain.locator('.captain-meter em').evaluate('e => e.style.left').strip('%')) - 40) < 0.01
    expect(page.locator('#repair-tip')).to_have_text('＋28 · 清彈 1')
    assert page.locator('.thumb-bar').evaluate('e=>e.scrollWidth <= e.clientWidth')
    if screens and relative:
        page.screenshot(path=str(screens / 'tide-choice.png'))
    repair.tap()
    expect(page.locator('#surge-seal')).to_be_hidden()
    page.evaluate('interceptionFixture.farRound()')
    expect(hp).to_have_text('80 / 100')
    expect(reserve).to_be_hidden()
    expect(page.locator('#hud-tide')).to_have_text(f'{int(stored)}%')
    expect(burst).to_be_disabled()
    expect(repair).to_be_disabled()
    expect(page.locator('#repair-tip')).to_contain_text('擋 1 發')
    expect(page.locator('#repair-tip')).not_to_contain_text('擋 1 發')
    expect(hp).to_have_text('80 / 100')
    page.evaluate('interceptionFixture.charge()')
    expect(burst).to_be_enabled()
    page.evaluate('interceptionFixture.lowBoss()')
    expect(page.locator('#burst-tip')).to_have_text('可擊破首領')
    expect(captain.locator('.captain-line strong')).to_have_text('旋幕水母 · 逆潮')
    expect(captain.locator('.captain-cue')).to_have_text('滿潮 · 爆發可擊破')
    expect(captain.locator('.captain-meter')).to_have_class('captain-meter finish')
    arena = page.locator('#arena').bounding_box()
    point = (arena['x'] + 180, arena['y'] + arena['height'] * .7)
    page.touchscreen.tap(*point)
    page.touchscreen.tap(*point)
    expect(burst).to_be_enabled()
    burst.tap()
    expect(burst).to_be_disabled()
    expect(captain.locator('.captain-line strong')).to_have_text('首領擊破')
    expect(captain.locator('.captain-cue')).to_contain_text('仍有增援')
    expect(captain.get_by_role('meter')).to_be_hidden()
    assert page.evaluate('interceptionFixture.counters()') == [5, 1, 1, 1]
    page.locator('[data-action=pause]').tap()
    page.locator('[data-action=retire]').tap()
    expect(page.locator('.report-chips')).to_contain_text('三連攔 1')
    expect(page.locator('.report-chips')).to_contain_text('精準攔截 5')
    expect(page.locator('.awards-report')).to_contain_text('迎潮一步')
    expect(page.locator('.report-chips')).to_contain_text('回護 1')
    page.locator('.watch-log summary').tap()
    expect(page.locator('.watch-log')).to_contain_text('回護擋彈 1 發')
    expect(page.locator('.watch-log')).to_contain_text('反潮掃彈 2 發')
    expect(page.locator('.watch-log')).to_contain_text('潮印回護 1 次')
    offset = page.evaluate('interceptionFixture.counterReplayOffset()')
    assert offset is not None and offset > 0
    page.locator('[data-action=report-clip]').tap()
    page.evaluate("""() => {
        const ctx = document.querySelector('.clip-dock').parentElement.querySelector('canvas').getContext('2d')
        const fillText = ctx.fillText
        const stroke = ctx.stroke
        ctx.fillText = function(label, ...args) {
            if (label.includes('破綻')) window.sawReplayClock = true
            return fillText.call(this, label, ...args)
        }
        ctx.stroke = function(...args) {
            if (this.strokeStyle === '#ffe2a6') window.sawReplayCounter = true
            return stroke.apply(this, args)
        }
    }""")
    page.locator('.clip-dock input').fill(str(offset))
    page.wait_for_function('window.sawReplayClock && window.sawReplayCounter')
    page.reload()
    page.locator('[data-action=book][data-id=career]').tap()
    page.locator('.last-report summary').tap()
    expect(page.locator('.last-report')).to_contain_text('三連攔 1')
    expect(page.locator('.last-report')).to_contain_text('精準攔截 5')
    record = page.evaluate('k => JSON.parse(localStorage.getItem(k)).journal', KEY)
    assert record['precisionBlocks'] == 5 and record['awards'].count('precision-5') == 1
    expect(page.locator('.last-report')).to_contain_text('回護 1')
    expect(page.locator('.last-report')).to_contain_text('攔彈反潮')
    page.locator('[data-action=back]').last.tap()
    page.locator('[data-action=settings]').first.tap()
    expect(toggle).not_to_be_checked()
    page.get_by_text('雙點戰場施放技能', exact=True).tap()
    expect(toggle).to_be_checked()
    page.wait_for_function('k => JSON.parse(localStorage.getItem(k)).doubleTap === true', arg=KEY)
    page.reload()
    page.locator('[data-action=start]').first.tap()
    page.evaluate('interceptionFixture.charge()')
    expect(burst).to_be_enabled()
    page.touchscreen.tap(*point)
    page.touchscreen.tap(*point)
    expect(burst).to_be_disabled()
    assert page.evaluate('interceptionFixture.counters()')[3] == 1
    assert not errors, errors
    context.close()


def play_draft(browser, url, screens, chromium):
    context = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                                  has_touch=True, is_mobile=True, service_workers='block')
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    if chromium:
        context.new_cdp_session(page).send('Emulation.setSafeAreaInsetsOverride',
                                          {'insets': {'top': 44, 'bottom': 34}})
    page.add_init_script(f"localStorage.setItem({json.dumps(KEY)}, JSON.stringify({{runs:1,typeSize:'larger'}}))")
    page.goto(url)
    page.locator('[data-action=start]').first.tap()
    page.evaluate('interceptionFixture.breakShield()')
    shield = page.locator('.shield-readout')
    expect(shield).to_contain_text('護盾 0')
    expect(shield).to_contain_text('秒回充')
    expect(shield).to_contain_text('護盾 1', timeout=3500)
    expect(shield).to_contain_text('已充滿')
    assert page.locator('.arena-head').evaluate('e=>e.scrollWidth <= e.clientWidth')
    assert page.locator('#hud-hp').evaluate('e=>{const r=new Range(); r.selectNodeContents(e); return r.getClientRects().length === 1}')
    page.evaluate('interceptionFixture.stragglers()')
    expect(page.locator('#field-remaining')).to_have_text('殘敵 2 · 西南方 · 往該側靠近')
    expect(page.locator('#field-chain')).to_contain_text('掃尾')
    make_helm(page, chromium)(-69, 98)
    expect(page.locator('#field-remaining')).to_have_text('殘敵 2 · 西南方 · 射程內')
    if screens and chromium:
        page.screenshot(path=str(screens / 'shield-and-straggler.png'))
    chain = page.locator('#field-chain')
    expect(chain).to_contain_text('×2／8 超頻')
    progress = chain.locator('progress')
    assert 0 < progress.evaluate('e=>e.value') <= 100
    page.locator('[data-action=pause]').tap()
    frozen = progress.evaluate('e=>e.value')
    page.wait_for_timeout(500)
    assert progress.evaluate('e=>e.value') == frozen
    page.locator('[data-action=resume]').tap()
    expect(chain).to_have_class('expiring', timeout=4000)
    expect(chain).to_be_hidden(timeout=1500)
    page.evaluate('interceptionFixture.finishWave()')
    expect(page.locator('.clean-outcome')).to_contain_text('18%')
    page.locator('.card-slot').first.tap()
    page.locator('[data-action="launch-wave"]').tap()
    expect(page.locator('#field-remaining')).to_contain_text('增援')
    page.evaluate('interceptionFixture.finishWave()')
    expect(page.locator('.clean-outcome')).to_have_text('無損蓄潮 ＋18%')
    expect(page.locator('#hud-tide')).to_have_text('58%')
    draft = page.locator('[data-action=draft-retire]')
    cards = page.locator('.card-slot')
    assert cards.locator('.draft-preview').count() == cards.count() == 3
    assert all(cards.locator('.draft-preview').all_text_contents())
    cards.last.scroll_into_view_if_needed()
    expect(cards.last).to_be_in_viewport(ratio=0.9)
    offers = cards.evaluate_all('xs=>xs.map(e=>e.dataset.id)')
    if screens:
        page.screenshot(path=str(screens / ('draft-chrome.png' if chromium else 'draft-webkit.png')), animations='disabled')
    draft.scroll_into_view_if_needed()
    expect(draft).to_be_in_viewport(ratio=1)
    box = draft.bounding_box()
    # Scroll offsets at DPR 2 can place the button on a fractional CSS pixel.
    assert box['height'] >= 44 and box['y'] > 422 and box['y'] + box['height'] <= (810 if chromium else 844) + 1, box
    assert page.locator('dialog').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    draft.tap()
    page.get_by_role('button', name='繼續選卡').tap()
    assert cards.evaluate_all('xs=>xs.map(e=>e.dataset.id)') == offers
    draft.tap()
    page.get_by_role('button', name='確認結算並返航').tap()
    expect(page.locator('.report-chips')).to_contain_text('無損蓄潮 ＋18%')
    record = page.evaluate('k=>JSON.parse(localStorage.getItem(k)).journal.last', KEY)
    assert record['waves'] == 2 and record['picks'] == 1 and record['cleanTide'] == 18
    assert not errors, errors
    context.close()


def play_tempo(browser, url, chromium):
    context = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                                  has_touch=True, is_mobile=True)
    page = context.new_page()
    if chromium:
        context.new_cdp_session(page).send('Emulation.setSafeAreaInsetsOverride',
                                          {'insets': {'top': 44, 'bottom': 34}})
    profile = {'runs': 1, 'typeSize': 'larger', 'control': 'relative' if chromium else 'direct'}
    page.add_init_script(f'localStorage.setItem({json.dumps(KEY)}, {json.dumps(json.dumps(profile))})')
    page.goto(url)
    page.locator('[data-action=start]').first.tap()
    page.evaluate('interceptionFixture.tempoSetup()')
    expect(page.locator('#field-chain b')).to_have_text('×8／16 超頻')
    expect(page.locator('#overdrive-clock')).to_contain_text('超頻')
    expect(page.locator('#field-chain progress')).to_be_visible()
    assert page.locator('.field-readouts').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    assert page.evaluate('interceptionFixture.primaryVolleys()') == 0
    expect(page.locator('#burst-tip')).to_have_text('清 3 敵 · 1 彈')
    make_helm(page, chromium)(-85, 95)
    page.wait_for_function('interceptionFixture.primaryVolleys() > 0')
    page.locator('#burst').tap()
    expect(page.locator('#hud-tide')).to_have_text('18%')
    context.close()


def play_relay(browser, url, relative, screens):
    context = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                                  has_touch=True, is_mobile=True)
    page = context.new_page()
    profile = {'runs': 1, 'typeSize': 'larger', 'hand': 'right' if relative else 'left',
               'control': 'relative' if relative else 'direct'}
    page.add_init_script(f'localStorage.setItem({json.dumps(KEY)}, {json.dumps(json.dumps(profile))})')
    page.goto(url)
    page.locator('[data-action=start]').first.tap()
    page.evaluate('interceptionFixture.forecast()')
    expect(page.locator('#field-remaining')).to_contain_text('秒')
    assert page.locator('.field-readouts').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    page.evaluate('interceptionFixture.relaySetup()')
    expect(page.locator('#field-chain')).to_contain_text('接力')
    move = make_helm(page, relative)
    move(124, 0)
    page.wait_for_function('interceptionFixture.coreX() > 118')
    relay = page.locator('#relay')
    page.evaluate('interceptionFixture.shoot()')
    expect(relay.locator('small')).to_contain_text('預接 1 發')
    assert relay.evaluate('e=>e.scrollWidth <= e.clientWidth+1')
    if screens and relative:
        page.screenshot(path=str(screens / 'relay-preview.png'))
    page.evaluate('interceptionFixture.clearRelayPreview()')
    relay.tap()
    expect(relay).to_be_disabled()
    expect(page.locator('#hud-tide')).to_have_text('35%')
    move(-100, 0)
    page.wait_for_function('interceptionFixture.coreX() < -70')
    page.evaluate("""() => {
        const arc = CanvasRenderingContext2D.prototype.arc
        CanvasRenderingContext2D.prototype.arc = function(x,y,r,start,end) {
            if (x === 0 && y === 0 && r === 12 && this.strokeStyle === '#a5c9ff') window.sawRelayCoverage = true
            return arc.call(this,x,y,r,start,end)
        }
    }""")
    page.evaluate('interceptionFixture.shoot()')
    page.wait_for_function('window.sawRelayCoverage === true')
    expect(page.locator('#relay-tip')).to_contain_text('2 發')
    expect(page.locator('#intercept-count')).to_have_text('0／3')
    expect(page.locator('#hud-tide')).to_have_text('35%')
    expect(relay).to_contain_text('移燈續亮')
    assert relay.bounding_box()['height'] >= 44
    page.evaluate('interceptionFixture.waitToShift()')
    expect(page.locator('#relay-tip')).to_contain_text('2→4 秒')
    page.evaluate('interceptionFixture.flank()')
    expect(page.locator('#relay-tip')).to_have_text('預接 1 發 · 4 秒')
    assert relay.evaluate('e=>e.scrollWidth <= e.clientWidth+1')
    page.evaluate('interceptionFixture.clearFlank()')
    relay.tap()
    expect(relay).to_contain_text('留燈已移')
    expect(page.locator('#relay-tip')).to_contain_text('2 發')
    expect(relay).to_be_disabled()
    assert page.evaluate('interceptionFixture.relayTime()') > 2
    move(110, 0)
    page.wait_for_function('interceptionFixture.coreX() > 70')
    page.evaluate('interceptionFixture.shootWest()')
    expect(page.locator('#relay-tip')).to_contain_text('1 發')
    expect(page.locator('#hud-tide')).to_have_text('35%')
    if screens and relative:
        page.screenshot(path=str(screens / 'relay-shift.png'))
    page.evaluate('interceptionFixture.shootWest()')
    expect(relay).to_contain_text('滿燈')
    expect(page.locator('#relay-tip')).to_have_text('回潮 ＋12%')
    expect(page.locator('#hud-tide')).to_have_text('47%')
    expect(page.locator('#intercept-clock')).to_contain_text('折潮箭')
    expect(page.locator('.intercept-strip > span')).to_contain_text('合防')
    move(145, 0)
    page.wait_for_function('interceptionFixture.coreX() > 132')
    page.evaluate('interceptionFixture.shoot()')
    expect(page.locator('#intercept-clock')).to_have_text('雙線合防 · 超頻')
    expect(page.locator('#overdrive-clock')).to_contain_text('超頻')
    page.evaluate('interceptionFixture.finishWave()')
    summary = page.locator('.draft-debrief')
    expect(page.locator('.card-slot').first).to_be_in_viewport(ratio=1)
    summary.locator('summary').tap()
    expect(summary).to_contain_text('留燈攔 3 發')
    expect(summary).to_contain_text('滿燈回潮 ＋12%')
    expect(summary).to_contain_text('滿燈裝填折潮箭')
    expect(summary).to_contain_text('雙線合防')
    page.locator('[data-action=recipes]').tap()
    page.locator('.sheet-return button').tap()
    expect(summary).to_have_attribute('open', '')
    page.locator('[data-action=draft-retire]').tap()
    page.locator('[data-action=retire]').tap()
    dock = page.locator('.report-dock')
    expect(dock).to_be_in_viewport(ratio=1)
    assert dock.locator('[data-action=again]').bounding_box()['height'] >= 48
    report = page.locator('.watch-log')
    report.locator('summary').tap()
    expect(report.locator('li').first).to_contain_text('滿燈回潮 ＋12%')
    expect(report.locator('li').first).to_contain_text('雙線合防')
    expect(dock).to_be_in_viewport(ratio=1)
    context.close()


def play_afterwave(browser, url, screen=None):
    context = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                                  has_touch=True, is_mobile=True)
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    profile = {'runs': 1, 'typeSize': 'larger', 'control': 'direct', 'hand': 'left'}
    page.add_init_script(f'localStorage.setItem({json.dumps(KEY)}, {json.dumps(json.dumps(profile))})')
    page.goto(url)
    page.locator('[data-action=start]').first.tap()
    steer = make_helm(page)
    opening = page.locator('#rejoin-signal')
    expect(opening).to_be_hidden()
    steer(0, -100)
    page.wait_for_timeout(320)
    page.evaluate('interceptionFixture.afterwave()')
    notice = page.locator('#field-remaining')
    expect(notice).to_have_text(re.compile(r'^餘彈 1 · 東方 · \d\.\d 秒$'), timeout=900)
    expect(notice).to_be_in_viewport(ratio=1)
    pace = page.locator('#field-pace')
    expect(pace).to_have_text(re.compile(r'^清敵 \d+\.\d 秒$'))
    expect(pace).to_be_in_viewport(ratio=1)
    clear_time = pace.inner_text()
    steer(145, 0)
    page.wait_for_timeout(120)
    expect(pace).to_have_text(clear_time)
    expect(page.locator('dialog')).to_have_attribute('data-page', 'upgrade')
    debrief = page.locator('.draft-debrief')
    debrief.locator('summary').tap()
    recap = debrief.locator('.draft-afterwave')
    expect(recap).to_contain_text('收尾攔彈 1 發 · 收尾餘潮 ＋4% · 留箭接戰 ×1')
    expect(page.locator('#draft-forecast')).to_contain_text('開場折潮箭 ×1')
    expect(recap).to_have_css('margin-left', '12px')
    if screen:
        page.locator('#toast.shown').wait_for(state='hidden')
        page.screenshot(path=str(screen), animations='disabled')
    page.locator('[data-action=choose]').first.tap()
    page.locator('[data-action=launch-wave]').tap()
    expect(opening).to_have_text(re.compile(r'[東南西北]+方來潮 · (拖曳迎擊|先手炮就緒)'))
    expect(opening).to_be_in_viewport(ratio=1)
    expect(page.locator('#intercept-clock')).to_contain_text('折潮箭')
    assert page.evaluate('interceptionFixture.openingState()').get('time') == 0
    directions = ['東', '東南', '南', '西南', '西', '西北', '北', '東北']
    aim = directions.index(opening.inner_text().split('方')[0]) * math.pi / 4
    page.evaluate("""() => {
        const fill = CanvasRenderingContext2D.prototype.fillRect
        CanvasRenderingContext2D.prototype.fillRect = function(x,y,w,h) {
            if (x === -17 && y === -14 && h === 3 && this.fillStyle === '#ffd283') {
                if (w === 34) window.sawArmedBearing = true
                else if (w > 0) window.sawBearingCountdown = true
            }
            return fill.call(this,x,y,w,h)
        }
    }""")
    steer(125 * math.cos(aim), 125 * math.sin(aim))
    aimed = page.evaluate('interceptionFixture.openingState()')
    assert aimed['time'] == 0 and aimed['arrows'] == 1
    assert math.cos(aimed['angle'] - aim) > .99, aimed
    expect(opening).to_contain_text('先手炮就緒')
    page.wait_for_function('window.sawArmedBearing === true')
    steer(-125 * math.cos(aim), -125 * math.sin(aim))
    aimed = page.evaluate('interceptionFixture.openingState()')
    assert math.cos(aimed['angle'] - aim) < -.9, aimed
    expect(opening).to_contain_text('先手炮就緒')
    page.locator('[data-action=pause]').tap()
    assert page.evaluate('interceptionFixture.openingState()') == aimed
    assert opening.is_hidden()
    paused_progress = float(opening.evaluate("el => el.style.getPropertyValue('--aim-progress')"))
    page.wait_for_timeout(400)
    page.locator('[data-action=resume]').tap()
    expect(opening).to_contain_text('先手炮就緒')
    resumed_progress = float(opening.evaluate("el => el.style.getPropertyValue('--aim-progress')"))
    assert 0 < resumed_progress <= paused_progress
    expect(opening).to_be_hidden()
    expect(page.locator('#field-opening')).to_contain_text('先手炮 · '+directions[round(aim*4/math.pi)]+'方')
    page.wait_for_function('window.sawBearingCountdown === true')
    steer(125 * math.cos(aim), 125 * math.sin(aim))
    page.evaluate('interceptionFixture.openingTarget()')
    page.wait_for_function("interceptionFixture.vanguard() === 'fired'")
    page.locator('[data-action=pause]').tap()
    page.locator('dialog [data-action=retire]').tap()
    log = page.locator('.watch-log')
    log.locator('summary').tap()
    expect(log).to_contain_text('收尾餘潮 ＋4%')
    expect(log).to_contain_text('留箭接戰 ×1')
    expect(log).to_contain_text('已打出先手炮')

    page.locator('[data-action=home]').tap()
    page.locator('[data-action=map]').first.tap()
    page.locator('[data-action=sector][data-id="0"]').tap()
    page.locator('[data-action=campaign-start]').tap()
    expect(page.locator('#rejoin-signal')).to_be_visible()
    expect(page.locator('#rejoin-signal')).to_be_hidden()
    page.evaluate('interceptionFixture.calmField()')
    expect(notice).to_have_text('清場 · 燈船靠港中', timeout=900)
    signal = page.locator('#pilot-signal')
    bearings = ['東', '東南', '南', '西南', '西', '西北', '北', '東北']
    for stage, radius in [('meet', 118), ('guide', 88)]:
        expect(signal).to_have_attribute('data-stage', stage, timeout=1400)
        bearing = re.search(r'([東南西北]+)方', signal.inner_text())[1]
        angle = bearings.index(bearing) * math.pi / 4
        steer(radius * math.cos(angle), radius * math.sin(angle))
    expect(page.locator('dialog')).to_have_attribute('data-page', 'upgrade')
    debrief.locator('summary').tap()
    expect(debrief).to_contain_text('清場後護送入港')
    assert not errors, errors
    context.close()


def play_reserve(browser, url):
    context = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                                  has_touch=True, is_mobile=True)
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    profile = {'runs': 1, 'typeSize': 'larger'}
    page.add_init_script(f'localStorage.setItem({json.dumps(KEY)}, {json.dumps(json.dumps(profile))})')
    page.goto(url)
    page.locator('[data-action=start]').first.tap()
    page.evaluate('interceptionFixture.finishWave()')
    readiness = page.locator('.draft-readiness > div').filter(has=page.get_by_text('潮汐', exact=True))
    expect(readiness).to_contain_text('40%')
    buttons = page.locator('.reserve-card')
    selector = buttons.first
    held = selector.get_attribute('data-id')
    name = page.locator(f'.card-slot[data-id="{held}"] strong').text_content()
    selector.scroll_into_view_if_needed()
    size = selector.bounding_box()
    assert size['height'] >= 44 and size['width'] >= 44
    selector.tap()
    expect(page.locator('.draft-reserve-status')).to_contain_text(name)
    buttons.nth(1).tap()
    expect(selector).to_have_attribute('aria-pressed', 'false')
    buttons.nth(1).tap()
    expect(page.locator('.reserve-card[aria-pressed=true]')).to_have_count(0)
    selector.tap()
    launch = page.locator('#draft-launch')
    expect(launch).to_be_disabled()
    card = page.locator(f'.card-slot:not([data-id="{held}"])').first
    card.tap()
    expect(launch).to_be_enabled()
    expect(page.locator('#draft-plan')).to_contain_text('保留' + name)
    expect(page.locator('#hud-wave')).to_have_text('01')
    opening = page.locator('.opening-brief')
    opening.locator('summary').tap()
    opening.locator('[data-id="guard"]').tap()
    expect(page.locator('#draft-forecast')).to_contain_text('潮幕 · 潮汐 20%')
    opening.locator('[data-id="guard"]').tap()
    expect(page.locator('#draft-forecast')).to_contain_text('潮汐 40%')
    page.evaluate('interceptionFixture.charge()')
    opening.locator('[data-id="guard"]').tap()
    expect(page.locator('#draft-forecast')).to_contain_text('爆發待補 20%')
    opening.locator('[data-id="guard"]').tap()
    expect(page.locator('#draft-forecast')).not_to_contain_text('爆發待補')
    page.locator('[data-action=recipes]').tap()
    page.locator('.sheet-return button').tap()
    expect(selector).to_have_attribute('aria-pressed', 'true')
    expect(card).to_have_attribute('aria-pressed', 'true')
    box = launch.bounding_box()
    assert box['height'] >= 44 and box['y'] >= 422 and box['y'] + box['height'] <= 845, box
    launch.tap()
    expect(page.locator('.draft-readiness')).to_be_hidden()
    page.evaluate('interceptionFixture.finishWave()')
    held_card = page.locator(f'.card-slot[data-id="{held}"]')
    expect(held_card).to_have_count(1)
    expect(held_card).to_contain_text('上波保留')
    assert page.locator('dialog').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    held_card.tap()
    page.locator('[data-action="launch-wave"]').tap()
    expect(page.locator('.draft-readiness')).to_be_hidden()
    assert not errors, errors
    context.close()


def play_breach_retry(browser, url, screen=None):
    context = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                                  has_touch=True, is_mobile=True, service_workers='block')
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    profile = json.dumps({'runs': 1, 'typeSize': 'larger', 'quietLight': True, 'muted': True})
    page.add_init_script(f'localStorage.setItem({json.dumps(KEY)}, {json.dumps(profile)})')
    page.goto(url)
    page.locator('[data-action=map]').first.tap()
    page.locator('[data-action=campaign-start]').tap()
    before = page.evaluate('interceptionFixture.routeState()')

    # Send a real pointer down followed by a release with no intervening move event.
    page.evaluate("""() => {
        document.querySelector('#arena').addEventListener('pointerdown', event => {
            window.releaseAt = () => event.target.dispatchEvent(new PointerEvent('pointerup', {
                pointerId: event.pointerId, clientX: event.clientX + 65, clientY: event.clientY
            }))
        }, {once: true})
    }""")
    arena = page.locator('#arena').bounding_box()
    page.mouse.move(arena['x'] + 150, arena['y'] + arena['height'] * .7)
    page.mouse.down()
    angle = page.evaluate('interceptionFixture.aim()')
    page.evaluate('window.releaseAt()')
    page.mouse.up()
    assert page.evaluate('interceptionFixture.aim()') != angle

    page.evaluate('interceptionFixture.setup(); interceptionFixture.armBurst(); interceptionFixture.chargeTo(96)')
    expect(page.locator('#burst-tip')).to_have_text('破綻中 · 差 4%')
    expect(page.locator('#burst')).to_be_disabled()
    page.evaluate('interceptionFixture.charge()')
    expect(page.locator('#burst-tip')).to_have_text('破潮 · 可擊破')
    page.locator('#burst').tap()
    page.evaluate('interceptionFixture.defeat()')
    expect(page.locator('.next-watch')).to_contain_text('破綻 1 · 破潮爆發 1')
    log = page.locator('.watch-log')
    log.locator('summary').tap()
    expect(log).to_contain_text('反潮破綻 1 次 · 破潮爆發 1 次')
    before_drill = page.evaluate('localStorage.getItem(' + json.dumps(KEY) + ')')
    page.locator('[data-action=report-drill]').tap()
    expect(page.locator('#dialog-title')).to_have_text('反潮斬殺')
    page.locator('[data-drill=exit]').tap()
    expect(log).to_have_attribute('open', '')
    expect(page.locator('[data-action=report-drill]')).to_be_focused()
    assert page.evaluate('localStorage.getItem(' + json.dumps(KEY) + ')') == before_drill
    page.locator('[data-action=report-moment]').tap()
    expect(page.locator('#dialog-title')).to_have_text('破潮爆發')
    review = page.locator('[data-review]')
    box = review.bounding_box()
    assert box['height'] >= 44 and box['y'] + box['height'] <= 844
    if screen:
        page.screenshot(path=str(screen))
    page.locator('[data-rate]').tap()
    expect(page.locator('[data-rate]')).to_have_text('原速 ×1')
    review.tap()
    expect(page.locator('[data-rate]')).to_have_text('慢速 ×0.5')
    page.locator('[data-clip-switch]').tap()
    expect(page.locator('#dialog-title')).to_have_text('精彩回放')
    page.locator('.clip-dock [data-action=back]').tap()
    expect(log).to_have_attribute('open', '')
    reopened = context.new_page()
    reopened.goto(url)
    reopened.locator('.voyage-entry').tap()
    reopened.locator('[data-action=boards]').tap()
    reopened.locator('[data-action=latest-clip]').tap()
    reopened.locator('[data-clip-switch]').tap()
    expect(reopened.locator('#dialog-title')).to_have_text('破潮爆發')
    reopened.close()
    retry = page.get_by_role('button', name='重挑同一來潮', exact=True)
    box = retry.bounding_box()
    assert box['height'] >= 44 and 0 <= box['y'] <= 844 - box['height']
    retry.tap()
    assert page.evaluate('interceptionFixture.routeState()') == before
    page.evaluate('interceptionFixture.critical()')
    repair = page.locator('#repair-tide')
    expect(page.locator('.hull')).to_contain_text('塔身告急')
    assert page.locator('#hud-wave').evaluate(
        'el => el.getBoundingClientRect().height <= parseFloat(getComputedStyle(el).lineHeight) + 1')
    expect(repair).to_contain_text('還差 2%')
    expect(repair).to_be_disabled()
    page.evaluate('interceptionFixture.chargeTo(85)')
    expect(repair).to_have_class('emergency-ready')
    assert repair.bounding_box()['height'] >= 44
    if screen:
        page.screenshot(path=str(screen.with_name('rescue-' + screen.name)))
    repair.tap()
    expect(page.locator('.hull')).to_contain_text('燈塔耐久')
    expect(repair).to_contain_text('擋 1 發')
    expect(page.locator('#hud-tide')).to_have_text('5%')
    page.evaluate('interceptionFixture.defeat()')
    expect(page.locator('.watch-comparison')).to_contain_text('精準攔截')
    log.locator('summary').tap()
    expect(log).to_contain_text('敵彈 −3')
    expect(log).to_contain_text('已用緊急回護')
    assert not errors, errors
    context.close()


def play_watch_tactics(browser, url, relative, screens=None):
    context = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                                  has_touch=True, is_mobile=True)
    page = context.new_page()
    session = context.new_cdp_session(page) if relative else None
    if session:
        session.send('Emulation.setSafeAreaInsetsOverride', {'insets': {'top': 44, 'bottom': 34}})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    profile = {'runs': 1, 'typeSize': 'larger', 'hand': 'left', 'quietLight': True,
               'control': 'relative' if relative else 'direct'}
    page.add_init_script(f'localStorage.setItem({json.dumps(KEY)}, {json.dumps(json.dumps(profile))})')
    page.goto(url)
    page.locator('[data-action=start]').first.tap()
    expect(page.locator('#rejoin-signal')).to_be_hidden()
    move = make_helm(page, relative, session)
    page.evaluate('interceptionFixture.pursuitSetup()')
    forecast = page.locator('#field-remaining')
    expect(forecast).to_contain_text('東方')
    move(145, 0)
    expect(forecast).to_contain_text('截鋒就緒')
    expect(forecast).to_contain_text('擊破先鋒')
    page.evaluate('interceptionFixture.pursuitLead()')
    expect(forecast).to_contain_text('截鋒成功 · 蓄潮 ＋8%')
    assert page.locator('.field-readouts').evaluate('e => e.scrollWidth <= e.clientWidth + 1')
    page.evaluate('interceptionFixture.wardSetup()')
    repair = page.locator('#repair-tide')
    expect(repair).to_contain_text('預護')
    expect(repair).to_contain_text('西方 · 耗25%')
    box = repair.bounding_box()
    assert box['height'] >= 44 and box['width'] >= 44 and box['y'] + box['height'] <= 844, box
    if session:
        point = {'x': box['x'] + box['width'] / 2, 'y': box['y'] + box['height'] / 2}
        session.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [point]})
        page.evaluate('interceptionFixture.replaceWardWithRepair()')
        expect(repair).to_have_attribute('data-action', 'repair-tide')
        session.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        expect(page.locator('#hud-tide')).to_have_text('100%')
        page.evaluate('interceptionFixture.wardSetup()')
        expect(repair).to_have_attribute('data-action', 'watch-ward')
    repair.tap()
    expect(page.locator('#hud-tide')).to_have_text('30%')
    page.wait_for_function("interceptionFixture.wardResult() === 'blocked'")
    page.evaluate('interceptionFixture.finishWave()')
    summary = page.locator('.draft-debrief')
    summary.locator('summary').tap()
    expect(summary).to_contain_text('截鋒成功 · 回潮 ＋8%')
    expect(summary).to_contain_text('預護擋下 1 發')
    if screens:
        page.screenshot(path=str(screens / ('watch-tactics-chrome.png' if relative else 'watch-tactics-webkit.png')))
    page.locator('[data-action=draft-retire]').tap()
    page.locator('[data-action=retire]').tap()
    log = page.locator('.watch-log')
    log.locator('summary').tap()
    expect(log).to_contain_text('預護擋下 1 發')
    expect(log).to_contain_text('截鋒成功 · 回潮 ＋8%')
    assert not errors, errors
    context.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--engine', choices=['chromium', 'webkit', 'both'], default='both')
    parser.add_argument('--screens', type=Path)
    parser.add_argument('--afterwave-only', action='store_true')
    parser.add_argument('--lane-only', action='store_true')
    parser.add_argument('--relay-only', action='store_true')
    parser.add_argument('--watch-tactics-only', action='store_true')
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
                        if args.watch_tactics_only or not (args.relay_only or args.afterwave_only or args.lane_only):
                            play_watch_tactics(browser, f'http://127.0.0.1:{server.server_port}/', engine == 'chromium', args.screens)
                            print(engine, '390×844 pursuit, ward touch and reports passed', flush=True)
                            if args.watch_tactics_only:
                                continue
                        if args.relay_only:
                            play_relay(browser, f'http://127.0.0.1:{server.server_port}/', engine == 'chromium', args.screens)
                            print(engine, '390×844 relay forecasting, touch, arrow and reports passed', flush=True)
                            continue
                        if not args.afterwave_only:
                            play_lane_switch(browser, f'http://127.0.0.1:{server.server_port}/', engine == 'chromium')
                            print(engine, '390×844 lane swap, urgent catch, pause and report passed', flush=True)
                        if args.lane_only:
                            continue
                        screen = args.screens / f'highlight-{engine}.png' if args.screens else None
                        play_afterwave(browser, f'http://127.0.0.1:{server.server_port}/',
                                       args.screens / f'afterwave-{engine}.png' if args.screens else None)
                        print(engine, '390×844 afterwave warning, touch precision, reserve report and pilot arrival passed', flush=True)
                        if args.afterwave_only:
                            continue
                        play_breach_retry(browser, f'http://127.0.0.1:{server.server_port}/', screen)
                        print(engine, '390×844 breach, highlight playback and persistence, report, retry and steering passed', flush=True)
                        if engine == 'chromium':
                            play_drag_speeds(browser, f'http://127.0.0.1:{server.server_port}/')
                            print(engine, '390×844 legacy default, drag speed, touch displacement and reload passed', flush=True)
                        play(browser, f'http://127.0.0.1:{server.server_port}/', engine == 'chromium', args.screens)
                        print(engine, '390×844 touch interception, sweep forecast and report, expiry, repair and burst passed', flush=True)
                        play_draft(browser, f'http://127.0.0.1:{server.server_port}/', args.screens, engine == 'chromium')
                        play_tempo(browser, f'http://127.0.0.1:{server.server_port}/', engine == 'chromium')
                        print(engine, '390x844 ready volley, overdrive HUD and burst refund passed', flush=True)
                        play_relay(browser, f'http://127.0.0.1:{server.server_port}/', engine == 'chromium', args.screens)
                        print(engine, '390×844 forecast, relay shift and catches, combo relay and draft return passed', flush=True)
                        play_reserve(browser, f'http://127.0.0.1:{server.server_port}/')
                        print(engine, '390×844 departure readout, reserve selection, return and equip passed', flush=True)
                    finally:
                        browser.close()
            finally:
                server.shutdown()
