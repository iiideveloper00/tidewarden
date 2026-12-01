"""Exercise the actual artwork, touch settings and WebGL fallback in a temporary release."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
import tempfile
import threading

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BUILD = """
import {build} from 'vite'
await build({logLevel:'error',build:{outDir:process.argv[1],emptyOutDir:false},plugins:[{
  name:'art-test',enforce:'pre',transform(source,id) {
    if (!id.endsWith('/src/main.ts')) return
    return source + `\nimport {Watchtower,towerKit} from './watchtower'
      import {Seascape} from './seascape'
      import {creatureIndex} from './creature-art'
      import {CARDS, EVOLUTIONS} from './data'
      window.artTest={cards:[...CARDS,...EVOLUTIONS],Watchtower,towerKit,Seascape,sprites,creatureIndex,VoyageRecorder,playClip,get game(){return game},get paint(){return paint}}`
  }
}]})
"""
GALLERY = """
() => {
  const {sprites,Watchtower,towerKit,Seascape,creatureIndex}=window.artTest
  const canvas=document.createElement('canvas')
  canvas.width=400; canvas.height=620
  const c=canvas.getContext('2d',{willReadFrequently:true})
  function sample(draw,x,y,w,h) {
    c.clearRect(0,0,400,620)
    draw()
    const pixels=c.getImageData(x,y,w,h).data
    let hash=2166136261,energy=0
    for(let i=0;i<pixels.length;i+=4) {
      hash=Math.imul(hash^(pixels[i]+(pixels[i+1]<<8)+(pixels[i+2]<<16)),16777619)
      energy+=(pixels[i]+pixels[i+1]+pixels[i+2])*pixels[i+3]/255
    }
    return [hash,energy]
  }
  for(const key of creatureIndex.keys()) {
    const body=(pose,exposure)=>sample(()=>sprites.draw(c,key,32,32,64,0,-1,0,pose,exposure),0,0,64,64)
    const poses=new Set(Array.from({length:8},(_,i)=>body(i,0)[0]))
    if(poses.size!==8 || !(body(0,2)[1]>body(0,1)[1] && body(0,1)[1]>body(0,0)[1])) throw Error(key)
    const whole=body(3,0)[1]
    let fragments=0
    for(let part=0;part<4;part++)
      fragments+=sample(()=>sprites.draw(c,key,16,16,32,0,part,0,3),0,0,32,32)[1]
    // Separate readbacks can round the premultiplied edge pixels differently.
    if(Math.abs(whole-fragments)>whole*.001) throw Error(key+' fracture '+whole+' / '+fragments)
  }
  const kit=towerKit({armor:5,guard:2,focus:5,cadence:5,lens:2},1)
  if(kit.hull!==2 || kit.lens!==3 || kit.keeper!==1) throw Error('tower kit')
  const towerStamp=(tower,mask=0,time=0,quiet=false)=>
    sample(()=>tower.draw(c,mask,time,0,quiet),145,260,110,110)[0]
  const tower=new Watchtower(sprites,kit)
  const fittings=new Set([towerStamp(tower)])
  for(let i=0;i<8;i++) fittings.add(towerStamp(tower,1<<i))
  if(fittings.size!==9 || towerStamp(tower,255)===towerStamp(tower,128)) throw Error('fittings')
  if(towerStamp(tower,0,.4)===towerStamp(tower) || towerStamp(tower,0,1,true)!==towerStamp(tower)) throw Error('keeper motion')
  const looks=new Set([0,1,2,3].map(i=>towerStamp(new Watchtower(sprites,{...kit,keeper:i}))))
  if(looks.size!==4) throw Error('four keepers')
  const skies=new Set()
  for(let id=0;id<5;id++) {
    const sky=new Seascape(41,id)
    const stamp=(t,x,tier)=>sample(()=>sky.draw(c,0,0,t,x,2,tier),0,0,400,620)[0]
    skies.add(stamp(0,0,1))
    if(stamp(2,0,1)===stamp(2,5,1) || stamp(0,0,1)===stamp(7,0,1) ||
       stamp(0,0,0)!==stamp(7,5,0)) throw Error('parallax '+id)
  }
  if(skies.size!==5) throw Error('sectors')
}
"""


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def play(browser, url, deny_gl):
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                              has_touch=True, is_mobile=True, service_workers="block")
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    if deny_gl:
        page.add_init_script("""const get=HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext=function(type,...args) {
            if(type==='webgl'){window.denied=true;return null} return get.call(this,type,...args)
          }""")
    ctx.new_cdp_session(page).send("Emulation.setSafeAreaInsetsOverride", {"insets":{"top":44,"bottom":34}})
    page.goto(url)
    page.wait_for_function("!!window.artTest")
    page.evaluate("""localStorage.setItem('tidewarden.harbor.v1',JSON.stringify({
      runs:3,dust:71,muted:true,typeSize:'larger',campaign:{clears:[1,1,1,1,1],keeper:3}
    }))""")
    page.reload()
    page.wait_for_function("!!window.artTest")
    if not deny_gl:
        page.evaluate(GALLERY)
    def tap(action):
        scope = page.locator('dialog[open]') if page.locator('dialog[open]').count() else page
        scope.locator('[data-action="'+action+'"]:visible').first.tap()

    tap('start')
    page.locator('#arena').wait_for()
    assert page.evaluate("artTest.game.save.quality==='auto' && artTest.game.save.campaign.keeper===3")
    if not deny_gl:
        page.evaluate("""() => {
          const {game,VoyageRecorder,playClip,sprites}=artTest
          const e=game.spawn(2,-1,{x:90,y:230})
          e.age=.7
          game.damage(e,.01)
          game.equip('storm')
          const clip=new VoyageRecorder().finish(game), f=clip.frames[0], slot=f.ids.indexOf(e.id)
          if(clip.kit.keeper!==3 || f.evolutionMask!==8 || slot<0 || (f.looks[slot]>>3)!==2)
            throw Error('航跡遺漏配裝或受擊姿態')
          game.damage(e,e.max+1)
          if(!game.shards.items.some(s=>s.sprite==='shell' && s.pose===(f.looks[slot]&7)))
            throw Error('擊破姿態與航跡不符')
          const host=document.createElement('div')
          host.innerHTML='<canvas width="400" height="620"></canvas><input type="range"><output></output><button data-playback></button><button data-rate></button><span class="clip-stats"></span>'
          playClip(host,clip,sprites,false)()
          delete clip.kit
          for(const sample of clip.frames) {delete sample.looks;delete sample.evolutionMask;delete sample.sector}
          playClip(host,clip,sprites,false)()
          if(!host.querySelector('.clip-stats').textContent.includes('耐久')) throw Error('舊航跡無法播放')
        }""")
    tap('pause')
    tap('settings')
    for quality, cap in [('low',1), ('balanced',1.5), ('auto',2)]:
        radio=page.locator('[data-setting="quality"][value="'+quality+'"]')
        radio.scroll_into_view_if_needed()
        assert radio.bounding_box()['height'] >= 44
        radio.tap()
        page.wait_for_function("q=>JSON.parse(localStorage.getItem('tidewarden.harbor.v1')).quality===q",arg=quality)
        assert page.evaluate("cap=>artTest.paint.canvas.width<=390*cap",cap)
    tap('back')
    tap('resume')
    # Present a known healthy frame history without depending on the host GPU's scheduling.
    page.evaluate("""() => {
      const {game,paint}=artTest;
      for(let i=0;i<1000;i++) game.quality.observe(16.67,2,10);
      game.time+=.1;paint.draw()
    }""")
    if deny_gl:
        assert page.evaluate("window.denied && !document.querySelector('.arena-bloom:where(:not([hidden]))')")
    else:
        result=page.evaluate("""() => {
          const {game,paint}=artTest, layer=document.querySelector('.arena-bloom')
          if(!layer) return '裝置使用 Canvas2D'
          const gl=layer.getContext('webgl')
          game.time+=.1;paint.draw()
          const pixels=new Uint8Array(layer.width*layer.height*4)
          gl.readPixels(0,0,layer.width,layer.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
          if(!pixels.some((v,i)=>i%4===3 && v>30)) throw Error('blank bloom')
          if(document.elementFromPoint(190,400)!==paint.canvas) throw Error('overlay catches touches')
          gl.getExtension('WEBGL_lose_context').loseContext()
          return 'WebGL 柔光有輸出，已模擬繪圖環境中斷'
        }""")
        print(result,flush=True)
    page.wait_for_function("!document.querySelector('.arena-bloom:not([hidden])')")
    before=page.evaluate('artTest.game.time')
    page.touchscreen.tap(145,300)
    page.wait_for_function('t=>artTest.game.time>t+.15',arg=before)
    tap('pause')
    tap('settings')
    page.locator('[data-setting="quality"][value="low"]').check()
    page.wait_for_function("JSON.parse(localStorage.getItem('tidewarden.harbor.v1')).quality==='low'")
    page.reload()
    tap('settings')
    assert page.locator('[data-setting="quality"][value="low"]').is_checked()
    assert page.evaluate("JSON.parse(localStorage.getItem('tidewarden.harbor.v1')).dust>=71")
    if not deny_gl:
        tap('back')
        tap('start')
        # A test-only supply stop presents every card. Selection still goes through the touch UI and Game.choose.
        ids = page.evaluate("artTest.cards.map(c => c.id)")
        for index, card_id in enumerate(ids):
            level = page.evaluate("""([id,slot]) => {
              const {game,cards} = artTest, card = cards.find(c=>c.id===id);
              if (card.base) {
                game.levels[card.base] = 5;
                game.levels[card.partner] = Math.max(1,game.lv(card.partner));
              }
              game.waveEnd();
              game.offers = game.offers.filter(c=>c.id!==id).slice(0,2);
              game.offers.splice(slot,0,card);
              return game.lv(id);
            }""", [card_id, index % 3])
            button = page.locator(f'[data-action="choose"][data-id="{card_id}"]')
            button.tap()
            page.locator('[data-action="launch-wave"]').tap()
            page.wait_for_function("([id,lv]) => artTest.game.lv(id) === lv+1 && artTest.game.phase === 'battle'",
                                   arg=[card_id, level])
        print('24 張基礎卡與 8 張進化卡逐張觸控裝配通過', flush=True)
    assert not errors,errors
    ctx.close()


if __name__ == "__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument('--channel',default='chrome')
    args=parser.parse_args()
    with tempfile.TemporaryDirectory() as out:
        subprocess.run(['node','--input-type=module','-e',BUILD,out],cwd=ROOT,check=True)
        server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=out))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as p:
                b=p.chromium.launch(channel=args.channel)
                for deny in (False,True):
                    play(b,f'http://127.0.0.1:{server.server_port}/',deny)
                b.close()
        finally:
            server.shutdown()
            server.server_close()
    print('五區視差、二十種暗潮姿態與受擊、破片、八件進化、四名守夜人、畫質存讀與降級通過')
