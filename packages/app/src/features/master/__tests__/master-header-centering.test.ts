// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { describeMasterPulseStatus, masterPulseSummary } from '../master-screen-chrome'

describe('总管三态摘要', () => {
  it('空闲/未同步/忙碌三种状态给出可读文案', () => {
    expect(masterPulseSummary({ active: 0, pending: 0, failed: 0 })).toBe('空闲')
    expect(masterPulseSummary({ active: null, pending: 0, failed: 0 })).toBe('未同步')
    expect(masterPulseSummary({ active: 1, pending: 2, failed: 6 })).toBe(
      '1 在跑 · 2 待确认 · 6 失败',
    )
    expect(masterPulseSummary({ active: 0, pending: null, failed: 6 })).toBe('6 失败')
  })
})

describe('总管状态行文案', () => {
  it('区分读取中、刷新中、全部成功、部分失败、全部失败', () => {
    expect(
      describeMasterPulseStatus({ active: null, failed: null, pending: null, phase: 'loading' }),
    ).toEqual({
      text: '总管状态读取中…',
      tone: 'info',
    })
    expect(
      describeMasterPulseStatus({
        active: 0,
        failed: 0,
        pending: 0,
        phase: 'ready',
        refreshing: true,
      }),
    ).toEqual({ text: '正在刷新总管状态…', tone: 'info' })
    expect(describeMasterPulseStatus({ active: 0, failed: 0, pending: 0, phase: 'ready' })).toEqual(
      {
        text: '总管状态：空闲',
        tone: 'muted',
      },
    )
    expect(describeMasterPulseStatus({ active: 1, failed: 0, pending: 2, phase: 'ready' })).toEqual(
      {
        text: '总管状态：1 在跑 · 2 待确认',
        tone: 'warning',
      },
    )
    expect(
      describeMasterPulseStatus({
        active: 0,
        failed: null,
        pending: 2,
        phase: 'partial',
        missing: 'runs',
      }),
    ).toEqual({ text: '部分未同步：运行数据未取到 · 点按重试', tone: 'warning' })
    expect(
      describeMasterPulseStatus({
        active: null,
        failed: null,
        pending: null,
        phase: 'error',
        errorText: '请求失败',
      }),
    ).toEqual({ text: '未同步：请求失败 · 点按重试', tone: 'danger' })
  })
})

describe('总管页头标题居中', () => {
  it('状态移出页头、不占 BrandHero 副标题，改由卡片下方独立状态行承载', () => {
    const src = readFileSync(join(__dirname, '..', 'MasterScreen.tsx'), 'utf8')
    const start = src.indexOf('<PageShell')
    const end = src.indexOf('</PageShell>')
    expect(start).toBeGreaterThan(-1)
    expect(end).toBeGreaterThan(start)
    const header = src.slice(start, src.indexOf('>', start))
    expect(header).not.toContain('MasterPulseInline')
    expect(header).not.toContain('masterPulseSummary')
    expect(header).toContain('title={masterName}')
    expect(header).not.toContain('PageShell.Header')
    const heroStart = src.indexOf('<BrandHero')
    const heroEnd = src.indexOf('/>', heroStart)
    expect(heroStart).toBeGreaterThan(-1)
    expect(src.slice(heroStart, heroEnd)).not.toContain('subtitle=')
    expect(src).toContain('<MasterPulseStatusRow')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
