// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管运行三态「失败退避」镜像测试（2026-12-12 立）。
 *
 * 立因（真实浏览器实测）：首屏那次 `/api/agent-registry/runs` 挂在 api-client 的
 * 30 秒默认超时上，`inFlight` 被占死 ⇒ 30 秒轮询全被跳过 ⇒ 右栏「未同步」一直挂着，
 * 点一下刷新按钮立刻就好（同一份 load，只是重来一次）。
 *
 * 钉住两件事：
 *  ① 这次请求显式带 10 秒超时（不是吃默认 30 秒）；
 *  ② 失败后 3 秒自动补一次，成功即恢复 —— 不靠用户手点。
 */
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type * as PulseModule from '../use-master-run-pulse'

const fetchApiMock = vi.fn()
vi.mock('@ihui/api-client', () => ({
  fetchApi: (...args: unknown[]) => fetchApiMock(...args),
}))

// 2026-12-15：auth-poll-guard 改为依赖 auth store 后会连带加载 lib/api 的令牌注册，
// 与本用例要验证的轮询退避无关；直接把登录守卫固定为「已登录」，切断整条鉴权运行时。
const authState = vi.hoisted(() => ({ loggedIn: true }))

vi.mock('@/lib/auth-poll-guard', () => ({
  isPollingLoggedIn: () => authState.loggedIn,
  onPollingAuthChange: () => () => {},
}))

type PulseMod = typeof PulseModule
let mod: PulseMod

function Probe() {
  const pulse = mod.useMasterRunPulse()
  return (
    <span data-testid="v">
      {pulse.guest ? 'guest' : pulse.unavailable ? 'unavailable' : `ok:${pulse.active}`}
    </span>
  )
}

beforeEach(async () => {
  vi.resetModules()
  authState.loggedIn = true
  fetchApiMock.mockReset()
  vi.useFakeTimers()
  mod = await import('../use-master-run-pulse')
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('useMasterRunPulse 失败退避', () => {
  it('请求挂住时按 10 秒超时判失败，3 秒后退避重试成功，不再永远「未同步」', async () => {
    const seenTimeouts: Array<number | undefined> = []
    fetchApiMock
      .mockImplementationOnce((_url: string, opts: { timeoutMs?: number } = {}) => {
        seenTimeouts.push(opts.timeoutMs)
        return new Promise((_resolve, reject) => {
          setTimeout(() => reject(new Error('timeout')), opts.timeoutMs ?? 30_000)
        })
      })
      .mockResolvedValueOnce({ success: true, data: { items: [] } })

    render(<Probe />)
    expect(screen.getByTestId('v').textContent).toBe('unavailable')
    expect(seenTimeouts[0]).toBe(10_000)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000)
    })
    // 刚判失败：退避的 3 秒还没到，必须仍是未同步（不得把「还没重试」画成已恢复）
    expect(screen.getByTestId('v').textContent).toBe('unavailable')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_000)
    })
    expect(screen.getByTestId('v').textContent).toBe('ok:0')
    expect(fetchApiMock).toHaveBeenCalledTimes(2)
  })

  it('游客不发轮询请求，快照标 guest 而不是读取失败', () => {
    authState.loggedIn = false
    render(<Probe />)
    expect(screen.getByTestId('v').textContent).toBe('guest')
    expect(fetchApiMock).not.toHaveBeenCalled()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
