import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({ server:{ middlewareMode:true, hmr:false, watch:null }, appType:'custom' })
try {
  const load = name => server.ssrLoadModule('/src/'+name+'.ts')
  const { Game } = await load('game')
  const { EVOLUTIONS, daily } = await load('data')
  const { CAPTAINS, ROTATION } = await load('encounters')
  const { dailyOrders, settleOrders } = await load('daily-orders')
  const { readRecords } = await load('voyages')
  const { tideBriefing } = await load('tide-briefing')
  const save = { skin:0, talents:{}, campaign:{keeper:0}, effects:false, haptics:false }
  const sound = { play() {}, setScene() {} }
  const day = '2026-12-01'
  const make = (mode='standard', seed=19) => new Game(save, sound, mode, seed, daily(day))
  const clear = g => {
    g.budget = 0
    g.enemies.clear()
    for (let i = 0; i < 240 && g.phase === 'battle'; i++) g.step(1/60)
    assert.equal(g.phase, 'upgrade')
  }
  const ledger = readRecords({bestWatch:6,finds:{net:2}}).dailyOrders
  const perfect = { waves:5,clean:2,blocks:6,combo:10,bursts:2 }
  assert.equal(settleOrders(ledger,day,{waves:4,clean:1,blocks:5,combo:9,bursts:1}).length,0)
  assert.equal(settleOrders(ledger,day,{...perfect,waves:0,clean:1}).length,1)
  assert.deepEqual(settleOrders(ledger,day,perfect).map(o=>o.id),['waves','clean'])
  assert.deepEqual(settleOrders(ledger,day,perfect),[])
  const late = '2026-11-30'
  assert.equal(settleOrders(ledger,late,perfect).length,3)
  assert.deepEqual(readRecords({dailyOrders:{...ledger,invalid:7,'2026-01-01':8}}).dailyOrders,ledger)
  assert.equal(new Set(Array.from({length:31},(_,i)=>dailyOrders('2026-12-'+String(i+1).padStart(2,'0'))[2].id)).size,3)

  for (const recipe of EVOLUTIONS) {
    const g = make()
    assert.equal(g.trackRecipe(recipe.id),false)
    clear(g)
    assert.equal(g.trackRecipe('unknown'),false)
    const original = [...g.offers]
    assert.equal(g.trackRecipe(recipe.id),true)
    assert.ok(g.offers.some(c=>c.id===g.trackedPart))
    assert.equal(new Set(g.offers.map(c=>c.id)).size, 3)
    assert.equal(g.trackRecipe(''),true)
    assert.deepEqual(g.offers,original)
    assert.equal(g.trackRecipe(recipe.id),true)
    while (!g.lv(recipe.id)) {
      const wanted = g.trackedPart
      g.choose(g.offers.some(c=>c.id===wanted) ? wanted : g.offers[0].id)
      if (g.lv(recipe.id)) break
      clear(g)
      assert.ok(g.offers.some(c=>c.id===g.trackedPart),recipe.id)
      assert.ok(g.wave<=8)
    }
    assert.equal(g.trackRecipe(recipe.id),false)
    assert.equal(g.trackedPart,undefined)
  }
  const shopper = make()
  clear(shopper)
  const [firstRecipe, secondRecipe] = EVOLUTIONS
  shopper.trackRecipe(firstRecipe.id)
  const before = [...shopper.offers]
  const voucher = shopper.vouchers
  const family = 'field'
  const plan = shopper.supplyPlan(family)
  assert.ok(plan.length)
  assert.ok(plan.every(change => change.outgoing.id !== shopper.trackedPart))
  assert.deepEqual(shopper.offers, before)
  assert.equal(shopper.vouchers, voucher)
  assert.equal(shopper.resupply(family), true)
  assert.equal(shopper.vouchers, voucher - 1)
  for (const {slot, incoming} of plan) assert.equal(shopper.offers[slot], incoming)
  assert.equal(shopper.undoSupply(), true)
  assert.deepEqual(shopper.offers, before)
  assert.equal(shopper.vouchers, voucher)
  assert.equal(shopper.undoSupply(), false)
  assert.deepEqual(shopper.supplyPlan(family), plan)
  assert.equal(shopper.resupply(family), true)
  const purchased = [...shopper.offers]
  shopper.trackRecipe(secondRecipe.id)
  assert.deepEqual(shopper.offers, purchased)
  assert.equal(shopper.undoSupply(), true)
  assert.ok(shopper.offers.some(c=>c.id===shopper.trackedPart))
  assert.equal(shopper.resupply(family), true)
  shopper.choose(shopper.trackedPart)
  assert.equal(shopper.undoSupply(), false)
  assert.equal(shopper.vouchers, voucher - 1)
  const trialShopper = make()
  const untouched = make()
  clear(trialShopper)
  clear(untouched)
  trialShopper.trackRecipe(firstRecipe.id)
  assert.equal(trialShopper.resupply(family), true)
  assert.equal(trialShopper.undoSupply(), true)
  trialShopper.trackRecipe('')
  for (const g of [trialShopper, untouched]) {
    assert.equal(g.choose(untouched.offers[0].id), true)
    clear(g)
  }
  assert.deepEqual(trialShopper.offers, untouched.offers)
  assert.equal(trialShopper.vouchers, untouched.vouchers)
  for (const mode of ['daily','weekly','rush',{sector:0,depth:0}]) {
    const g = make(mode)
    clear(g)
    assert.equal(g.trackRecipe(EVOLUTIONS[0].id),false)
    g.wave = mode==='rush' ? 1 : 4
    const next = g.nextThreat
    const expected = mode==='rush' ? ROTATION[1] : g.trial?.boss ?? g.weather?.sector.boss ?? ROTATION[0]
    assert.equal(next.captain,expected)
    assert.ok(tideBriefing(g).includes(CAPTAINS[expected].tip))
    g.startWave()
    assert.equal(g.boss.boss,expected)
  }
  const front = make()
  front.wave = 11
  assert.ok(front.nextThreat.front)
  const predicted = front.nextThreat
  assert.ok(tideBriefing(front).includes(predicted.front.notice))
  front.startWave()
  assert.equal(predicted.bearing,Math.round(front.frontAngle * 8 / (2 * Math.PI)) % 8)
  console.log('Daily order rotation, per-day settlement, all eight tracked evolutions and threat forecasts passed')
} finally {
  await server.close()
}
