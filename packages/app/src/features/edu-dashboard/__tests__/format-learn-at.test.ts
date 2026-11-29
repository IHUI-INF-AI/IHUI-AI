// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'

import { formatLearnAt } from '../EduDashboardScreen'

describe('formatLearnAt: 教育看板最近学习时间', () => {
  it('ISO 原文不再直出,按本地时区压成 YYYY-MM-DD HH:mm', () => {
    const iso = '2026-11-29T05:34:43.916Z'
    const expected = new Date(iso)
    const pad = (n: number): string => String(n).padStart(2, '0')
    const want = `${expected.getFullYear()}-${pad(expected.getMonth() + 1)}-${pad(expected.getDate())} ${pad(expected.getHours())}:${pad(expected.getMinutes())}`
    expect(formatLearnAt(iso)).toBe(want)
    expect(formatLearnAt(iso)).not.toContain('T')
    expect(formatLearnAt(iso)).not.toContain('.916Z')
  })

  it('异常值原样返回(阴性对照)', () => {
    expect(formatLearnAt('not-a-date')).toBe('not-a-date')
  })
})
