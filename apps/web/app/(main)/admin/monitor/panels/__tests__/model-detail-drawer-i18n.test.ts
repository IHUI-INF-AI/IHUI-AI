import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const DRAWER_SOURCE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '..', 'model-detail-drawer.tsx'),
  'utf8',
)

describe('模型经营详情抽屉延迟与最近调用文案', () => {
  it('使用监控公共命名空间，避免延迟与相对时间显示文案暂不可用', () => {
    expect(DRAWER_SOURCE).toContain("useTranslations('admin.modelMonitorExtra')")
    expect(DRAWER_SOURCE).toMatch(/fmtLatency\([^)]*,\s*tMonitor\)/)
    expect(DRAWER_SOURCE).toMatch(/fmtAgo\([^)]*,\s*tMonitor\)/)
    expect(DRAWER_SOURCE).not.toMatch(/fmtLatency\([^)]*,\s*t\)/)
    expect(DRAWER_SOURCE).not.toMatch(/fmtAgo\([^)]*,\s*t\)/)
  })

  it('过期探测标注探测过期而不是未测', () => {
    expect(DRAWER_SOURCE).toContain('conn.testStale')
    expect(DRAWER_SOURCE).toContain("tMonitor('probeStaleBadge')")
  })
})