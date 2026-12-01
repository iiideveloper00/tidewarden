import { random } from './calendar'
import { type Report } from './journal'
import type { Sprites } from './sprites'
import { stopwatch } from './voyages'

export interface CardVoyage {
  report: Report
  place: string
  outcome: string
  keeper: string
  date: string
  serial: number
  seed: number
  skin: number
  accent: string
  lights?: number
  rushMs?: number
}

// Draw in print coordinates. The preview and exported file share the same pixels.
export function drawVoyageCard(canvas: HTMLCanvasElement, v: CardVoyage, sprites: Sprites) {
  canvas.width = 1080
  canvas.height = 1350
  const c = canvas.getContext('2d')!
  c.scale(2,2)
  const rng = random(v.seed)
  const { report: r, accent } = v
  const ink = '#142f39', paper = '#eee8d7', gold = '#ffda92'
  function type(value: string, x: number, y: number, size: number, color: string, weight = 600, width = 470, mono = false) {
    c.fillStyle = color
    c.font = weight + ' ' + size + 'px ' + (mono ? 'Consolas, monospace, ' : '') + '"PingFang TC","Microsoft JhengHei",system-ui,sans-serif'
    c.fillText(value,x,y,width)
  }
  const gradient = c.createLinearGradient(0,40,200,416)
  gradient.addColorStop(0,'#091727')
  gradient.addColorStop(.57,'#173b4b')
  gradient.addColorStop(1,accent)
  c.fillStyle = gradient
  c.fillRect(0,0,540,675)
  for (let i=0; i<270; i++) {
    const x = rng()*540, y = rng()*318, s = .4 + rng()*1.25
    c.globalAlpha = .25 + rng()*.62
    c.fillStyle = i%7 ? '#d6e9df' : gold
    c.fillRect(x,y,s,s)
    if (i%29===0) { c.fillRect(x-3,y,7,1); c.fillRect(x,y-3,1,7) }
  }
  c.globalAlpha = 1
  c.strokeStyle = '#c3e8d944'
  for (const radius of [59,74,125]) {
    c.beginPath()
    c.arc(412,169,radius,0,Math.PI*2)
    c.stroke()
  }
  for (let i=0;i<60;i++) {
    const a = Math.PI*i/30, l = i%5===0 ? 7 : 3
    c.beginPath()
    c.moveTo(412+Math.cos(a)*74,169+Math.sin(a)*74)
    c.lineTo(412+Math.cos(a)*(74+l),169+Math.sin(a)*(74+l))
    c.stroke()
  }
  c.fillStyle = gold
  c.beginPath()
  c.arc(412,169,36,0,Math.PI*2)
  c.fill()
  c.save()
  c.clip()
  c.strokeStyle = '#af805b66'
  for (let i=0;i<19;i++) {
    const y = 135+i*4
    c.beginPath(); c.moveTo(372,y); c.lineTo(394+rng()*42,y); c.stroke()
  }
  c.restore()
  // Jagged headlands and individually engraved wave crests.
  for (let layer=0;layer<4;layer++) {
    const y = 288+layer*18
    c.fillStyle = ['#396271','#284957','#1c3946','#102d39'][layer]
    c.beginPath(); c.moveTo(0,408)
    for (let x=0;x<=550;x+=7) c.lineTo(x,y+13*Math.sin(x*.023+layer)+9*Math.cos(x*.052-layer)-rng()*5)
    c.lineTo(550,410); c.closePath(); c.fill()
    c.fillStyle = '#b6e3da65'
    for (let i=0;i<75;i++) {
      const x=rng()*540, yy=y+18+rng()*16
      c.fillRect(x,yy,2+rng()*12,.8)
    }
  }
  const ray = c.createLinearGradient(120,0,393,0)
  ray.addColorStop(0,'#ffe5ad00'); ray.addColorStop(1,'#ffe29c91')
  c.fillStyle = ray
  c.beginPath(); c.moveTo(396,223); c.lineTo(112,173); c.lineTo(112,212); c.closePath(); c.fill()
  sprites.draw(c,'tower',397,269,155)
  sprites.draw(c,'core'+v.skin,459,238,34,-.2)
  type('星 潮 守 夜 人',32,52,21,'#f4f4e7',750)
  c.textAlign = 'right'
  type('T I D E W A R D E N',508,49,12,'#ceddd6',600,200,true)
  c.textAlign = 'left'
  c.fillStyle = '#c4ddd77a'; c.fillRect(32,69,476,1)
  type(v.place,32,119,20,'#daeee3',650,320)
  type(v.lights!==undefined ? '拾起漂燈' : v.rushMs!==undefined ? '完賽時間' : '抵達波次',34,174,16,gold)
  type(v.rushMs!==undefined ? stopwatch(v.rushMs) : String(v.lights ?? r.wave).padStart(2,'0'),25,282,v.rushMs!==undefined ? 66 : 118,'#fff2c9',800,274,true)
  type(v.outcome,34,320,26,'#f3f2dc',750)
  c.fillStyle = ink; c.fillRect(0,368,540,307)
  c.fillStyle = paper; c.fillRect(0,378,540,243)
  for (let x=0;x<540;x+=8) {
    c.beginPath(); c.moveTo(x,378); c.lineTo(x+4,374); c.lineTo(x+8,378); c.fill()
  }
  for(let i=0;i<4200;i++){
    c.fillStyle = i%2 ? '#42341a0a' : '#fffdf766'
    c.fillRect(rng()*540,379+rng()*241,1,1)
  }
  type('航 行 戰 報',32,419,20,ink,750)
  c.textAlign='right'
  type(v.date.replaceAll('-','.'),508,417,15,'#475b5b',600,170,true)
  c.textAlign='left'
  c.fillStyle='#8a998e'; c.fillRect(32,434,476,1)
  const time = Math.floor(r.time/60)+'′ '+String(Math.floor(r.time)%60).padStart(2,'0')+'″'
  const metrics = v.lights!==undefined ? [['停留時間',time],['拾燈數',v.lights+' 盞'],['航行曲目','水面拾燈']] : [
    ['擊破暗潮',r.kills.toLocaleString('zh-TW')],['最高連擊','×'+r.combo],['本局星塵','+'+r.dust],
    ['守夜時間',time],['首領擊破',String(r.bosses)],['星潮爆發',String(r.bursts)],
  ]
  metrics.forEach(([name,value],i)=>{
    const x=32+(i%3)*164, y=462+Math.floor(i/3)*80
    type(name,x,y,15,'#4a5d59',600)
    type(value,x,y+34,31,ink,750,145,true)
  })
  c.strokeStyle='#a4aa995f'
  c.beginPath(); c.moveTo(32,512); c.lineTo(508,512); c.stroke()
  type('守夜人  /  '+v.keeper,32,652,16,'#d7e5d9',600,255)
  c.textAlign='right'
  type('航次  '+String(v.serial).padStart(4,'0'),508,652,15,gold,600,175,true)
  c.textAlign='left'
  c.strokeStyle='#e1e6cb68'; c.strokeRect(10.5,10.5,519,654)
  canvas.setAttribute('aria-label', v.outcome+'，'+v.place+'，'+metrics.map(m=>m.join(' ')).join('，'))
}

export function cardFile(canvas: HTMLCanvasElement, v: CardVoyage): Promise<File> {
  return new Promise((resolve,reject) => canvas.toBlob(blob => {
    if (!blob) { reject(new Error('PNG')); return }
    resolve(new File([blob], '星潮守夜人-'+v.date+'-航次'+v.serial+'.png', { type:'image/png' }))
  }, 'image/png'))
}

export function downloadCard(file: File) {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
}
