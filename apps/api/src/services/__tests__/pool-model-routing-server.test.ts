// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 服务端号池通道判定契约(2026-12-02 立)。
 *
 * 最关键的一条:只有「模型 id 带号池平台前缀」且「该用户名下确有可调度账号」才认 pool。
 * 平台模型 / auto / 无号用户一律不认,避免客户端伪造 channel 把平台模型送进 relay。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

const hoisted = vi.hoisted(() => ({
  rows: [] as Array<{ id: string }>,
  prefix: null as string | null,
}))

vi.mock('../../db/index.js', () => ({
  dbRead: {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => hoisted.rows,
        }),
      }),
    }),
  },
}))
vi.mock('@ihui/database', () => ({
  aiRelayAccountPool: new Proxy(
    {},
    { get: (_t, prop) => ({ __col: typeof prop === 'string' ? prop : String(prop) }) },
  ),
}))
vi.mock('../relay-account-forwarder.js', () => ({
  providerFromModelPrefix: () => hoisted.prefix,
}))
vi.mock('../relay-account-pool-scheduler.js', () => ({
  accountSchedulableCondition: () => ({ __cond: 'schedulable' }),
}))

import { isPoolChatModel } from '../pool-model-routing-server.js'

beforeEach(() => {
  hoisted.rows = []
  hoisted.prefix = null
})

describe('isPoolChatModel', () => {
  it('有平台前缀且名下有可调度账号 ⇒ 认号池', async () => {
    hoisted.prefix = 'workbuddy'
    hoisted.rows = [{ id: 'acc-1' }]
    await expect(isPoolChatModel('u-1', 'workbuddy/hy4flash-free')).resolves.toBe(true)
  })

  it('平台模型(无号池前缀)一律不认', async () => {
    hoisted.prefix = null
    hoisted.rows = [{ id: 'acc-1' }]
    await expect(isPoolChatModel('u-1', 'stepfun/step-3.7-flash')).resolves.toBe(false)
  })

  it('auto 不认号池,避免把自动路由锁进单通道', async () => {
    hoisted.prefix = 'workbuddy'
    hoisted.rows = [{ id: 'acc-1' }]
    await expect(isPoolChatModel('u-1', 'auto')).resolves.toBe(false)
  })

  it('没有可调度账号 ⇒ 不认(客户端伪造 channel 也进不来)', async () => {
    hoisted.prefix = 'workbuddy'
    hoisted.rows = []
    await expect(isPoolChatModel('u-1', 'workbuddy/hy4flash-free')).resolves.toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
