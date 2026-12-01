// One cell is a sixteenth note. Numbers are scale degrees, A/B/C extend above
// the ninth. A dash sustains the previous note and a dot leaves breathing room.
export type Instrument = 'felt' | 'glass' | 'reed' | 'bow' | 'brass' | 'wire' | 'marimba' | 'bass' | 'veil'
export type Drum = 'kick' | 'snare' | 'hat' | 'open' | 'tom' | 'rim' | 'brush'
export type TrackId = 'harbor' | 'shoal' | 'wells' | 'mist' | 'reef' | 'eye' | 'sentinel' | 'homeward' | 'stillwater'
interface Chart {
  title: string
  place: string
  style: string
  bpm: number
  meter: string
  beat: number
  beats: number
  swing: number
  tonic: number
  scale: readonly number[]
  chords: number[]
  lead: Instrument
  backing: Instrument
  answer: Instrument
  verse: string[]
  chorus: string[]
  cadence: string
  bass: string
  comp: number[]
  picking: number[]
  kit: [Drum, number[]][]
}
const major = [0, 2, 4, 5, 7, 9, 11]
const minor = [0, 2, 3, 5, 7, 8, 10]
const dorian = [0, 2, 3, 5, 7, 9, 10]
const lydian = [0, 2, 4, 6, 7, 9, 11]
const mixolydian = [0, 2, 4, 5, 7, 9, 10]

export const CHARTS: Record<TrackId, Chart> = {
  stillwater: {
    title:'水面拾燈', place:'禪模式', style:'無鼓的毛氈琴與氣聲長音', bpm:62, meter:'3/4', beat:4, beats:3, swing:0,
    tonic:60, scale:major, lead:'felt', backing:'veil', answer:'reed',
    chords:[1,4,6,3, 2,4,5,1, 6,3,4,1, 2,5,4,1],
    verse:['.... 3--- 5---','6--- ---- ....','..5- 3--- ....','2--- ---- ....'],
    chorus:['8--- ---- 6---','5--- ..3- ....','6--- ---- 9---','8--- 5--- ....'],
    cadence:'3--- 1--- ----', bass:'r... .... ....', comp:[0], picking:[], kit:[],
  },
  harbor: {
    title: '留一盞給海', place: '整備甲板', style: '刷奏與毛氈琴', bpm: 80, meter: '4/4', beat: 4, beats: 4, swing: .13,
    tonic: 60, scale: major, lead: 'felt', backing: 'veil', answer: 'reed',
    chords: [1,6,2,5, 3,6,4,5, 4,5,3,6, 2,5,1,1],
    verse: ['..3- 5--- --2- 3---', '6--- --5- 3--- .2--', '4--- 2-3- 6--- --..', '5--- --2- 1--- ....'],
    chorus: ['8--- --7- 6--- 3-5-', '9--- 7--- --5- 2---', '7-8- A--- --9- 7---', '6--- --3- 5--- ....'],
    cadence: '3--- 2--- 1--- ----', bass: 'r... .... f... ..a.', comp: [0], picking: [2,7,10,14],
    kit: [['kick',[0,10]],['brush',[4,12]],['rim',[14]],['hat',[2,6,10,14]]],
  },
  shoal: {
    title: '燼帆逐浪', place: '燼帆淺灘', style: '六八拍木琴與手鼓', bpm: 108, meter: '6/8', beat: 6, beats: 2, swing: 0,
    tonic: 62, scale: mixolydian, lead: 'marimba', backing: 'wire', answer: 'reed',
    chords: [1,7,4,1, 6,7,4,5, 4,1,7,5, 4,6,7,1],
    verse: ['5-3-2- 1---3-', '4---2- 7---5-', '6-4-1- 4-6---', '5---3- 2-1-..'],
    chorus: ['8---6- 8-9-A-', 'C---A- 8-----', '7-9--- B-9-7-', '5---2- 5---..'],
    cadence: '5-3-2- 1-----', bass: 'r...f. o...a.', comp: [2,8], picking: [0,4,6,10],
    kit: [['kick',[0,6]],['tom',[4,10]],['rim',[6,9]],['hat',[2,4,8,10]]],
  },
  wells: {
    title: '雙井的偏心圓', place: '垂井雙星', style: '撥弦室內圓舞曲', bpm: 126, meter: '3/4', beat: 4, beats: 3, swing: 0,
    tonic: 62, scale: minor, lead: 'bow', backing: 'wire', answer: 'glass',
    chords: [1,4,7,3, 6,4,2,5, 6,3,4,1, 2,5,1,5],
    verse: ['..5- 8--- 7-5-', '4--- 6-4- 2---', '2-4- 7--- --6-', '5--- 3--- ....'],
    chorus: ['A--- --8- 6-8-', 'C--- A--- 7---', 'B--- 8-6- 4---', '5-7- 8--- ....'],
    cadence: '4--- 2--- 5---', bass: 'r... .... ..f.', comp: [4,8], picking: [2,7,10],
    kit: [['kick',[0]],['rim',[4,8]],['brush',[10]],['hat',[2,6]]],
  },
  mist: {
    title: '霧裡的長呼吸', place: '眠藻霧海', style: '氣鳴長笛與半拍鼓', bpm: 72, meter: '4/4', beat: 4, beats: 4, swing: .07,
    tonic: 64, scale: dorian, lead: 'reed', backing: 'veil', answer: 'glass',
    chords: [1,4,1,7, 3,4,2,1, 4,7,3,6, 4,2,7,1],
    verse: ['.2-- 3--- ---- ..5-', '6--- ---- 4--- ....', '..5- 3--- 2--- --1-', '2--- ---- .... ....'],
    chorus: ['6--- --8- 9--- ----', '7--- ---- 5--- 4---', 'A--- --9- 7--- --5-', '6--- ---- 2--- ....'],
    cadence: '3--- --2- 1--- ----', bass: 'r... .... ..f. ....', comp: [0], picking: [3,10,14],
    kit: [['kick',[0,11]],['brush',[8]],['hat',[2,6,14]],['tom',[15]]],
  },
  reef: {
    title: '礁線跳電', place: '鳴弧礁帶', style: '切分電貝斯與碎拍', bpm: 121, meter: '4/4', beat: 4, beats: 4, swing: .18,
    tonic: 60, scale: dorian, lead: 'wire', backing: 'felt', answer: 'brass',
    chords: [1,1,4,7, 1,3,2,5, 4,7,1,3, 4,2,7,1],
    verse: ['.3-1 ..5- .7-5 ..3-', '2-3. ..1- 5--- ....', '..4- 6-1- .8-- 6-4.', '7--- .5-2 .... 2-3-'],
    chorus: ['8--6 .9-- 8-6. .4--', '.7-9 B--- .9-7 .5--', 'A-8. .5-- 8--- ..9-', '7--- .5-3 .... .3-5'],
    cadence: '7-5. .3-- 1--- ....', bass: 'r..o ..f. .r.o ..a.', comp: [2,7,14], picking: [1,5,9,13],
    kit: [['kick',[0,3,9,14]],['snare',[4,12]],['hat',[0,2,6,8,10,13]],['open',[7,15]]],
  },
  eye: {
    title: '潮水向天落', place: '倒懸潮眼', style: '五拍低弦與框鼓', bpm: 117, meter: '5/4', beat: 4, beats: 5, swing: 0,
    tonic: 59, scale: minor, lead: 'bow', backing: 'reed', answer: 'marimba',
    chords: [1,6,4,5, 1,3,2,5, 6,7,3,4, 2,6,5,1],
    verse: ['5--- 2-3- 1--- ..3- 5---', '6--- --3- 1--- 6-5- 3---', '4-6- 8--- --6- 4--- ..2-', '5--- --2- 7--- .... 2---'],
    chorus: ['A--- 8--- 6-8- A--- ..9-', 'B--- 9--- 7-9- B--- ..7-', 'C--- --A- 7-5- 3--- 5---', '8--- 6-4- 1--- 2--- ....'],
    cadence: '5--- 3--- 2--- 1--- ----', bass: 'r... ..f. o... r... ..a.', comp: [0,12], picking: [2,6,10,14,18],
    kit: [['kick',[0,12]],['tom',[6,10,16]],['rim',[8,18]],['hat',[2,6,14]]],
  },
  sentinel: {
    title: '沉冠叩門', place: '首領交戰', style: '低銅管與戰鼓', bpm: 140, meter: '4/4', beat: 4, beats: 4, swing: 0,
    tonic: 60, scale: [0,1,3,5,7,8,10], lead: 'brass', backing: 'bow', answer: 'wire',
    chords: [1,2,1,7, 6,2,4,5, 6,7,1,2, 4,6,2,1],
    verse: ['1--1 .5-- 2-1- 5---', '2--- 6-2- .4-- 2-1-', '1-1. 5--- .8-7 5---', '7--- ..4- 2--- ....'],
    chorus: ['8--- 6-8- A--- 8-6-', '7-9- B--- --7- 9---', '8--- 5-3- 8--- C---', '9--- 6--- 2--- ..2-'],
    cadence: '2-1- 5--- 1--- ....', bass: 'r..r ..o. r..f ..a.', comp: [0,6,12], picking: [2,5,10,14],
    kit: [['kick',[0,6,8,14]],['snare',[4,12]],['tom',[3,10,15]],['hat',[2,6,10,14]]],
  },
  homeward: {
    title: '浪盡有燈', place: '返航結算', style: '三拍琴歌與鐘琴', bpm: 88, meter: '3/4', beat: 4, beats: 3, swing: .06,
    tonic: 65, scale: lydian, lead: 'felt', backing: 'bow', answer: 'glass',
    chords: [1,2,6,5, 3,2,5,1, 4,5,3,6, 2,5,1,1],
    verse: ['3--- --2- 1---', '2--- 4--- 6---', '5-6- 3--- --..', '2--- ---- ....'],
    chorus: ['8--- --6- 5-4-', '9--- 7--- 5---', 'A--- --9- 7---', '8--- 6--- ....'],
    cadence: '3-2- 1--- ----', bass: 'r... .... f...', comp: [0], picking: [2,5,9],
    kit: [['kick',[0]],['brush',[4]],['rim',[10]],['hat',[6]]],
  },
}

export const SECTOR_TRACKS: TrackId[] = ['shoal','wells','mist','reef','eye']
export const frequency = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
export function pitch(chart: Chart, degree: number) {
  const i = degree - 1
  return chart.tonic + chart.scale[i % 7] + 12 * Math.floor(i / 7)
}

interface MelodyNote { degree: number; length: number }
function phrase(line: string, cells: number) {
  const grid = line.replaceAll(' ', '')
  if (grid.length !== cells) throw new Error('樂句拍數不符 ' + line)
  const notes: (MelodyNote | undefined)[] = []
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] === '.' || grid[i] === '-') continue
    let length = 1
    while (grid[i + length] === '-') length++
    notes[i] = { degree: parseInt(grid[i], 16), length }
  }
  return notes
}
function arrange(chart: Chart) {
  const cells = chart.beat * chart.beats
  const bass = chart.bass.replaceAll(' ', '')
  return chart.chords.map((degree, bar) => {
    const chorus = bar >= 8
    const melody = phrase(bar === 15 ? chart.cadence : (chorus ? chart.chorus : chart.verse)[bar % 4], cells)
    const chord = [degree, degree + 2, degree + 4, degree + 6].map(d => {
      let note = pitch(chart, d) - 12
      while (note < 53) note += 12
      return note
    }).sort((a,b) => a - b)
    return { chorus, melody, chord, bass, root: pitch(chart, degree) - 24 }
  })
}
export const SCORES = Object.fromEntries(Object.entries(CHARTS).map(([id, chart]) =>
  [id, { ...chart, bars: arrange(chart), cells: chart.beat * chart.beats, tick: 60 / chart.bpm / chart.beat }]
)) as Record<TrackId, Chart & { bars: ReturnType<typeof arrange>; cells: number; tick: number }>
