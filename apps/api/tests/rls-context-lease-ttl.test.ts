// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 2026-12-18 池饿死根治判据:上下文租约的**独立池 + 持有上限**。
 *
 * 背景(生产实测 2026-12-18 03:05–03:20):旧实现每请求从主池 reserve 一条连接并持有到
 * 响应结束,10 个并发的长请求(LLM 往返 60s+)就把主池 10 条连接占成租约,其它查询排队
 * 60–130s、/v1 全 503。修复后租约走独立池且最长持有 10s,到期自动复位并归还。
 *
 * 纯单测(假时钟 + 假 executor),不依赖真库:
 *   ① 持有上限到期 ⇒ 自动复位一次并归还一次;之后响应出口再 close() 不重复;
 *   ② 正常短请求先 close() ⇒ 取消定时器,到期不重复执行;
 *   ③ 并发 close(定时器与响应同时到)⇒ 复位/归还仍只发生一次。
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createContextLease, resolveContextLeasePoolMax } from '../src/plugins/rls-context.js'

type LeaseArgs = Parameters<typeof createContextLease>

function makeRig(holdMs: number) {
  const release = vi.fn()
  const calls: unknown[] = []
  const reserved = { release } as unknown as LeaseArgs[0]
  const executor = {
    execute: async (q: unknown) => {
      calls.push(q)
      return [] as never
    },
  } as unknown as LeaseArgs[1]
  const lease = createContextLease(reserved, executor, holdMs)
  return { release, calls, lease }
}

describe('上下文租约持有上限(2026-12-18 池饿死根治)', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('① 到期自动复位并归还,响应出口迟到的 close() 不重复', async () => {
    vi.useFakeTimers()
    const { release, calls, lease } = makeRig(10_000)
    expect(release).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(9_999)
    expect(release).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(calls.length).toBe(1)
    expect(release).toHaveBeenCalledTimes(1)
    // 长请求晚些结束,onResponse 再走一次 close():幂等
    await lease.close()
    expect(calls.length).toBe(1)
    expect(release).toHaveBeenCalledTimes(1)
  })

  it('② 正常短请求先 close():取消定时器,到点不重复执行', async () => {
    vi.useFakeTimers()
    const { release, calls, lease } = makeRig(10_000)
    await lease.close()
    expect(calls.length).toBe(1)
    expect(release).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(30_000)
    expect(calls.length).toBe(1)
    expect(release).toHaveBeenCalledTimes(1)
  })

  it('③ 并发 close(定时器与响应同刻)只复位、只归还一次', async () => {
    vi.useFakeTimers()
    const { release, calls, lease } = makeRig(1_000)
    const a = lease.close()
    const b = lease.close()
    await vi.advanceTimersByTimeAsync(5_000)
    await Promise.all([a, b])
    expect(calls.length).toBe(1)
    expect(release).toHaveBeenCalledTimes(1)
  })
})

describe('上下文租约池上限（2026-12-18 扩容）', () => {
  afterEach(() => {
    delete process.env.CONTEXT_LEASE_POOL_MAX
  })

  it('默认 32；CONTEXT_LEASE_POOL_MAX 可覆盖；非法值回落默认', () => {
    delete process.env.CONTEXT_LEASE_POOL_MAX
    expect(resolveContextLeasePoolMax()).toBe(32)
    process.env.CONTEXT_LEASE_POOL_MAX = '48'
    expect(resolveContextLeasePoolMax()).toBe(48)
    for (const bad of ['0', '-8', 'abc', '']) {
      process.env.CONTEXT_LEASE_POOL_MAX = bad
      expect(resolveContextLeasePoolMax()).toBe(32)
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
