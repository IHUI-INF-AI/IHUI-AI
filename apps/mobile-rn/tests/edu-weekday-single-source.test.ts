// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { EDU_WEEKDAY_KEYS, eduWeekdayLabel } from '../src/lib/edu-weekday'

const APP = path.resolve(__dirname, '..')
const SCREENS = [
  'src/screens/EduScheduleScreen.tsx',
  'src/screens/EduChildScheduleScreen.tsx',
  'src/screens/EduSchedulingScreen.tsx',
  'src/screens/EduMealScreen.tsx',
]

describe('教育域星期键(唯一来源)', () => {
  it('键表就是 mon..sun 七个', () => {
    expect([...EDU_WEEKDAY_KEYS]).toEqual(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'])
  })

  it('序号 1..7 依次映射到 mon..sun 的词条', () => {
    const seen: string[] = []
    const t = (key: string) => {
      seen.push(key)
      return key
    }
    for (let n = 1; n <= 7; n++) eduWeekdayLabel(t, n)
    expect(seen).toEqual([
      'eduSchedule.weekday.mon',
      'eduSchedule.weekday.tue',
      'eduSchedule.weekday.wed',
      'eduSchedule.weekday.thu',
      'eduSchedule.weekday.fri',
      'eduSchedule.weekday.sat',
      'eduSchedule.weekday.sun',
    ])
  })

  it('词条命中时用词条值', () => {
    const t = (key: string) => (key === 'eduSchedule.weekday.wed' ? '周三' : key)
    expect(eduWeekdayLabel(t, 3)).toBe('周三')
  })

  it('词条未命中时回落为序号(与四屏原语义一致)', () => {
    const t = (key: string) => key
    expect(eduWeekdayLabel(t, 5)).toBe('5')
  })

  it('越界序号不抛,按序号回落', () => {
    const t = (key: string) => key
    expect(eduWeekdayLabel(t, 0)).toBe('0')
    expect(eduWeekdayLabel(t, 8)).toBe('8')
  })
})

describe('四屏不得各自长回一份星期映射', () => {
  it.each(SCREENS)('%s 只用共享实现', (rel) => {
    const src = fs.readFileSync(path.join(APP, rel), 'utf8')
    expect(src).not.toContain('WEEKDAY_KEYS')
    expect(src).not.toContain('weekdayLabel = useCallback')
    expect(src).not.toContain('eduSchedule.weekday.${')
    expect(src).toContain("from '../lib/edu-weekday'")
    expect(src).toMatch(/eduWeekdayLabel\(t, /)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
