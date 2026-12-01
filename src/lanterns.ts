import { CX, CY, d2, type Point } from './space'

const colors = ['#ffda9a','#a5ebd7','#c9c1ff']
export function lantern(c: CanvasRenderingContext2D, x: number, y: number, hue: number, phase: number) {
  c.save()
  c.translate(x,y)
  c.rotate(Math.sin(phase)*.15)
  c.fillStyle = colors[hue]
  c.globalAlpha *= .12
  c.beginPath(); c.arc(0,0,14,0,Math.PI*2); c.fill()
  c.globalAlpha /= .12
  c.strokeStyle = colors[hue]; c.lineWidth = 1.1
  c.beginPath(); c.moveTo(-6,-3); c.quadraticCurveTo(-4,9,0,8); c.quadraticCurveTo(5,8,6,-3)
  c.quadraticCurveTo(0,-9,-6,-3); c.stroke()
  c.fillRect(-3,-2,6,4); c.fillRect(-1,7,2,4)
  c.restore()
}
export class LanternSea {
  readonly lights: { angle:number; radius:number; hue:number; x:number; y:number; age:number; id:number }[] = []
  count = 0
  call = 0
  cooldown = 0
  glow = 0
  glowX = CX
  glowY = CY
  private next = 0
  private serial = 0
  constructor(private rng: () => number) {
    for (let i=0;i<5;i++) this.add()
  }
  private add() {
    const angle = this.rng()*Math.PI*2, radius = 64+this.rng()*84
    this.lights.push({angle,radius,hue:this.serial%3,id:++this.serial,age:0,
      x:CX+Math.cos(angle)*radius,y:CY+Math.sin(angle)*radius})
  }
  summon() {
    if (this.cooldown > 0) return false
    this.cooldown = 4
    this.call = 2.4
    return true
  }
  step(dt:number, core:Point) {
    const before = this.count
    this.glow = Math.max(0,this.glow-dt)
    this.call = Math.max(0,this.call-dt)
    this.cooldown = Math.max(0,this.cooldown-dt)
    if ((this.next -= dt) <= 0) {
      if (this.lights.length < 10) this.add()
      this.next = 1.9
    }
    for (let i=this.lights.length-1;i>=0;i--) {
      const l = this.lights[i]
      l.age += dt
      l.angle += dt*(l.hue===1 ? -.095 : .078)
      const r = l.radius + Math.sin(l.age*.65+l.id)*9
      const near = d2(l,core) < 88**2 && this.call > 0
      const tx = near ? core.x : CX+Math.cos(l.angle)*r
      const ty = near ? core.y : CY+Math.sin(l.angle)*r
      l.x += (tx-l.x)*Math.min(1,dt*(near ? 3.2 : 1.5))
      l.y += (ty-l.y)*Math.min(1,dt*(near ? 3.2 : 1.5))
      const caught = d2(l,core)<20**2
      if (caught) this.count++
      if (caught || l.age>=32) this.lights.splice(i,1)
    }
    if (this.count===before) return false
    this.glow=.8
    this.glowX=core.x
    this.glowY=core.y
    return true
  }
}
