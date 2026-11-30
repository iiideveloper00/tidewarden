export enum Kind {
  Skate,
  Mote,
  Shell,
  Ray,
  Brood,
  Veil,
  Ward,
  Fuse,
  Lance,
  Nurse,
  Borer,
  Wing,
}

interface Species {
  art: string
  name: string
  trait: string
  tip: string
  wave: number
  hull: number
  radius: number
  speed: number
}
export const SPECIES: Species[] = [
  {
    art: 'skate',
    name: '黑潮滑鰩',
    trait: '直行',
    tip: '沿直線逼近燈塔，適合用來延續連擊。',
    wave: 1,
    hull: 1,
    radius: 9,
    speed: 25,
  },
  {
    art: 'mote',
    name: '游星微鰭',
    trait: '疾游',
    tip: '小幅擺尾快速游向塔心。提前把光核移到航線上。',
    wave: 1,
    hull: 0.65,
    radius: 7,
    speed: 36,
  },
  {
    art: 'shell',
    name: '沉礁甲獸',
    trait: '重撞',
    tip: '厚重甲殼行進緩慢，撞塔時會造成重傷。',
    wave: 2,
    hull: 1.65,
    radius: 12,
    speed: 19,
  },
  {
    art: 'ray',
    name: '曲帆夜魟',
    trait: '游射',
    tip: '左右擺動並朝塔射擊。光核可以攔下敵彈。',
    wave: 3,
    hull: 1.1,
    radius: 10,
    speed: 29,
  },
  {
    art: 'brood',
    name: '孵晶雙瓣',
    trait: '分裂',
    tip: '擊碎外瓣會放出兩尾幼鰭。留在裂開的位置收網。',
    wave: 2,
    hull: 1.22,
    radius: 11,
    speed: 23,
  },
  {
    art: 'veil',
    name: '霧褶幽鰻',
    trait: '隱形',
    tip: '隱身時光彈失去鎖定。追著殘影，用光核碰觸即可揭形。',
    wave: 3,
    hull: 0.87,
    radius: 9,
    speed: 29,
  },
  {
    art: 'ward',
    name: '釉盾寄居蟹',
    trait: '護盾',
    tip: '藍盾先承受光彈，破盾後需要數秒重生。光核撞擊可越過護盾。',
    wave: 4,
    hull: 1,
    radius: 11,
    speed: 21,
  },
  {
    art: 'fuse',
    name: '熔囊刺球',
    trait: '自爆',
    tip: '靠近塔心會停步點火。倒數紅圈合攏前擊破，爆風會反傷附近暗潮。',
    wave: 6,
    hull: 0.85,
    radius: 10,
    speed: 32,
  },
  {
    art: 'lance',
    name: '尺光梭魚',
    trait: '狙擊',
    tip: '在外圈停下，以虛線標出射路。沿線放置光核可攔截高速狙擊彈。',
    wave: 7,
    hull: 0.96,
    radius: 10,
    speed: 31,
  },
  {
    art: 'nurse',
    name: '花盞潮螅',
    trait: '治療',
    tip: '定期以綠光修補附近受傷最重的同伴。跟著光線找到花盞。',
    wave: 8,
    hull: 1.05,
    radius: 10,
    speed: 22,
  },
  {
    art: 'borer',
    name: '螺鑿沙蟲',
    trait: '鑽地',
    tip: '鑽地時會留下沙紋，浮出後停頓。守住它朝塔前進的路線。',
    wave: 9,
    hull: 1.05,
    radius: 10,
    speed: 28,
  },
  {
    art: 'wing',
    name: '楔翼燕群',
    trait: '編隊',
    tip: '三翼共用一條航線。先打掉中央領翼，兩側僚翼就會散開。',
    wave: 11,
    hull: 0.85,
    radius: 9,
    speed: 32,
  },
]

export const AFFIXES = {
  swift: { name: '迅捷', color: '#ffcc7e', tip: '游速提高四成。' },
  plated: { name: '厚甲', color: '#a1c7ff', tip: '甲層削減四成光彈直擊傷害。可用撞擊與範圍攻擊突破。' },
  mirror: { name: '反射', color: '#e3adff', tip: '受光彈直擊會朝塔反射一彈，兩秒內無法再次反射。' },
  leech: { name: '吸血', color: '#ff93a0', tip: '接近塔心時抽取耐久，並以汲取量的三倍治療自身。' },
}
export type Affix = keyof typeof AFFIXES
export const AFFIX_IDS = Object.keys(AFFIXES) as Affix[]

export const CAPTAINS = [
  {
    name: '旋幕水母',
    color: '#fa9eba',
    entry: '傘幕展開',
    stages: ['旋幕', '密旋', '逆潮'],
    tip: '穿過旋轉彈幕，優先攔截直指燈塔的光彈。',
  },
  {
    name: '裂晶王冠',
    color: '#c4a5ff',
    entry: '裂晶聚冠',
    stages: ['晶簇', '脫殼', '崩晶'],
    tip: '王冠破裂時會放出幼鰭。保留範圍傷害清理近塔增援。',
  },
  {
    name: '撞星巨鰭',
    color: '#ffb87d',
    entry: '巨鰭切浪',
    stages: ['校向', '追撞', '破浪'],
    tip: '沿虛線蓄力衝塔。趁蓄力與回游時貼近輸出。',
  },
  {
    name: '喚群夜魟',
    color: '#fc96cd',
    entry: '群影回航',
    stages: ['喚潮', '護衛', '圍塔'],
    tip: '定期喚回護衛。清掉護衛可迅速蓄滿爆發。',
  },
  {
    name: '鐘礁鳴螺',
    color: '#ffcc7c',
    entry: '金鐘出水',
    stages: ['獨鳴', '疊響', '迴鐘'],
    tip: '鐘紋收攏時射出環彈。疊響會追加一圈，迴鐘再從對岸發射回音。',
  },
  {
    name: '縫海織母',
    color: '#ed9bdb',
    entry: '雙錨張網',
    stages: ['牽絲', '交織', '結網'],
    tip: '雙錨亮起後沿絲線射擊。交織時轉為扇射，結網時織母也會補上一排。',
  },
  {
    name: '沉井燈鯨',
    color: '#88ddd4',
    entry: '深井浮燈',
    stages: ['探井', '湧泉', '翻礁'],
    tip: '跟隨水紋預判浮出位置。湧泉會朝塔吐出水矢，翻礁時沙蟲隨鯨浮現。',
  },
  {
    name: '蝕日雙盤',
    color: '#ffc795',
    entry: '雙輪合蝕',
    stages: ['交食', '日冕', '全蝕'],
    tip: '副盤是投影。瞄準主盤，攔截兩側射路。進入全蝕後，兩盤都會展開環彈。',
  },
]
export const ROTATION = [0, 4, 1, 5, 2, 6, 3, 7]
export const bossAt = (wave: number) => ROTATION[(Math.ceil(wave / 5) - 1) % ROTATION.length]

const FRONTS = [
  { name: '釉盾護航', notice: '盾蟹掩護後方的狙擊與修補', kinds: [Kind.Ward, Kind.Ward, Kind.Lance, Kind.Nurse] },
  { name: '雙翼會潮', notice: '兩側領翼率燕群夾擊', kinds: [Kind.Wing, Kind.Ray, Kind.Wing, Kind.Veil] },
  { name: '地脈湧火', notice: '沙蟲破土，熔囊隨後逼近', kinds: [Kind.Borer, Kind.Fuse, Kind.Brood, Kind.Fuse] },
]
export const frontAt = (wave: number) =>
  wave >= 12 && wave % 3 === 0 && wave % 5 !== 0 ? FRONTS[(wave / 3 - 4) % FRONTS.length] : undefined
