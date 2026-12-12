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

describe('词条必须真存在(否则映射永远回落数字)', () => {
  const MSG = path.resolve(APP, '../../packages/i18n/messages/mobile-rn')
  const LANGS = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'] as const

  it.each(LANGS)('%s 的 eduSchedule.weekday 七条齐全', (lang) => {
    const json = JSON.parse(fs.readFileSync(path.join(MSG, `${lang}.json`), 'utf8')) as {
      eduSchedule?: { weekday?: Record<string, string> }
    }
    const weekday = json.eduSchedule?.weekday
    expect(weekday).toBeTruthy()
    for (const key of EDU_WEEKDAY_KEYS) expect(weekday?.[key]).toBeTruthy()
  })

  it('zh-CN 的显示值与 web 家长端同口径(周一..周日)', () => {
    const json = JSON.parse(fs.readFileSync(path.join(MSG, 'zh-CN.json'), 'utf8')) as {
      eduSchedule: { weekday: Record<string, string> }
    }
    expect(json.eduSchedule.weekday).toEqual({
      mon: '周一',
      tue: '周二',
      wed: '周三',
      thu: '周四',
      fri: '周五',
      sat: '周六',
      sun: '周日',
    })
  })

  it.each(LANGS)('%s 的 conversationImport.tab 存在(端内导入页 Tab 标签)', (lang) => {
    const json = JSON.parse(fs.readFileSync(path.join(MSG, `${lang}.json`), 'utf8')) as {
      conversationImport?: { tab?: string }
    }
    expect(json.conversationImport?.tab).toBeTruthy()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
