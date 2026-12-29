// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  STATUS_PILL_DEFAULT_TONE,
  STATUS_PILL_GAP_PX,
  STATUS_PILL_PADDING_X_PX,
  STATUS_PILL_PADDING_Y_PX,
  STATUS_PILL_RADIUS_TIER,
  STATUS_PILL_TEXT_TIER,
  STATUS_PILL_TONES,
} from '../status-pill-spec'

const repo = (p: string) => resolve(__dirname, '../../../../../' + p)

describe('status-pill-spec 紧凑状态胶囊跨端唯一规格', () => {
  it('色调与几何档唯一', () => {
    expect(STATUS_PILL_TONES).toEqual([
      'muted',
      'primary',
      'success',
      'warning',
      'danger',
      'info',
    ])
    expect(STATUS_PILL_DEFAULT_TONE).toBe('muted')
    expect(STATUS_PILL_RADIUS_TIER).toBe('md')
    expect(STATUS_PILL_PADDING_X_PX).toBe(8)
    expect(STATUS_PILL_PADDING_Y_PX).toBe(2)
    expect(STATUS_PILL_GAP_PX).toBe(4)
    expect(STATUS_PILL_TEXT_TIER).toBe('label')
  })

  it('Web StatusPill 真正消费共享规格，不回写几何字面值', () => {
    const src = readFileSync(repo('packages/ui-react/src/components/status-pill.tsx'), 'utf8')
    expect(src).toContain('@ihui/shared/ui/status-pill-spec')
    for (const key of [
      'STATUS_PILL_DEFAULT_TONE',
      'STATUS_PILL_RADIUS_TIER',
      'STATUS_PILL_PADDING_X_PX',
      'STATUS_PILL_PADDING_Y_PX',
      'STATUS_PILL_GAP_PX',
      'STATUS_PILL_TEXT_TIER',
    ]) {
      expect(src).toContain(key)
    }
    for (const cls of ["'rounded-md'", "'px-2'", "'py-0.5'", "'gap-1'", "'text-label'"]) {
      expect(src).toContain(cls)
    }
    expect(src).not.toContain('rounded-md px-2 py-0.5 text-label font-medium')
  })

  it('RN / 小程序共用 StatusPill 由 ui-native 导出并消费同一规格', () => {
    const src = readFileSync(repo('packages/ui-native/src/status-pill.tsx'), 'utf8')
    const idx = readFileSync(repo('packages/ui-native/src/index.ts'), 'utf8')
    expect(src).toContain('@ihui/shared/ui/status-pill-spec')
    for (const cls of ["'rounded-md'", "'px-2'", "'py-0.5'", "'gap-1'", "'text-label'"]) {
      expect(src).toContain(cls)
    }
    for (const tone of STATUS_PILL_TONES) {
      expect(src).toContain(tone + ':')
    }
    expect(idx).toContain("export { StatusPill, type StatusPillProps } from './status-pill'")
  })

  it('RN 子智能体屏与小程序签到页已切到唯一 StatusPill', () => {
    const screens = [
      'apps/mobile-rn/src/screens/SubagentsScreen.tsx',
      'apps/mobile-rn/src/screens/SubagentDispatchDetailScreen.tsx',
      'apps/miniapp-taro/src/pkg-user/checkin-assistant/index.tsx',
      'apps/miniapp-taro/src/pkg-user/checkin-assistant/WorkbuddyTaskSection.tsx',
    ]
    for (const p of screens) {
      const s = readFileSync(repo(p), 'utf8')
      expect(s).toContain('StatusPill')
      expect(s).not.toContain('statusBadgeClass')
    }
    const status = readFileSync(repo('apps/mobile-rn/src/screens/subagents-status.ts'), 'utf8')
    expect(status).toContain('StatusPillTone')
    expect(status).not.toContain('bg-info/10')
    expect(status).not.toContain('bg-warning/10')
  })
})
