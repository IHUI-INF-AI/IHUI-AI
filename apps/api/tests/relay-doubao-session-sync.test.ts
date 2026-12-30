// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it, vi } from 'vitest'

vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
  process.env.CREDENTIALS_ENCRYPTION_KEY ??= 'test-credentials-encryption-key-32-bytes!'
})

import { readFileSync } from 'node:fs'
import { __test__, DOUBAO_APPLIED_HEALTH_RESET } from '../scripts/relay-doubao-session-sync.js'

describe('豆包整包 cookie 指纹(2026-11-26 回灌腿)', () => {
  it('空包指纹为空,绝不冒 same-bundle', () => {
    expect(__test__.doubaoBundleFingerprint([])).toBe('')
    expect(__test__.doubaoBundleFingerprint(null)).toBe('')
  })

  it('行序变化不算换票;name/key 两种形状归一', () => {
    const a = [
      { name: 'sessionid', host: '.doubao.com', value: 'v1' },
      { key: 'uid_tt', host: '.bytedance.com', value: 'v2' },
    ]
    const b = [
      { key: 'uid_tt', host: '.bytedance.com', value: 'v2' },
      { name: 'sessionid', host: '.doubao.com', value: 'v1' },
    ]
    expect(__test__.doubaoBundleFingerprint(a)).toBe(__test__.doubaoBundleFingerprint(b))
  })

  it('任一票值变化 = 换票,指纹必须变', () => {
    const a = [{ name: 'sessionid', host: '.doubao.com', value: 'v1' }]
    const b = [{ name: 'sessionid', host: '.doubao.com', value: 'v2' }]
    expect(__test__.doubaoBundleFingerprint(a)).not.toBe(__test__.doubaoBundleFingerprint(b))
  })

  it('落库腿只认 doubao + stdin', () => {
    expect(__test__.parseArgs(['--stdin']).error).toBeNull()
    expect(__test__.parseArgs(['--stdin', '--provider=doubao']).error).toBeNull()
    expect(__test__.parseArgs(['--stdin', '--provider=loomy']).error).toMatch(/doubao/)
    expect(__test__.parseArgs([]).error).toMatch(/stdin/)
  })
})

describe('豆包 uid 轮换后的掩码手机号归宿(2026-12-28 防重复建行)', () => {
  const row = (id: string, uid: string, enabled = true, name = '18643389808') => ({
    id,
    uid,
    name,
    isEnabled: enabled,
    ownerUserId: null,
  })

  it('uid_tt 轮换后按掩码手机号命中唯一启用行', () => {
    const rows = [row('old', 'auto:old', false), row('live', 'auto:new', true)]
    const t = __test__.selectPhoneMatchedTarget(rows, '186******08')
    expect(t.kind).toBe('row')
    if (t.kind === 'row') expect(t.row.id).toBe('live')
  })

  it('同号多条启用行保持 ambiguous,不猜行也不自动新建', () => {
    const rows = [row('a', 'auto:a'), row('b', 'auto:b')]
    const t = __test__.selectPhoneMatchedTarget(rows, '186******08')
    expect(t.kind).toBe('ambiguous')
    if (t.kind === 'ambiguous') expect(t.count).toBe(2)
  })

  it('掩码不匹配或缺少掩码时为 none,交由原自动入池路径', () => {
    const rows = [row('a', 'auto:a', true, '18643389808')]
    expect(__test__.selectPhoneMatchedTarget(rows, '199******60').kind).toBe('none')
    expect(__test__.selectPhoneMatchedTarget(rows, '').kind).toBe('none')
  })

  it('验票回全号时也按全号归位已有行,不再 auto-import 出重复豆包行', () => {
    const rows = [row('live', 'auto:old', true, '18643389808')]
    const t = __test__.selectPhoneMatchedTarget(rows, '18643389808')
    expect(t.kind).toBe('row')
    if (t.kind === 'row') expect(t.row.id).toBe('live')
    expect(__test__.selectPhoneMatchedTarget(rows, '19944895160').kind).toBe('none')
  })
})

describe('回灌新票后把号从死票判死态放回候选面(2026-12-28 根治)', () => {
  it('重置健康态为 unknown、清 tokenExpiresAt=判死时刻与旧错误,交 sweep 用新票复检', () => {
    expect(DOUBAO_APPLIED_HEALTH_RESET).toEqual({
      healthStatus: 'unknown',
      healthCheckedAt: null,
      consecutiveFailures: 0,
      lastErrorMessage: null,
      tokenExpiresAt: null,
    })
  })

  it('写库面携带重置键、人工摘除保持 manual、旧过期标记/明文残影一并清掉', () => {
    const src = readFileSync(
      new URL('../scripts/relay-doubao-session-sync.ts', import.meta.url),
      'utf8',
    )
    expect(src).toContain('...DOUBAO_APPLIED_HEALTH_RESET')
    expect(src).toMatch(/unschedulableSource.*manual/)
    expect(src).toContain("- 'importedExpired'")
    expect(src).toContain("- 'value'")
  })
})
