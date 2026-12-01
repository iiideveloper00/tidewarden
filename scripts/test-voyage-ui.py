"""Play the release through its touch controls. The pilot follows the drawn boss sprite."""
import argparse
import math
import time
from playwright.sync_api import sync_playwright

KEY = "tidewarden.harbor.v1"
WATCH_BOSS = """
const originalDraw = CanvasRenderingContext2D.prototype.drawImage;
CanvasRenderingContext2D.prototype.drawImage = function(...args) {
  if (this.canvas.id === 'arena' && args.length===9 && args[7]>59 && args[7]<65) {
    const p = new DOMPoint(args[5]+args[7]/2,args[6]+args[8]/2).matrixTransform(this.getTransform());
    const r = this.canvas.getBoundingClientRect();
    window.seenBoss = [r.x+p.x*r.width/this.canvas.width,r.y+p.y*r.height/this.canvas.height,performance.now()];
  }
  return originalDraw.apply(this,args);
}
"""


def check(browser, url):
    context = browser.new_context(viewport={"width":390,"height":844}, has_touch=True, is_mobile=True, device_scale_factor=2)
    context.add_init_script(WATCH_BOSS)
    page = context.new_page()
    context.new_cdp_session(page).send('Emulation.setSafeAreaInsetsOverride', {'insets':{'top':44,'bottom':34}})
    page.set_default_timeout(6500)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url)
    page.evaluate("k=>localStorage.setItem(k,JSON.stringify({runs:7,dust:34,muted:true,control:'direct',quietLight:true,typeSize:'larger'}))", KEY)
    page.reload()

    def tap(action, selector=""):
        scope = page.locator("dialog[open]") if page.locator("dialog[open]").count() else page
        scope.locator('[data-action="'+action+'"]'+selector+':visible').first.tap()

    def special(mode):
        tap('special')
        tap('special', '[data-id="'+mode+'"]')
        box = page.locator('[data-action="special-start"]').bounding_box()
        assert box['height'] >= 44 and box['x'] >= 0 and box['x']+box['width'] <= 390.1
        assert page.locator('dialog').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        tap('special-start')

    def profile():
        return page.evaluate('k=>JSON.parse(localStorage.getItem(k))', KEY)

    def test_clip(source):
        tap(source)
        for selector in ['[data-playback]','.clip-dock input']:
            box=page.locator(selector).bounding_box()
            assert box['height']>=44 and 44<=box['y'] and box['y']+box['height']<=810.1, (selector,box)
        page.locator('[data-playback]').tap()
        page.locator('[data-rate]').tap()
        seek=page.locator('.clip-dock input')
        assert 9.999<float(seek.get_attribute('max'))<10.001
        seek.fill('4.5')
        at=page.locator('.clip-dock output').text_content()
        assert at.startswith('4.5'), at
        page.locator('[data-playback]').tap()
        page.wait_for_timeout(420)
        assert page.locator('.clip-dock output').text_content()!=at
        tap('back')

    def fight(mode):
        special(mode)
        begin=time.monotonic()
        box=page.locator('#arena').bounding_box()
        while time.monotonic()-begin<220:
            open_page=page.locator('dialog').get_attribute('data-page') if page.locator('dialog[open]').count() else ''
            if open_page=='result':
                break
            if open_page=='upgrade':
                cards=page.locator('[data-action="choose"]').evaluate_all('es=>es.map(e=>e.dataset.id)')
                pick=next((c for c in ['core','split','drone','power','tempo','mass','repair','blast'] if c in cards),cards[0])
                tap('choose', '[data-id="'+pick+'"]')
                page.locator('[data-action="launch-wave"]').tap()
                continue
            if page.locator('#burst').is_enabled():
                tap('burst')
            boss=page.evaluate("window.seenBoss?.[2]>performance.now()-200 ? window.seenBoss : null")
            angle=(time.monotonic()-begin)*1.6
            x,y=boss[:2] if boss else [box['x']+box['width']/2+98*math.cos(angle),box['y']+box['height']/2+98*math.sin(angle)]
            if not page.locator('dialog[open]').count():
                page.touchscreen.tap(round(x),round(y))
            page.wait_for_timeout(90)
        title=page.locator('#dialog-title').text_content()
        picks=profile()['journal']['last']['picks']
        assert (title,picks)==(('八席全破',7) if mode=='rush' else ('試煉通關',4)), (mode,title,picks,errors)
        result=profile()['records']['boards']
        print(mode,title,picks,result.get('rush',[{}])[0].get('ms'),flush=True)
        test_clip('report-clip')
        tap('boards')
        assert page.locator('.ranking li').count()==1
        tap('back')
        assert page.locator('#dialog-title').text_content()==title
        tap('home')

    special('zen')
    arrival=profile()
    tap('burst')
    assert page.locator('#burst').is_disabled()
    page.touchscreen.tap(140,340)
    page.wait_for_timeout(10400)
    tap('pause')
    tap('settings')
    assert page.locator('#score-select').input_value()=='stillwater'
    tap('back')
    tap('retire')
    page.locator('dialog[data-page="result"]').wait_for()
    assert profile()['runs']==arrival['runs'] and profile()['dust']==arrival['dust']
    before=profile()['records']
    test_clip('report-clip')
    assert before==profile()['records']
    tap('home')
    page.evaluate('navigator.serviceWorker.ready')
    page.wait_for_function('!!navigator.serviceWorker.controller')
    context.set_offline(True)
    page.reload()
    tap('special')
    tap('boards')
    test_clip('latest-clip')
    tap('back')
    tap('back')
    print('禪模式、回放拖曳與慢速、離線重開讀取航跡通過',flush=True)
    fight('rush')
    fight('weekly')
    assert not errors, errors
    context.close()
    desktop=browser.new_page(viewport={'width':1280,'height':900})
    desktop.goto(url)
    frame=desktop.frame_locator('.phone-bezel iframe')
    frame.locator('[data-action="special"]').click()
    assert 'phone=0' in desktop.locator('iframe').get_attribute('src')
    assert frame.locator('[data-action="special-start"]').is_visible()
    desktop.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--url',default='http://127.0.0.1:4173/')
    parser.add_argument('--channel',default='chrome')
    args=parser.parse_args()
    with sync_playwright() as p:
        browser=p.chromium.launch(channel=args.channel)
        try:
            check(browser,args.url)
        finally:
            browser.close()
