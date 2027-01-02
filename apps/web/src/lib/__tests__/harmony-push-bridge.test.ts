import { afterEach, describe, expect, it, vi } from 'vitest'

import { unregisterHarmonyPushBeforeLogout } from '../harmony-push-bridge'

type TestWindow = Window & {
  ihuiHarmonyPush?: { unregister?: () => Promise<boolean> | number }
}

afterEach(() => {
  delete (window as TestWindow).ihuiHarmonyPush
})

describe('unregisterHarmonyPushBeforeLogout', () => {
  it('普通浏览器没有原生桥时立即返回', async () => {
    await expect(unregisterHarmonyPushBeforeLogout()).resolves.toBeUndefined()
  })

  it('有原生桥时等待注销完成', async () => {
    let finish: (value: boolean) => void = () => {}
    const unregister = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          finish = resolve
        }),
    )
    ;(window as TestWindow).ihuiHarmonyPush = { unregister }

    let done = false
    const pending = unregisterHarmonyPushBeforeLogout(500).then(() => {
      done = true
    })
    await Promise.resolve()
    expect(unregister).toHaveBeenCalledTimes(1)
    expect(done).toBe(false)

    finish(true)
    await pending
    expect(done).toBe(true)
  })

  it('原生桥超时不阻塞登出', async () => {
    ;(window as TestWindow).ihuiHarmonyPush = {
      unregister: () => new Promise<boolean>(() => {}),
    }
    await expect(unregisterHarmonyPushBeforeLogout(10)).resolves.toBeUndefined()
  })

  it('原生桥失败或同步抛错不阻塞登出', async () => {
    ;(window as TestWindow).ihuiHarmonyPush = {
      unregister: async () => {
        throw new Error('bridge failed')
      },
    }
    await expect(unregisterHarmonyPushBeforeLogout()).resolves.toBeUndefined()

    ;(window as TestWindow).ihuiHarmonyPush = {
      unregister: () => {
        throw new Error('sync failure')
      },
    }
    await expect(unregisterHarmonyPushBeforeLogout()).resolves.toBeUndefined()
  })

  it('鸿蒙同步代理返回状态码时轮询到注销完成再返回', async () => {
    const states = [1, 1, 2]
    const unregister = vi.fn(() => states.shift() ?? 2)
    ;(window as TestWindow).ihuiHarmonyPush = { unregister }

    await expect(unregisterHarmonyPushBeforeLogout(500)).resolves.toBeUndefined()
    expect(unregister).toHaveBeenCalledTimes(3)
  })

  it('鸿蒙同步代理一直返回注销中时按超时退出', async () => {
    const unregister = vi.fn(() => 1)
    ;(window as TestWindow).ihuiHarmonyPush = { unregister }

    await expect(unregisterHarmonyPushBeforeLogout(20)).resolves.toBeUndefined()
    expect(unregister.mock.calls.length).toBeGreaterThan(1)
  })

  it('默认超时覆盖弱网首次失败后的重试窗口', async () => {
    vi.useFakeTimers()
    try {
      const start = Date.now()
      const calls: number[] = []
      const unregister = vi.fn(() => {
        calls.push(Date.now())
        return Date.now() - start >= 3500 ? 2 : 1
      })
      ;(window as TestWindow).ihuiHarmonyPush = { unregister }

      const pending = unregisterHarmonyPushBeforeLogout()
      await vi.advanceTimersByTimeAsync(4500)
      await pending
      expect(calls.length).toBeGreaterThan(1)
      expect(calls[calls.length - 1]! - start).toBeGreaterThanOrEqual(3500)
    } finally {
      vi.useRealTimers()
    }
  })

  it('两套 Web 登出入口先后触发时合并为一次原生调用', async () => {
    let finish: (value: boolean) => void = () => {}
    const unregister = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          finish = resolve
        }),
    )
    ;(window as TestWindow).ihuiHarmonyPush = { unregister }

    const first = unregisterHarmonyPushBeforeLogout(500)
    const second = unregisterHarmonyPushBeforeLogout(500)
    await Promise.resolve()
    expect(unregister).toHaveBeenCalledTimes(1)

    finish(true)
    await Promise.all([first, second])
  })
})
