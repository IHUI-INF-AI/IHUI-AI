// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 服务端号池通道判定契约(2026-12-02 立,2026-12-03 扩成通道快照 + 归属档)。
 *
 * 最关键的一条:模型 id 必须逐字命中当前用户统一号池目录,才认 pool。
 * 只凭平台前缀 + 有账号就放行会把号池账号当任意上游模型代理;目录异常一律 fail-closed。
 * 2026-12-03:目录快照带 personal/ops 归属档;传 scope 时必须命中该档,不能串档。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

const hoisted = vi.hoisted(() => ({
  models: [] as Array<Record<string, unknown>>,
  error: false,
  opts: null as unknown,
}))

vi.mock('../relay-account-pool-service.js', () => ({
  listUserPoolModels: async (
    _userId: string,
    opts: unknown,
  ): Promise<Array<Record<string, unknown>>> => {
    hoisted.opts = opts
    if (hoisted.error) throw new Error('pool catalog down')
    return hoisted.models
  },
}))

import {
  isPoolChatModel,
  poolProvidersForBareModel,
  poolUpstreamModelsForModel,
} from '../pool-model-routing-server.js'

beforeEach(() => {
  hoisted.models = []
  hoisted.error = false
  hoisted.opts = null
})

describe('isPoolChatModel', () => {
  it('模型 id 逐字命中当前号池目录 ⇒ 认号池,且目录取全量可用面并拆档', async () => {
    hoisted.models = [{ id: 'workbuddy/hy4flash-free' }]
    await expect(isPoolChatModel('u-hit', 'workbuddy/hy4flash-free')).resolves.toBe(true)
    expect(hoisted.opts).toEqual({ includeOpsPool: true, splitScopes: true })
  })

  it('前缀合法但 id 不在当前目录 ⇒ 不认,避免把号池账号当任意上游模型代理', async () => {
    hoisted.models = [{ id: 'workbuddy/hy4flash-free' }]
    await expect(isPoolChatModel('u-prefix', 'workbuddy/not-in-catalog')).resolves.toBe(false)
  })

  it('auto 不认号池,避免把自动路由锁进单通道', async () => {
    hoisted.models = [{ id: 'workbuddy/hy4flash-free' }]
    await expect(isPoolChatModel('u-auto', 'auto')).resolves.toBe(false)
  })

  it('目录为空 ⇒ 不认(客户端伪造 channel 也进不来)', async () => {
    hoisted.models = []
    await expect(isPoolChatModel('u-empty', 'workbuddy/hy4flash-free')).resolves.toBe(false)
  })

  it('目录读取失败 ⇒ fail-closed,不猜通道', async () => {
    hoisted.error = true
    await expect(isPoolChatModel('u-error', 'workbuddy/hy4flash-free')).resolves.toBe(false)
  })

  it('带归属档:只命中该档的通道,同一模型另一档不算', async () => {
    hoisted.models = [
      {
        id: 'workbuddy/hy4flash-free',
        provider: 'workbuddy',
        bareModel: 'hy4flash-free',
        poolScope: 'personal',
      },
    ]
    await expect(
      isPoolChatModel('u-scope-me', 'workbuddy/hy4flash-free', 'personal'),
    ).resolves.toBe(true)
    await expect(isPoolChatModel('u-scope-me', 'workbuddy/hy4flash-free', 'ops')).resolves.toBe(
      false,
    )
  })

  it('精确句柄不能借同名模型的另一档通道放行(绝不串档)', async () => {
    hoisted.models = [
      {
        id: 'workbuddy/hy4flash-free',
        provider: 'workbuddy',
        bareModel: 'hy4flash-free',
        poolScope: 'personal',
      },
      {
        id: 'trae/hy4flash-free',
        provider: 'trae',
        bareModel: 'hy4flash-free',
        poolScope: 'ops',
      },
    ]
    // 个人句柄在运营档不得因同名运营通道存在而放行;反之亦然。
    await expect(isPoolChatModel('u-cross-scope', 'workbuddy/hy4flash-free', 'ops')).resolves.toBe(
      false,
    )
    await expect(isPoolChatModel('u-cross-scope', 'trae/hy4flash-free', 'personal')).resolves.toBe(
      false,
    )
    await expect(
      isPoolChatModel('u-cross-scope', 'workbuddy/hy4flash-free', 'personal'),
    ).resolves.toBe(true)
    await expect(isPoolChatModel('u-cross-scope', 'trae/hy4flash-free', 'ops')).resolves.toBe(true)
  })

  it('聚合行发送裸名:按裸名跨端口命中,并服从归属档', async () => {
    hoisted.models = [
      {
        id: 'trae/hy4flash-free',
        provider: 'trae',
        bareModel: 'hy4flash-free',
        poolScope: 'ops',
      },
      {
        id: 'workbuddy/hy4flash-free',
        provider: 'workbuddy',
        bareModel: 'hy4flash-free',
        poolScope: 'ops',
      },
      {
        id: 'qoder/hy4flash-free',
        provider: 'qoder',
        bareModel: 'hy4flash-free',
        poolScope: 'personal',
      },
    ]
    await expect(isPoolChatModel('u-bare', 'hy4flash-free', 'ops')).resolves.toBe(true)
    await expect(isPoolChatModel('u-bare', 'hy4flash-free', 'personal')).resolves.toBe(true)
    expect(poolProvidersForBareModel('u-bare', 'hy4flash-free', 'ops')).toEqual([
      'trae',
      'workbuddy',
    ])
    expect(poolProvidersForBareModel('u-bare', 'hy4flash-free', 'personal')).toEqual(['qoder'])
  })

  it('同一上游名大小写不同:按裸名仍能跨端口,并带回各端口自己的真实拼法', async () => {
    hoisted.models = [
      {
        id: 'trae/glm-5.3-flash',
        provider: 'trae',
        bareModel: 'glm-5.3-flash',
        poolScope: 'ops',
      },
      {
        id: 'loomy/GLM-5.3-Flash',
        provider: 'loomy',
        bareModel: 'GLM-5.3-Flash',
        poolScope: 'ops',
      },
    ]
    await expect(isPoolChatModel('u-case', 'glm-5.3-flash', 'ops')).resolves.toBe(true)
    const upstreams = poolUpstreamModelsForModel('u-case', 'glm-5.3-flash', 'ops')
    expect([...upstreams.entries()]).toEqual([
      ['trae', 'glm-5.3-flash'],
      ['loomy', 'GLM-5.3-Flash'],
    ])
  })

  it('上游名自带厂商命名空间时仍能按真实裸名跨端口命中', async () => {
    hoisted.models = [
      {
        id: 'trae/deepseek/deepseek-v4',
        provider: 'trae',
        bareModel: 'deepseek/deepseek-v4',
        poolScope: 'ops',
      },
      {
        id: 'workbuddy/deepseek/deepseek-v4',
        provider: 'workbuddy',
        bareModel: 'deepseek/deepseek-v4',
        poolScope: 'ops',
      },
    ]
    await expect(isPoolChatModel('u-slash', 'deepseek/deepseek-v4', 'ops')).resolves.toBe(true)
    expect(poolProvidersForBareModel('u-slash', 'deepseek/deepseek-v4', 'ops')).toEqual([
      'trae',
      'workbuddy',
    ])
  })
})

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
