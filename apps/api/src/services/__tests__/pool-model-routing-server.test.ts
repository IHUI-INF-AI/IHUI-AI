// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 服务端号池通道判定契约(2026-12-02 立,2026-12-03 收紧到目录逐字命中)。
 *
 * 最关键的一条:模型 id 必须逐字命中当前用户统一号池目录,才认 pool。
 * 只凭平台前缀 + 有账号就放行会把号池账号当任意上游模型代理;目录异常一律 fail-closed。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

const hoisted = vi.hoisted(() => ({
  models: [] as Array<{ id: string }>,
  error: false,
  opts: null as unknown,
}))

vi.mock('../relay-account-pool-service.js', () => ({
  listUserPoolModels: async (
    _userId: string,
    opts: unknown,
  ): Promise<Array<{ id: string }>> => {
    hoisted.opts = opts
    if (hoisted.error) throw new Error('pool catalog down')
    return hoisted.models
  },
}))

import { isPoolChatModel } from '../pool-model-routing-server.js'

beforeEach(() => {
  hoisted.models = []
  hoisted.error = false
  hoisted.opts = null
})

describe('isPoolChatModel', () => {
  it('模型 id 逐字命中当前号池目录 ⇒ 认号池,且目录取全量可用面', async () => {
    hoisted.models = [{ id: 'workbuddy/hy4flash-free' }]
    await expect(isPoolChatModel('u-hit', 'workbuddy/hy4flash-free')).resolves.toBe(true)
    expect(hoisted.opts).toEqual({ includeOpsPool: true })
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
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
