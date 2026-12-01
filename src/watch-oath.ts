export const OATHS = {
  guard: { name: '守燈', unit: '無損清場', target: 2, tip: '保住塔身，潮幕吸收的傷害不算塔損。' },
  intercept: { name: '截浪', unit: '攔彈', target: 3, tip: '用光核接住敵彈。爆發清彈不計入。' },
  overdrive: { name: '追光', unit: '超頻', target: 2, tip: '維持擊破連擊，每 8 連擊觸發一次超頻。' },
} as const

export type OathId = keyof typeof OATHS
export interface WatchOath {
  id: OathId
  end: number
  progress: number
}

export const OATH_DUST = 10
