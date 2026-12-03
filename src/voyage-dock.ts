import { CAPTAINS, ROTATION } from './encounters'
import { dateKey, random } from './calendar'
import { icon } from './icons'
import type { Save } from './data'
import type { Sprites } from './sprites'
import { lantern } from './lanterns'
import { salvageCollection } from './salvage-dock'
import { names, boardKey, boardName, isSprintBoard, stopwatch, weeklyTrial, type Entry, type Special, type Trial } from './voyages'
import { SPRINT_BOSS, SPRINT_KIT_IDS, sprintRank, type SprintKit } from './sprint'
import { sprintDock } from './sprint-dock'

export const specialModes:Special[] = ['sprint','rush','weekly','zen']
const crest = {sprint:'bolt',rush:'flag',weekly:'wave',zen:'sun'}
const colors = {sprint:'#87ede3',rush:'#ffc783',weekly:'#c0b7ff',zen:'#a4e6d1'}
const subtitle = {sprint:'旋幕防線',rush:'八席沉冠',weekly:'本週潮象',zen:'水面拾燈'}
const tags = {sprint:'三波 · 單機競速',rush:'八場接續 · 計時',weekly:'五波挑戰 · 週一換潮',zen:'自由停留 · 單手拾燈'}
export function rules(t:Trial) {
  return [
    t.swift && ['急流','所有暗潮與首領的行動加快 24%。'],
    t.beam && ['單色透鏡','每次補給只能選光束類升級。'],
    t.barrage && ['七重雨矢','外圈出現金色預警後，七枚潮矢扇形射向塔心。'],
  ].filter((v):v is string[]=>!!v)
}
export function entryValue(key:string, r:Entry) {
  if (isSprintBoard(key)) return sprintRank(r.ms) + ' · ' + stopwatch(r.ms)
  if(key==='rush' || key==='zen') return stopwatch(r.ms)
  return (r.cleared ? '通關' : '清場 '+r.waves+' 波')+' · '+r.kills+' 擊破'
}
export function specialDock(id:Special,save:Save, sprintKit: SprintKit) {
  const t=weeklyTrial(), key=boardKey(id,t.key), best=save.records.boards[key]?.[0]
  const personal=best ? entryValue(key,best) : id==='rush' && save.records.rushProgress ? '已擊破 '+save.records.rushProgress+'／8 席' : '等待首次紀錄'
  const copy=id==='rush' ? '從旋幕水母到蝕日雙盤，席間可選一次補給。選卡與暫停期間停錶，第八席倒下即記下完賽時間。' :
    id==='weekly' ? '守住五波並擊破'+CAPTAINS[t.boss].name+'。同一週使用相同配裝、來敵種子與抽卡種子。' :
    '沿著光軌尋找漂燈，靠近即可拾起。點「呼喚漂燈」能引來附近的燈火。海面始終平靜，放下手機也能安心聽曲。'
  const head = `<nav class="voyage-tabs" aria-label="選擇航線">${specialModes.map(m=>`<button data-action="special" data-id="${m}" aria-pressed="${m===id}">${icon(crest[m],17)}${names[m]}</button>`).join('')}</nav>
    <div class="voyage-hero${id === 'sprint' ? ' sprint-hero' : ''}" style="--ink:${colors[id]}"><canvas width="640" height="200" aria-hidden="true"></canvas><div><small>${tags[id]}</small><h3>${id==='weekly' ? t.name : subtitle[id]}</h3></div></div>`
  if (id === 'sprint') return head + sprintDock(save, sprintKit)
  return head + `
    <p class="voyage-lead">${copy}</p>
    ${id==='rush' ? `<p class="mode-note">起航裝配　聚焦透鏡、脈衝振盪、穿星光束各一級，蓄潮 70%。</p><details class="route-list"><summary>八席出戰順序</summary><ol>${ROTATION.map(b=>'<li>'+CAPTAINS[b].name+'</li>').join('')}</ol></details>` :
    id==='weekly' ? '<ul class="trial-rules">'+rules(t).map(([name,desc])=>'<li><b>'+name+'</b><span>'+desc+'</span></li>').join('')+'</ul><p class="mode-note">'+t.key+' 至 '+t.end+' · 依本機日期</p>' :
    '<p class="mode-note">配樂〈水面拾燈〉 · 三拍毛氈琴。從暫停選單返航，留下停留時間與拾燈數。</p>'}
    <div class="personal-line"><span>${id==='zen' ? '最長停留' : '個人最佳'}</span><b>${personal}</b></div>
    <div class="dock-pair"><button class="secondary" data-action="boards" data-key="${key}">${icon('flag',16)}本機紀錄</button><button class="primary" data-action="special-start" data-id="${id}">${icon('play',16)}${id==='zen' ? '前往靜海' : '開始挑戰'}</button></div>`
}
export function dockArt(canvas:HTMLCanvasElement, mode:Special, sprites:Sprites) {
  const c=canvas.getContext('2d')!, rng=random(72), w=canvas.width,h=canvas.height
  const sky=c.createLinearGradient(0,0,w,h)
  sky.addColorStop(0,'#122434');sky.addColorStop(.58,{sprint:'#18474a',rush:'#3e3034',weekly:'#29334c',zen:'#21414a'}[mode]);sky.addColorStop(1,'#0c1c29')
  c.fillStyle=sky;c.fillRect(0,0,w,h)
  for(let i=0;i<95;i++){c.fillStyle=i%4===0 ? '#ecddab' : '#91a6b7';c.fillRect(rng()*w,rng()*h,1+rng()*1.6,1.4)}
  c.strokeStyle=colors[mode]+'48'
  for(const r of [48,66,94,102]) {c.beginPath();c.arc(493,88,r,0,Math.PI*2);c.stroke()}
  if (mode === 'sprint') {
    c.strokeStyle = '#87ede399'
    for (let i = 0; i < 9; i++) {
      const y = 38 + i * 14, x = 489 - (i % 3) * 20
      c.beginPath(); c.moveTo(x - 92, y + 18); c.lineTo(x, y); c.stroke()
    }
    sprites.draw(c,'boss'+SPRINT_BOSS,518,92,105,-.13)
  }
  else if(mode==='rush') sprites.draw(c,'boss7',499,95,128,-.13)
  else if(mode==='weekly'){
    for(let i=0;i<46;i++){
      const a=i*.45,r=9+i*1.8,x=495+r*Math.cos(a),y=90+.8*r*Math.sin(a)
      c.fillStyle=i%3 ? '#c5baff' : '#ffd49a';c.beginPath();c.arc(x,y,i%5 ? 2.5 : 4,0,Math.PI*2);c.fill()
    }
  }else{
    sprites.draw(c,'tower',494,114,88)
    for(let i=0;i<6;i++) lantern(c,399+i*38,64+Math.sin(i)*29,i%3,i)
  }
  for(let i=0;i<8;i++){
    c.strokeStyle=colors[mode]+(i%2 ? '39' : '20');c.beginPath()
    for(let x=0;x<=w;x+=6){const y=151+i*8+Math.sin(x/67+i*.56)*9+Math.cos(x/38+i*.5)*3;if(x)c.lineTo(x,y);else c.moveTo(x,y)}
    c.stroke()
  }
}
export function boardMarkup(key:string,save:Save) {
  const keys = new Set(['rush',boardKey('weekly',weeklyTrial().key),'zen','standard',boardKey('daily',dateKey()),...SPRINT_KIT_IDS.map(id => 'sprint/' + id),key,...Object.keys(save.records.boards).sort().reverse()])
  const rows=save.records.boards[key] ?? []
  const rule=isSprintBoard(key) ? '三波全清才列入排名，依戰鬥用時排序。' : key==='rush' ? '八席全破列入排名，用時越短越前。' : key==='zen' ? '依停留時間排列，同時長以拾燈數排序。' : '從通關、清場波數、擊破數依序比較，同成績以用時較短者優先。'
  return `<label class="board-picker">航線與期別<select id="board-select">${[...keys].map(k=>`<option value="${k}" ${k===key?'selected':''}>${boardName(k)}</option>`).join('')}</select></label>
    <div class="personal-line"><span>${key==='zen'?'最長停留':'個人最佳'}</span><b>${rows.length ? entryValue(key,rows[0]) : '尚無紀錄'}</b></div>
    ${key==='standard' ? salvageCollection(save.records.finds, save.records.bestWatch) : ''}
    <p class="mode-note">${rule}保留前十次。</p>
    ${rows.length ? '<ol class="ranking">'+rows.map((r,i)=>`<li><b>${String(i+1).padStart(2,'0')}</b><div><strong>${entryValue(key,r)}</strong><small>${r.day}　·　${key==='zen'?r.kills+' 盞漂燈':key==='rush'?'八席全破':stopwatch(r.ms)}</small></div></li>`).join('')+'</ol>' : '<p class="blank-rank">'+(key==='rush'?'目前最多擊破 '+save.records.rushProgress+'／8 席。全數擊破後會留下完賽時間。':'完成一次航行後，可在這裡和自己的紀錄比較。')+'</p>'}
    <button class="secondary wide" data-action="latest-clip">${icon('play',16)}上一航次回放</button>`
}
