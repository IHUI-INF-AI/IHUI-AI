// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 自动模式「一个模型名一条候选、跨端口/跨归属档串联」的纯判据测试。
 * 2026-12-03 立:用户要求选「自动」时不再按端口暴露同名模型,后台自行串联。
 */

import { describe, expect, it } from 'vitest'

import {
  buildAutoPoolCandidates,
  isKnownGoodAutoCandidate,
  pickSameModelPoolFallback,
} from '../src/services/chat-auto-resolve.js'

describe('isKnownGoodAutoCandidate(自动模式优先预检 default 行)', () => {
  it('目录 default 行(裸 id 或带 provider 前缀)命中', () => {
    expect(isKnownGoodAutoCandidate({ requestModel: 'default', handle: 'cursor/default' })).toBe(true)
    expect(isKnownGoodAutoCandidate({ requestModel: 'workbuddy/default', handle: 'default' })).toBe(true)
  })

  it('其他模型不误判', () => {
    expect(
      isKnownGoodAutoCandidate({
        requestModel: 'person-deepseek-v4-1-flash-261017',
        handle: 'doubao/person-deepseek-v4-1-flash-261017',
      }),
    ).toBe(false)
    expect(isKnownGoodAutoCandidate({ requestModel: 'auto', handle: 'workbuddy/auto' })).toBe(false)
  })
})

describe('buildAutoPoolCandidates(自动候选链)', () => {
  it('同一裸模型挂 3 个反代端口 ⇒ 合成 1 条,发裸名让执行层跨端口', () => {
    const rows = [
      { id: 'trae/glm-5.3-flash', provider: 'trae', bareModel: 'glm-5.3-flash', poolScope: 'personal' as const },
      { id: 'workbuddy/glm-5.3-flash', provider: 'workbuddy', bareModel: 'glm-5.3-flash', poolScope: 'personal' as const },
      { id: 'zcode/glm-5.3-flash', provider: 'zcode', bareModel: 'glm-5.3-flash', poolScope: 'personal' as const },
    ]
    const out = buildAutoPoolCandidates(rows)
    expect(out).toHaveLength(1)
    expect(out[0]).toMatchObject({
      requestModel: 'glm-5.3-flash',
      source: 'own',
      poolScope: 'personal',
    })
  })

  it('大小写不同的同一模型也合成一条', () => {
    const rows = [
      { id: 'trae/glm-5.3-flash', provider: 'trae', bareModel: 'glm-5.3-flash', poolScope: 'personal' as const },
      { id: 'loomy/GLM-5.3-Flash', provider: 'loomy', bareModel: 'GLM-5.3-Flash', poolScope: 'personal' as const },
    ]
    expect(buildAutoPoolCandidates(rows)).toHaveLength(1)
  })

  it('单端口保留真实句柄,不降级成裸名', () => {
    const rows = [
      { id: 'cursor/composer-2.5', provider: 'cursor', bareModel: 'composer-2.5', poolScope: 'personal' as const },
    ]
    const out = buildAutoPoolCandidates(rows)
    expect(out[0]?.requestModel).toBe('cursor/composer-2.5')
  })

  it('单端口真实目录 id 为裸名时原样保留,不补出目录里不存在的 provider 前缀', () => {
    const rows = [{ id: 'composer-2.5', provider: 'cursor', bareModel: 'composer-2.5', poolScope: 'personal' as const }]
    const out = buildAutoPoolCandidates(rows)
    expect(out[0]?.requestModel).toBe('composer-2.5')
  })

  it('本人池与运营池同模型各留一条,本人池排前', () => {
    const rows = [
      { id: 'trae/glm-5.3-flash', provider: 'trae', bareModel: 'glm-5.3-flash', poolScope: 'ops' as const },
      { id: 'zcode/glm-5.3-flash', provider: 'zcode', bareModel: 'glm-5.3-flash', poolScope: 'personal' as const },
    ]
    const out = buildAutoPoolCandidates(rows)
    expect(out).toHaveLength(2)
    expect(out.map((c) => c.source)).toEqual(['own', 'ops'])
    expect(out[0]?.requestModel).toBe('zcode/glm-5.3-flash')
  })
})

describe('pickSameModelPoolFallback(选模不可用时的同款回退,2027-01-03 立)', () => {
  const rows = [
    { id: 'codearts/glm-5.4', provider: 'codearts', bareModel: 'glm-5.4', poolScope: 'personal' as const },
    { id: 'trae/glm-5.4', provider: 'trae', bareModel: 'glm-5.4', poolScope: 'ops' as const },
    { id: 'workbuddy/glm-5.4', provider: 'workbuddy', bareModel: 'glm-5.4', poolScope: 'ops' as const },
  ]

  it('精确句柄只在个人档:运营档回退到同名裸模型跨端口发送', () => {
    const ops = pickSameModelPoolFallback(rows, 'codearts/glm-5.4', 'ops')
    expect(ops).toMatchObject({ requestModel: 'glm-5.4', poolScope: 'ops', source: 'ops' })
  })

  it('同一归属档内保持真实句柄', () => {
    const personal = pickSameModelPoolFallback(rows, 'codearts/glm-5.4', 'personal')
    expect(personal?.requestModel).toBe('codearts/glm-5.4')
    expect(personal?.poolScope).toBe('personal')
  })

  it('不跨归属档借用别的档通道', () => {
    const personalOnly = rows.filter((r) => r.poolScope === 'personal')
    expect(pickSameModelPoolFallback(personalOnly, 'codearts/glm-5.4', 'ops')).toBeNull()
  })

  it('当前档没有同款模型时返回 null(调用方走自动候选链)', () => {
    const other = [{ id: 'trae/glm-5.3-flash', provider: 'trae', bareModel: 'glm-5.3-flash', poolScope: 'ops' as const }]
    expect(pickSameModelPoolFallback(other, 'codearts/glm-5.4', 'ops')).toBeNull()
  })
})
