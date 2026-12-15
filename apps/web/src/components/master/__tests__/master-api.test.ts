// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, describe, expect, it, vi } from 'vitest'

/**
 * 总管请求壳的合流锁(2026-12-15 立)。
 *
 * 病灶:一个总管页里多个面板各自取同一份数据,同一瞬间相同 GET 打多次
 * (实测 `definitions/<id>` 同 id 2 次、`unified` 2 次),单页调用量 60~90 次,
 * 按用户限流桶(600/min)几十秒见 429。
 * 纪律:飞行中的相同 GET 只发一次,结束即摘牌(不留缓存);写请求永不合流。
 */
const h = vi.hoisted(() => ({ apiOrThrow: vi.fn() }))

vi.mock('@ihui/api-client', () => ({ apiOrThrow: h.apiOrThrow }))

type Resolver = (value: unknown) => void
const pending: Resolver[] = []

function deferred(): Promise<unknown> {
  return new Promise((resolve) => {
    pending.push(resolve)
  })
}

afterEach(() => {
  h.apiOrThrow.mockReset()
  pending.length = 0
})

describe('masterApi — 同 URL 并发合流', () => {
  it('飞行中的相同 GET 只发一次,两个调用拿到同一结果', async () => {
    h.apiOrThrow.mockImplementation(() => deferred())
    const { masterApi } = await import('../master-api')

    const first = masterApi<{ ok: boolean }>('/api/agent-registry/unified')
    const second = masterApi<{ ok: boolean }>('/api/agent-registry/unified')
    expect(h.apiOrThrow).toHaveBeenCalledTimes(1)

    pending[0]?.({ ok: true })
    await expect(first).resolves.toEqual({ ok: true })
    await expect(second).resolves.toEqual({ ok: true })
  })

  it('请求结束后立刻摘牌,下一次调用重新发', async () => {
    h.apiOrThrow.mockResolvedValue({ n: 1 })
    const { masterApi } = await import('../master-api')

    await masterApi('/api/agent-registry/runs?limit=20&excludeHidden=1')
    await masterApi('/api/agent-registry/runs?limit=20&excludeHidden=1')
    expect(h.apiOrThrow).toHaveBeenCalledTimes(2)
  })

  it('写请求不与同路径 GET 合流', async () => {
    h.apiOrThrow.mockImplementation(() => deferred())
    const { masterApi } = await import('../master-api')

    void masterApi('/api/agent-registry/definitions/x/disable', { method: 'POST' })
    void masterApi('/api/agent-registry/definitions/x/disable', { method: 'POST' })
    expect(h.apiOrThrow).toHaveBeenCalledTimes(2)
  })

  it('失败同样摘牌,不会把错误粘在后续调用上', async () => {
    h.apiOrThrow.mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce({ ok: true })
    const { masterApi } = await import('../master-api')

    await expect(masterApi('/api/master/profile')).rejects.toThrow('boom')
    await expect(masterApi('/api/master/profile')).resolves.toEqual({ ok: true })
    expect(h.apiOrThrow).toHaveBeenCalledTimes(2)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
