// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 模型选择器聚合契约(2026-12-03 立)。
 *
 * 锁三件事:
 * 1. 切换键过滤:我的号池只留 personal;平台+运营池留 platform + ops;
 * 2. 同名模型按 modelKey 聚成一行,不按接入端口拆成多条同名项;
 * 3. 发送值:平台优先平台句柄;同档多号池端口改用裸名,交给服务端跨端口选号。
 */
import { describe, it, expect } from 'vitest'
import type { ModelOption } from '../model-tier-utils'
import {
  filterRoutesByScope,
  groupModelRoutes,
  hasPersonalPoolRoutes,
  isModelValueSendable,
  resolveSendableReplacement,
  POOL_SCOPE_GROUP_VENDOR,
} from '../model-route-groups'

function route(overrides: Partial<ModelOption> & Pick<ModelOption, 'value'>): ModelOption {
  return {
    label: overrides.value,
    channel: 'platform',
    ...overrides,
  }
}

const platformRow = route({
  value: 'deepseek/deepseek-v4-flash',
  label: 'DeepSeek V4',
  channel: 'platform',
  vendor: 'deepseek',
  provider: 'deepseek',
  modelKey: '|deepseek-v4-flash',
  bareModel: 'deepseek-v4-flash',
})

const opsRow = route({
  value: 'workbuddy/deepseek-v4-flash',
  label: 'DeepSeek V4',
  channel: 'pool',
  poolScope: 'ops',
  vendor: 'workbuddy',
  provider: 'workbuddy',
  modelKey: '|deepseek-v4-flash',
  bareModel: 'deepseek-v4-flash',
  accountCount: 2,
})

const personalTrae = route({
  value: 'trae/gpt-5.4',
  label: 'GPT-5.4',
  channel: 'pool',
  poolScope: 'personal',
  vendor: 'trae',
  provider: 'trae',
  modelKey: '|gpt-5.4',
  bareModel: 'gpt-5.4',
  accountCount: 1,
})

const personalWorkbuddy = route({
  value: 'workbuddy/gpt-5.4',
  label: 'GPT-5.4',
  channel: 'pool',
  poolScope: 'personal',
  vendor: 'workbuddy',
  provider: 'workbuddy',
  modelKey: '|gpt-5.4',
  bareModel: 'gpt-5.4',
  accountCount: 2,
})

const personalDeepseek = route({
  value: 'workbuddy/deepseek-v4-flash',
  label: 'DeepSeek V4',
  channel: 'pool',
  poolScope: 'personal',
  vendor: 'workbuddy',
  provider: 'workbuddy',
  modelKey: '|deepseek-v4-flash',
  bareModel: 'deepseek-v4-flash',
  accountCount: 3,
})

describe('filterRoutesByScope', () => {
  const all = [platformRow, opsRow, personalTrae]

  it('我的号池:只留 personal 号池路线', () => {
    expect(filterRoutesByScope(all, 'personal').map((o) => o.value)).toEqual(['trae/gpt-5.4'])
  })

  it('平台+运营池:留平台路线与 ops 号池路线,不留个人号池', () => {
    expect(filterRoutesByScope(all, 'ops').map((o) => o.value)).toEqual([
      'deepseek/deepseek-v4-flash',
      'workbuddy/deepseek-v4-flash',
    ])
  })

  it('管理员全量视图:个人与平台运维都保留平台+个人+运营池全部通道', () => {
    expect(filterRoutesByScope(all, 'personal', true).map((o) => o.value)).toEqual([
      'deepseek/deepseek-v4-flash',
      'workbuddy/deepseek-v4-flash',
      'trae/gpt-5.4',
    ])
    expect(filterRoutesByScope(all, 'ops', true).map((o) => o.value)).toEqual([
      'deepseek/deepseek-v4-flash',
      'workbuddy/deepseek-v4-flash',
      'trae/gpt-5.4',
    ])
  })
})

describe('groupModelRoutes', () => {
  it('平台与运营池同名 ⇒ 一行两通道,发送优先平台句柄', () => {
    const rows = groupModelRoutes([opsRow, platformRow], 'ops')
    expect(rows).toHaveLength(1)
    const row = rows[0]!
    expect(row.value).toBe('deepseek/deepseek-v4-flash')
    expect(row.channel).toBe('platform')
    expect(row.modelKey).toBe('|deepseek-v4-flash')
    expect(row.routeCount).toBe(2)
    expect(row.accountCount).toBe(2)
    expect(row.vendor).toBe('deepseek')
    expect(row.routes?.map((r) => [r.id, r.channel])).toEqual([
      ['deepseek/deepseek-v4-flash', 'platform'],
      ['workbuddy/deepseek-v4-flash', 'pool'],
    ])
  })

  it('同一档多个号池端口 ⇒ 聚成一行并发送裸名,由服务端跨端口选号', () => {
    const rows = groupModelRoutes([personalWorkbuddy, personalTrae], 'personal')
    expect(rows).toHaveLength(1)
    const row = rows[0]!
    expect(row.value).toBe('gpt-5.4')
    expect(row.channel).toBe('pool')
    expect(row.poolScope).toBe('personal')
    expect(row.routeCount).toBe(2)
    expect(row.accountCount).toBe(3)
    expect(row.vendor).toBe(POOL_SCOPE_GROUP_VENDOR.personal)
    expect(row.routes?.map((r) => r.provider).sort()).toEqual(['trae', 'workbuddy'])
  })

  it('平台腿额度耗尽而运营池腿健康 ⇒ 首选运营池,整行不跟着平台判死', () => {
    const deadPlatform = route({
      ...platformRow,
      healthReason: 'quota',
      healthError: '平台额度已尽',
    })
    const rows = groupModelRoutes([deadPlatform, opsRow], 'ops')
    expect(rows).toHaveLength(1)
    const row = rows[0]!
    expect(row.value).toBe('workbuddy/deepseek-v4-flash')
    expect(row.channel).toBe('pool')
    expect(row.poolScope).toBe('ops')
    expect(row.vendor).toBe(POOL_SCOPE_GROUP_VENDOR.ops)
    // 展示顺序仍平台在前,但首选发送已切到可用的号池腿
    expect(row.routes?.[0]?.channel).toBe('platform')
    expect(row.routeCount).toBe(2)
  })

  it('同身份但各端口上游名不一致 ⇒ 不跨端口,发送首选真实句柄', () => {
    const alternateName = route({
      ...personalWorkbuddy,
      value: 'workbuddy/openai/gpt-5.4',
      bareModel: 'openai/gpt-5.4',
    })
    const rows = groupModelRoutes([personalTrae, alternateName], 'personal')
    expect(rows).toHaveLength(1)
    expect(rows[0]?.routeCount).toBe(2)
    // 两个端口名字不同,不能拿任一裸名去喂另一个端口
    expect(rows[0]?.value).toBe(rows[0]?.routes?.[0]?.id)
    expect(rows[0]?.value).not.toBe('gpt-5.4')
  })

  it('同一上游名只有大小写差异 ⇒ 仍聚成一行并跨端口,发首选端口自己的拼法', () => {
    const traeLower = route({
      ...personalTrae,
      value: 'trae/glm-5.3-flash',
      label: 'GLM-5.3-Flash',
      modelKey: '|glm-5.3-flash',
      bareModel: 'glm-5.3-flash',
    })
    const loomyUpper = route({
      ...personalWorkbuddy,
      value: 'loomy/GLM-5.3-Flash',
      label: 'GLM-5.3-Flash',
      provider: 'loomy',
      modelKey: '|glm-5.3-flash',
      bareModel: 'GLM-5.3-Flash',
    })
    const rows = groupModelRoutes([traeLower, loomyUpper], 'personal')
    expect(rows).toHaveLength(1)
    expect(rows[0]?.routeCount).toBe(2)
    // 大小写不是「另一个模型」;发送首选端口自己的真实拼法,另一端口由服务端快照换名
    expect(rows[0]?.value).toBe('glm-5.3-flash')
  })

  it('单端口号池仍发送真实句柄,不提前降级成裸名', () => {
    const rows = groupModelRoutes([personalTrae], 'personal')
    expect(rows).toHaveLength(1)
    expect(rows[0]?.value).toBe('trae/gpt-5.4')
    expect(rows[0]?.vendor).toBe(POOL_SCOPE_GROUP_VENDOR.personal)
  })

  it('运营池独有模型归运营池分组', () => {
    const rows = groupModelRoutes([opsRow], 'ops')
    expect(rows).toHaveLength(1)
    expect(rows[0]?.value).toBe('workbuddy/deepseek-v4-flash')
    expect(rows[0]?.channel).toBe('pool')
    expect(rows[0]?.vendor).toBe(POOL_SCOPE_GROUP_VENDOR.ops)
  })

  it('管理员个人档全量视图:平台+运营池同名仍由平台优先，运营池行保留真实 poolScope', () => {
    const merged = groupModelRoutes([opsRow, platformRow], 'personal', true)
    expect(merged).toHaveLength(1)
    expect(merged[0]?.value).toBe('deepseek/deepseek-v4-flash')
    expect(merged[0]?.channel).toBe('platform')

    const opsOnly = groupModelRoutes([opsRow], 'personal', true)
    expect(opsOnly).toHaveLength(1)
    expect(opsOnly[0]?.channel).toBe('pool')
    expect(opsOnly[0]?.poolScope).toBe('ops')
    expect(opsOnly[0]?.vendor).toBe(POOL_SCOPE_GROUP_VENDOR.ops)
  })

  it('管理员个人档全量视图:平台与本人号池同名优先本人号池，避免误扣平台额度', () => {
    const merged = groupModelRoutes([platformRow, personalDeepseek], 'personal', true)
    expect(merged).toHaveLength(1)
    const row = merged[0]!
    expect(row.value).toBe('workbuddy/deepseek-v4-flash')
    expect(row.channel).toBe('pool')
    expect(row.poolScope).toBe('personal')
    expect(row.vendor).toBe(POOL_SCOPE_GROUP_VENDOR.personal)
    expect(row.routes?.map((r) => [r.id, r.channel])).toEqual([
      ['workbuddy/deepseek-v4-flash', 'pool'],
      ['deepseek/deepseek-v4-flash', 'platform'],
    ])
  })

  it('管理员个人档:本人号池不可用而平台可用时回落平台路线', () => {
    const deadPersonal = route({ ...personalDeepseek, healthReason: 'quota' })
    const merged = groupModelRoutes([platformRow, deadPersonal], 'personal', true)
    expect(merged).toHaveLength(1)
    expect(merged[0]?.value).toBe('deepseek/deepseek-v4-flash')
    expect(merged[0]?.channel).toBe('platform')
  })
})

describe('hasPersonalPoolRoutes', () => {
  it('没有个人号池通道 ⇒ 切换键应置灰', () => {
    expect(hasPersonalPoolRoutes([platformRow, opsRow])).toBe(false)
    expect(hasPersonalPoolRoutes([platformRow, opsRow, personalTrae])).toBe(true)
  })
})

describe('当前归属档可发送性自检(2027-01-03 立)', () => {
  const personalOnlyGlm = route({
    value: 'codearts/glm-5.4',
    label: 'GLM 5.4',
    channel: 'pool',
    poolScope: 'personal',
    provider: 'codearts',
    modelKey: '|glm-5.4',
    bareModel: 'glm-5.4',
  })
  const opsGlm = route({
    value: 'glm-5.4',
    label: 'GLM 5.4',
    channel: 'pool',
    poolScope: 'ops',
    provider: 'workbuddy',
    modelKey: '|glm-5.4',
    bareModel: 'glm-5.4',
  })

  it('精确句柄只在个人档时,运营档判为不可发送', () => {
    expect(isModelValueSendable([personalOnlyGlm, opsGlm], 'codearts/glm-5.4', 'ops')).toBe(false)
    expect(isModelValueSendable([personalOnlyGlm, opsGlm], 'codearts/glm-5.4', 'personal')).toBe(true)
  })

  it('同款裸名在当前档有通道时可发送', () => {
    expect(isModelValueSendable([personalOnlyGlm, opsGlm], 'glm-5.4', 'ops')).toBe(true)
    expect(isModelValueSendable([platformRow, opsRow], 'deepseek-v4-flash', 'ops')).toBe(true)
  })

  it('不可发送时优先迁到当前档同款可用句柄', () => {
    expect(resolveSendableReplacement([personalOnlyGlm, opsGlm], 'codearts/glm-5.4', 'ops')).toEqual({
      value: 'glm-5.4',
      channel: 'pool',
      poolScope: 'ops',
    })
  })

  it('当前档没有同款模型时返回 null(调用方回自动选择)', () => {
    expect(
      resolveSendableReplacement([personalOnlyGlm, opsRow], 'codearts/glm-5.4', 'ops'),
    ).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
