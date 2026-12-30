// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import * as React from 'react'
import { act, cleanup, render, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  update: vi.fn(),
}))

vi.mock('@ihui/api-client', () => ({
  getSidebarLayoutPreference: mocks.get,
  updateSidebarLayoutPreference: mocks.update,
}))

import { useSidebarLayoutSync } from '../use-sidebar-layout-sync'

const BASE_OPTIONS = {
  minWidth: 160,
  maxWidth: 220,
}

const flush = async (ms = 0) => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms))
  })
}

beforeEach(() => {
  mocks.get.mockReset()
  mocks.update.mockReset()
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('useSidebarLayoutSync', () => {
  it('未登录不请求也不上传', async () => {
    const onApplyRemote = vi.fn()
    renderHook(() =>
      useSidebarLayoutSync({
        userId: null,
        width: 160,
        collapsed: false,
        ...BASE_OPTIONS,
        onApplyRemote,
      }),
    )
    await flush(20)
    expect(mocks.get).not.toHaveBeenCalled()
    expect(mocks.update).not.toHaveBeenCalled()
  })

  it('登录后拉取远端布局并应用,不把远端值回声写回', async () => {
    mocks.get.mockResolvedValue({
      success: true,
      data: { layout: { width: 172, collapsed: true }, exists: true },
    })
    mocks.update.mockResolvedValue({ success: true, data: { exists: true } })
    const onApplyRemote = vi.fn()
    renderHook(() =>
      useSidebarLayoutSync({
        userId: 'u1',
        width: 160,
        collapsed: false,
        ...BASE_OPTIONS,
        onApplyRemote,
      }),
    )
    await waitFor(() => expect(onApplyRemote).toHaveBeenCalledWith({ width: 172, collapsed: true }))
    await flush(560)
    expect(mocks.update).not.toHaveBeenCalled()
  })

  it('拉取远端在飞期间用户已改本机布局 → 本地优先,不让旧远端覆盖并上传本地', async () => {
    let resolveGet: ((value: unknown) => void) | undefined
    mocks.get.mockReturnValue(
      new Promise((resolve) => {
        resolveGet = resolve
      }),
    )
    mocks.update.mockResolvedValue({ success: true, data: { exists: true } })
    const onApplyRemote = vi.fn()
    const { result, rerender } = renderHook(
      ({ width, collapsed }: { width: number; collapsed: boolean }) =>
        useSidebarLayoutSync({
          userId: 'u1',
          width,
          collapsed,
          ...BASE_OPTIONS,
          onApplyRemote,
        }),
      { initialProps: { width: 160, collapsed: false } },
    )

    act(() => {
      result.current.markLocalEdited()
    })
    rerender({ width: 175, collapsed: true })
    await act(async () => {
      resolveGet?.({
        success: true,
        data: { layout: { width: 162, collapsed: false }, exists: true },
      })
    })
    await waitFor(() => expect(mocks.update).toHaveBeenCalledWith({ width: 175, collapsed: true }))
    expect(onApplyRemote).not.toHaveBeenCalled()
  })

  it('远端没有记录时把本机布局种上云;之后本地变更防抖上传最新值', async () => {
    mocks.get.mockResolvedValue({ success: true, data: { layout: null, exists: false } })
    mocks.update.mockResolvedValue({ success: true, data: { exists: true } })
    const onApplyRemote = vi.fn()
    const { rerender } = renderHook(
      ({ width, collapsed }: { width: number; collapsed: boolean }) =>
        useSidebarLayoutSync({
          userId: 'u1',
          width,
          collapsed,
          ...BASE_OPTIONS,
          onApplyRemote,
        }),
      { initialProps: { width: 165, collapsed: false } },
    )
    await waitFor(() => expect(mocks.update).toHaveBeenCalledWith({ width: 165, collapsed: false }))
    mocks.update.mockClear()

    rerender({ width: 170, collapsed: true })
    expect(mocks.update).not.toHaveBeenCalled()
    await flush(560)
    expect(mocks.update).toHaveBeenCalledWith({ width: 170, collapsed: true })
    expect(onApplyRemote).not.toHaveBeenCalled()
  })

  it('上传在途时改回旧布局，旧上传完成后自动补发最新本机值，不被旧结果拉开', async () => {
    mocks.get.mockResolvedValue({
      success: true,
      data: { layout: { width: 160, collapsed: false }, exists: true },
    })
    let resolveUpload: ((value: unknown) => void) | undefined
    mocks.update
      .mockReturnValueOnce(
        new Promise((resolve) => {
          resolveUpload = resolve
        }),
      )
      .mockResolvedValue({ success: true, data: { exists: true } })
    const onApplyRemote = vi.fn()
    const { rerender } = renderHook(
      ({ width, collapsed }: { width: number; collapsed: boolean }) =>
        useSidebarLayoutSync({
          userId: 'u1',
          width,
          collapsed,
          ...BASE_OPTIONS,
          onApplyRemote,
        }),
      { initialProps: { width: 160, collapsed: false } },
    )
    await waitFor(() => expect(mocks.get).toHaveBeenCalled())
    await flush(20)
    onApplyRemote.mockClear()

    rerender({ width: 170, collapsed: false })
    await flush(560)
    expect(mocks.update).toHaveBeenCalledTimes(1)
    // 只改宽度：字段级 PATCH 只带 width，不带未变化的 collapsed。
    expect(mocks.update).toHaveBeenLastCalledWith({ width: 170 })

    rerender({ width: 160, collapsed: false })
    await act(async () => {
      resolveUpload?.({ success: true, data: { exists: true } })
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    await waitFor(() => expect(mocks.update).toHaveBeenCalledTimes(2))
    expect(mocks.update).toHaveBeenLastCalledWith({ width: 160 })
    expect(onApplyRemote).not.toHaveBeenCalled()
  })

  it('防抖等待期间组件卸载仍补发最后一次布局，不丢本地改动', async () => {
    mocks.get.mockResolvedValue({
      success: true,
      data: { layout: { width: 160, collapsed: false }, exists: true },
    })
    mocks.update.mockResolvedValue({ success: true, data: { exists: true } })
    const onApplyRemote = vi.fn()
    const { result, rerender, unmount } = renderHook(
      ({ width, collapsed }: { width: number; collapsed: boolean }) =>
        useSidebarLayoutSync({
          userId: 'u1',
          width,
          collapsed,
          ...BASE_OPTIONS,
          onApplyRemote,
        }),
      { initialProps: { width: 160, collapsed: false } },
    )
    await waitFor(() => expect(mocks.get).toHaveBeenCalled())
    await flush(20)
    act(() => {
      result.current.markLocalEdited()
    })
    rerender({ width: 176, collapsed: true })
    expect(mocks.update).not.toHaveBeenCalled()
    unmount()
    expect(mocks.update).toHaveBeenCalledWith({ width: 176, collapsed: true })
  })

  it('上传串行化：前一个 PUT 在途时新快照排队，完成后才发最新值，防乱序覆盖', async () => {
    mocks.get.mockResolvedValue({ success: true, data: { layout: null, exists: false } })
    let resolveFirst: ((value: unknown) => void) | undefined
    mocks.update
      .mockReturnValueOnce(
        new Promise((resolve) => {
          resolveFirst = resolve
        }),
      )
      .mockResolvedValue({ success: true, data: { exists: true } })
    const onApplyRemote = vi.fn()
    const { rerender } = renderHook(
      ({ width, collapsed }: { width: number; collapsed: boolean }) =>
        useSidebarLayoutSync({
          userId: 'u1',
          width,
          collapsed,
          ...BASE_OPTIONS,
          onApplyRemote,
        }),
      { initialProps: { width: 165, collapsed: false } },
    )
    // 首次种云 PUT 在途（被挂起）
    await waitFor(() => expect(mocks.update).toHaveBeenCalledTimes(1))

    rerender({ width: 170, collapsed: true })
    await flush(560)
    // 前一个还在途时不得并发发出第二个 PUT（否则先发后到会覆盖新宽度）
    expect(mocks.update).toHaveBeenCalledTimes(1)

    await act(async () => {
      resolveFirst?.({ success: true, data: { exists: true } })
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    await waitFor(() => expect(mocks.update).toHaveBeenCalledWith({ width: 170, collapsed: true }))
    expect(mocks.update).toHaveBeenCalledTimes(2)
  })

  it('上传失败后保持未同步状态，网络恢复(online)时自动补传最新布局', async () => {
    mocks.get.mockResolvedValue({ success: true, data: { layout: null, exists: false } })
    mocks.update
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({ success: true, data: { exists: true } })
    const onApplyRemote = vi.fn()
    renderHook(() =>
      useSidebarLayoutSync({
        userId: 'u1',
        width: 165,
        collapsed: false,
        ...BASE_OPTIONS,
        onApplyRemote,
      }),
    )
    // 初次种云 PUT 失败
    await waitFor(() => expect(mocks.update).toHaveBeenCalledTimes(1))
    await flush(30)
    // 旧实现失败后不会再重试；现在网络恢复必须自动补传同一份本机布局
    await act(async () => {
      window.dispatchEvent(new Event('online'))
    })
    await waitFor(() => expect(mocks.update).toHaveBeenCalledTimes(2))
    expect(mocks.update).toHaveBeenLastCalledWith({ width: 165, collapsed: false })
    expect(onApplyRemote).not.toHaveBeenCalled()
  })

  it('跨标签 storage 同步来的布局标记为已同步，不再重复 PUT 云端', async () => {
    mocks.get.mockResolvedValue({
      success: true,
      data: { layout: { width: 165, collapsed: false }, exists: true },
    })
    mocks.update.mockResolvedValue({ success: true, data: { exists: true } })
    const onApplyRemote = vi.fn()
    const { result, rerender } = renderHook(
      ({ width, collapsed }: { width: number; collapsed: boolean }) =>
        useSidebarLayoutSync({
          userId: 'u1',
          width,
          collapsed,
          ...BASE_OPTIONS,
          onApplyRemote,
        }),
      { initialProps: { width: 165, collapsed: false } },
    )
    await waitFor(() =>
      expect(onApplyRemote).toHaveBeenCalledWith({ width: 165, collapsed: false }),
    )
    await flush(20)
    onApplyRemote.mockClear()
    mocks.update.mockClear()

    act(() => {
      result.current.adoptExternalLayout({ width: 172 })
    })
    rerender({ width: 172, collapsed: false })
    await flush(560)
    expect(mocks.update).not.toHaveBeenCalled()
    expect(onApplyRemote).not.toHaveBeenCalled()
  })

  it('挂载时从本机存储恢复布局不会被误判成拉取期间的本地修改，远端更新仍能应用', async () => {
    let resolveGet: ((value: unknown) => void) | undefined
    mocks.get.mockReturnValue(
      new Promise((resolve) => {
        resolveGet = resolve
      }),
    )
    mocks.update.mockResolvedValue({ success: true, data: { exists: true } })
    const onApplySpy = vi.fn()
    function HydrationHarness() {
      const [width, setWidth] = React.useState(160)
      const [collapsed, setCollapsed] = React.useState(false)
      // 模拟 Sidebar 挂载时从 localStorage 恢复宽度 + 折叠偏好（layout effect，早于被动拉取）。
      React.useLayoutEffect(() => {
        setWidth(172)
        setCollapsed(true)
      }, [])
      const onApplyRemote = React.useCallback((layout: { width: number; collapsed: boolean }) => {
        onApplySpy(layout)
        setWidth(layout.width)
        setCollapsed(layout.collapsed)
      }, [])
      useSidebarLayoutSync({
        userId: 'u1',
        width,
        collapsed,
        ...BASE_OPTIONS,
        onApplyRemote,
      })
      return null
    }
    render(<HydrationHarness />)
    await act(async () => {
      resolveGet?.({
        success: true,
        data: { layout: { width: 176, collapsed: false }, exists: true },
      })
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    await waitFor(() => expect(onApplySpy).toHaveBeenCalledWith({ width: 176, collapsed: false }))
    await flush(560)
    expect(mocks.update).not.toHaveBeenCalled()
  })

  it('慢的可见性拉取回来前本地已改并上传成功：不拿旧远端覆盖新布局', async () => {
    mocks.get.mockResolvedValueOnce({
      success: true,
      data: { layout: { width: 160, collapsed: false }, exists: true },
    })
    let resolvePull: ((value: unknown) => void) | undefined
    mocks.get.mockReturnValueOnce(
      new Promise((resolve) => {
        resolvePull = resolve
      }),
    )
    mocks.update.mockResolvedValue({ success: true, data: { exists: true } })
    const onApplyRemote = vi.fn()
    const { rerender } = renderHook(
      ({ width, collapsed }: { width: number; collapsed: boolean }) =>
        useSidebarLayoutSync({
          userId: 'u1',
          width,
          collapsed,
          ...BASE_OPTIONS,
          onApplyRemote,
        }),
      { initialProps: { width: 160, collapsed: false } },
    )
    await waitFor(() => expect(mocks.get).toHaveBeenCalledTimes(1))
    await flush(20)
    onApplyRemote.mockClear()

    act(() => {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        value: 'visible',
      })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await waitFor(() => expect(mocks.get).toHaveBeenCalledTimes(2))

    rerender({ width: 174, collapsed: false })
    await flush(560)
    expect(mocks.update).toHaveBeenCalledWith({ width: 174 })
    await act(async () => {
      resolvePull?.({
        success: true,
        data: { layout: { width: 160, collapsed: false }, exists: true },
      })
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    expect(onApplyRemote).not.toHaveBeenCalled()
  })

  it('初次拉取在途时收到另一标签布局：不被随后返回的旧远端盖回去', async () => {
    let resolveGet: ((value: unknown) => void) | undefined
    mocks.get.mockReturnValue(
      new Promise((resolve) => {
        resolveGet = resolve
      }),
    )
    mocks.update.mockResolvedValue({ success: true, data: { exists: true } })
    const onApplyRemote = vi.fn()
    const { result, rerender } = renderHook(
      ({ width, collapsed }: { width: number; collapsed: boolean }) =>
        useSidebarLayoutSync({
          userId: 'u1',
          width,
          collapsed,
          ...BASE_OPTIONS,
          onApplyRemote,
        }),
      { initialProps: { width: 160, collapsed: false } },
    )
    act(() => {
      result.current.adoptExternalLayout({ width: 172 })
    })
    rerender({ width: 172, collapsed: false })
    await act(async () => {
      resolveGet?.({
        success: true,
        data: { layout: { width: 160, collapsed: false }, exists: true },
      })
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    // 只收到另一标签的宽度变化：按宽度字段 PATCH 上行，远端未动的 collapsed 不重发。
    await waitFor(() => expect(mocks.update).toHaveBeenCalledWith({ width: 172 }))
    expect(onApplyRemote).not.toHaveBeenCalled()
  })

  it('初次拉取失败但期间用户已改布局：不吞掉本地改动，联网后自动补传', async () => {
    let rejectGet: ((reason?: unknown) => void) | undefined
    mocks.get.mockReturnValue(
      new Promise((_, reject) => {
        rejectGet = reject
      }),
    )
    mocks.update
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({ success: true, data: { exists: true } })
    const onApplyRemote = vi.fn()
    const { result, rerender } = renderHook(
      ({ width, collapsed }: { width: number; collapsed: boolean }) =>
        useSidebarLayoutSync({
          userId: 'u1',
          width,
          collapsed,
          ...BASE_OPTIONS,
          onApplyRemote,
        }),
      { initialProps: { width: 160, collapsed: false } },
    )
    act(() => {
      result.current.markLocalEdited()
    })
    rerender({ width: 175, collapsed: false })
    await act(async () => {
      rejectGet?.(new Error('offline'))
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    await waitFor(() => expect(mocks.update).toHaveBeenCalledWith({ width: 175, collapsed: false }))
    await act(async () => {
      window.dispatchEvent(new Event('online'))
    })
    await waitFor(() => expect(mocks.update).toHaveBeenCalledTimes(2))
    expect(onApplyRemote).not.toHaveBeenCalled()
  })

  it('初次拉取失败且云端从未设置：重新可见拉取确认无记录后把本机布局种上云', async () => {
    mocks.get
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({ success: true, data: { layout: null, exists: false } })
    mocks.update.mockResolvedValue({ success: true, data: { exists: true } })
    const onApplyRemote = vi.fn()
    renderHook(() =>
      useSidebarLayoutSync({
        userId: 'u1',
        width: 172,
        collapsed: false,
        ...BASE_OPTIONS,
        onApplyRemote,
      }),
    )
    // 初次拉取失败：不把本机值误上传（远端可能已有布局，先等下一次可见性拉取确认）。
    await waitFor(() => expect(mocks.get).toHaveBeenCalledTimes(1))
    await flush(20)
    expect(mocks.update).not.toHaveBeenCalled()
    act(() => {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        value: 'visible',
      })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await waitFor(() => expect(mocks.get).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(mocks.update).toHaveBeenCalledWith({ width: 172, collapsed: false }))
    expect(onApplyRemote).not.toHaveBeenCalled()
  })

  it('侧栏卸载后在途的可见性拉取响应作废，不再回写布局', async () => {
    mocks.get.mockResolvedValueOnce({
      success: true,
      data: { layout: { width: 160, collapsed: false }, exists: true },
    })
    let resolvePull: ((value: unknown) => void) | undefined
    mocks.get.mockReturnValueOnce(
      new Promise((resolve) => {
        resolvePull = resolve
      }),
    )
    const onApplyRemote = vi.fn()
    const { unmount } = renderHook(() =>
      useSidebarLayoutSync({
        userId: 'u1',
        width: 160,
        collapsed: false,
        ...BASE_OPTIONS,
        onApplyRemote,
      }),
    )
    await waitFor(() => expect(mocks.get).toHaveBeenCalledTimes(1))
    await flush(20)
    onApplyRemote.mockClear()
    act(() => {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        value: 'visible',
      })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await waitFor(() => expect(mocks.get).toHaveBeenCalledTimes(2))
    unmount()
    await act(async () => {
      resolvePull?.({
        success: true,
        data: { layout: { width: 178, collapsed: true }, exists: true },
      })
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    expect(onApplyRemote).not.toHaveBeenCalled()
  })

  it('退出登录后上一账号在途的可见性拉取响应作废，不把旧账号布局写回本机', async () => {
    mocks.get.mockResolvedValueOnce({
      success: true,
      data: { layout: { width: 160, collapsed: false }, exists: true },
    })
    let resolvePull: ((value: unknown) => void) | undefined
    mocks.get.mockReturnValueOnce(
      new Promise((resolve) => {
        resolvePull = resolve
      }),
    )
    const onApplyRemote = vi.fn()
    const { rerender } = renderHook(
      ({
        userId,
        width,
        collapsed,
      }: {
        userId: string | null
        width: number
        collapsed: boolean
      }) =>
        useSidebarLayoutSync({
          userId,
          width,
          collapsed,
          ...BASE_OPTIONS,
          onApplyRemote,
        }),
      { initialProps: { userId: 'u1' as string | null, width: 160, collapsed: false } },
    )
    await waitFor(() => expect(mocks.get).toHaveBeenCalledTimes(1))
    await flush(20)
    onApplyRemote.mockClear()
    act(() => {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        value: 'visible',
      })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await waitFor(() => expect(mocks.get).toHaveBeenCalledTimes(2))
    rerender({ userId: null, width: 160, collapsed: false })
    await act(async () => {
      resolvePull?.({
        success: true,
        data: { layout: { width: 178, collapsed: true }, exists: true },
      })
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    expect(onApplyRemote).not.toHaveBeenCalled()
  })

  it('初次拉取返回 success=false 且云端从未设置：重新可见确认无记录后同样补种本机布局', async () => {
    mocks.get
      .mockResolvedValueOnce({ success: false, error: 'server busy' })
      .mockResolvedValue({ success: true, data: { layout: null, exists: false } })
    mocks.update.mockResolvedValue({ success: true, data: { exists: true } })
    const onApplyRemote = vi.fn()
    renderHook(() =>
      useSidebarLayoutSync({
        userId: 'u1',
        width: 166,
        collapsed: true,
        ...BASE_OPTIONS,
        onApplyRemote,
      }),
    )
    await waitFor(() => expect(mocks.get).toHaveBeenCalledTimes(1))
    await flush(20)
    expect(mocks.update).not.toHaveBeenCalled()
    act(() => {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        value: 'visible',
      })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await waitFor(() => expect(mocks.get).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(mocks.update).toHaveBeenCalledWith({ width: 166, collapsed: true }))
    expect(onApplyRemote).not.toHaveBeenCalled()
  })

  it('采纳外部布局后，在途旧上传用完会补传外部新值收敛云端，联网不重复回声', async () => {
    mocks.get.mockResolvedValue({ success: true, data: { layout: null, exists: false } })
    let resolveSeed: ((value: unknown) => void) | undefined
    mocks.update
      .mockReturnValueOnce(
        new Promise((resolve) => {
          resolveSeed = resolve
        }),
      )
      .mockResolvedValue({ success: true, data: { exists: true } })
    const onApplyRemote = vi.fn()
    const { result, rerender } = renderHook(
      ({ width, collapsed }: { width: number; collapsed: boolean }) =>
        useSidebarLayoutSync({
          userId: 'u1',
          width,
          collapsed,
          ...BASE_OPTIONS,
          onApplyRemote,
        }),
      { initialProps: { width: 165, collapsed: false } },
    )
    await waitFor(() => expect(mocks.update).toHaveBeenCalledTimes(1))

    // 另一标签的布局先到：本标签采纳 172，旧的 165 上传仍在飞。
    act(() => {
      result.current.adoptExternalLayout({ width: 172 })
    })
    rerender({ width: 172, collapsed: false })
    await act(async () => {
      resolveSeed?.({ success: true, data: { exists: true } })
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    // 旧 165 PUT 命中服务端后会把云端落回旧宽度，必须自动补传已采纳的外部新值 172。
    await waitFor(() => expect(mocks.update).toHaveBeenCalledTimes(2))
    expect(mocks.update).toHaveBeenLastCalledWith({ width: 172, collapsed: false })
    await act(async () => {
      window.dispatchEvent(new Event('online'))
    })
    await flush(560)
    expect(mocks.update).toHaveBeenCalledTimes(2)
  })

  it('上传失败后按退避自动重试，页面持续可见也能收敛，无需等下一次改动', async () => {
    vi.useFakeTimers()
    mocks.get.mockResolvedValue({
      success: true,
      data: { layout: { width: 160, collapsed: false }, exists: true },
    })
    mocks.update
      .mockRejectedValueOnce(new Error('server 500'))
      .mockResolvedValue({ success: true, data: { exists: true } })
    const onApplyRemote = vi.fn()
    const { rerender } = renderHook(
      ({ width, collapsed }: { width: number; collapsed: boolean }) =>
        useSidebarLayoutSync({
          userId: 'u1',
          width,
          collapsed,
          ...BASE_OPTIONS,
          onApplyRemote,
        }),
      { initialProps: { width: 160, collapsed: false } },
    )
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    rerender({ width: 170, collapsed: false })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500)
    })
    expect(mocks.update).toHaveBeenCalledTimes(1)
    expect(mocks.update).toHaveBeenLastCalledWith({ width: 170 })

    // 第一次失败后无需网络事件或用户改动，2s 退避后自动重试成功。
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000)
    })
    expect(mocks.update).toHaveBeenCalledTimes(2)
    expect(mocks.update).toHaveBeenLastCalledWith({ width: 170 })
  })

  it('云端越界宽度归一应用后自动回写一次归一值，避免云端长期保留脏档位', async () => {
    mocks.get.mockResolvedValue({
      success: true,
      data: { layout: { width: 100, collapsed: false }, exists: true },
    })
    mocks.update.mockResolvedValue({ success: true, data: { exists: true } })
    const onApplyRemote = vi.fn()
    const { rerender } = renderHook(
      ({ width, collapsed }: { width: number; collapsed: boolean }) =>
        useSidebarLayoutSync({
          userId: 'u1',
          width,
          collapsed,
          ...BASE_OPTIONS,
          onApplyRemote,
        }),
      { initialProps: { width: 160, collapsed: false } },
    )
    await waitFor(() =>
      expect(onApplyRemote).toHaveBeenCalledWith({ width: 160, collapsed: false }),
    )
    await waitFor(() => expect(mocks.update).toHaveBeenCalledWith({ width: 160 }))
    rerender({ width: 160, collapsed: false })
    await flush(560)
    expect(mocks.update).toHaveBeenCalledTimes(1)
  })

  it('只折叠不改宽度发 collapsed 字段；服务端带回另一设备改的宽度并遵循本地未改字段', async () => {
    mocks.get.mockResolvedValue({
      success: true,
      data: { layout: { width: 160, collapsed: false }, exists: true },
    })
    mocks.update.mockResolvedValue({
      success: true,
      data: { layout: { width: 196, collapsed: true }, exists: true },
    })
    const onApplyRemote = vi.fn()
    const { rerender } = renderHook(
      ({ width, collapsed }: { width: number; collapsed: boolean }) =>
        useSidebarLayoutSync({
          userId: 'u1',
          width,
          collapsed,
          ...BASE_OPTIONS,
          onApplyRemote,
        }),
      { initialProps: { width: 160, collapsed: false } },
    )
    await waitFor(() => expect(mocks.get).toHaveBeenCalled())
    await flush(20)
    onApplyRemote.mockClear()

    rerender({ width: 160, collapsed: true })
    await flush(560)
    // 只改了折叠态，PATCH 绝不能顺手把 width 也发出去覆盖另一台设备刚拖的 196。
    expect(mocks.update).toHaveBeenCalledTimes(1)
    expect(mocks.update).toHaveBeenCalledWith({ collapsed: true })
    expect(onApplyRemote).toHaveBeenCalledWith({ width: 196, collapsed: true })
  })

  it('组件卸载后 flushLocalLayout 仍补发拖拽最后一帧宽度', async () => {
    mocks.get.mockResolvedValue({
      success: true,
      data: { layout: { width: 160, collapsed: false }, exists: true },
    })
    mocks.update.mockResolvedValue({ success: true, data: { exists: true } })
    const onApplyRemote = vi.fn()
    const { result, unmount } = renderHook(() =>
      useSidebarLayoutSync({
        userId: 'u1',
        width: 160,
        collapsed: false,
        ...BASE_OPTIONS,
        onApplyRemote,
      }),
    )
    await waitFor(() => expect(mocks.get).toHaveBeenCalled())
    await flush(20)
    mocks.update.mockClear()
    onApplyRemote.mockClear()

    unmount()
    result.current.flushLocalLayout({ width: 208, collapsed: false })
    expect(mocks.update).toHaveBeenCalledTimes(1)
    expect(mocks.update).toHaveBeenCalledWith({ width: 208 })
    await flush(20)
    expect(onApplyRemote).not.toHaveBeenCalled()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
