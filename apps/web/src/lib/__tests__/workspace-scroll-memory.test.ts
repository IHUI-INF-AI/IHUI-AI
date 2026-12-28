// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'

const STORAGE_KEY = 'ihui:workspace-scroll:v1'

afterEach(() => {
  sessionStorage.clear()
  vi.useRealTimers()
  vi.resetModules()
})

describe('workspace-scroll-memory 标签页会话记忆', () => {
  it('滚动过程只更新内存，显式刷盘后写入当前标签页 sessionStorage', async () => {
    const memory = await import('@/lib/workspace-scroll-memory')
    memory.clearWorkspaceScrollMemory()
    memory.rememberWorkspaceScroll('scroll:/assets:default', 180)
    memory.rememberWorkspaceScroll('scroll:/assets:default', 420)
    expect(memory.recallWorkspaceScroll('scroll:/assets:default')).toBe(420)
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull()

    memory.flushWorkspaceScrollMemory()
    expect(JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '{}')).toEqual({
      'scroll:/assets:default': 420,
    })
  })

  it('防抖窗口内多次滚动只落盘最后一次', async () => {
    vi.useFakeTimers()
    const memory = await import('@/lib/workspace-scroll-memory')
    memory.clearWorkspaceScrollMemory()
    memory.rememberWorkspaceScroll('scroll:/assets:default', 100)
    memory.rememberWorkspaceScroll('scroll:/assets:default', 260)
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull()

    vi.advanceTimersByTime(119)
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull()
    vi.advanceTimersByTime(1)
    expect(JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '{}')).toEqual({
      'scroll:/assets:default': 260,
    })
  })

  it('刷新后重新加载模块仍能读取上次位置，非法值会被忽略', async () => {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        'scroll:/assets:default': 520,
        'scroll:/bad': -1,
        'scroll:/nan': null,
      }),
    )
    vi.resetModules()
    const memory = await import('@/lib/workspace-scroll-memory')
    expect(memory.recallWorkspaceScroll('scroll:/assets:default')).toBe(520)
    expect(memory.recallWorkspaceScroll('scroll:/bad')).toBe(0)
    expect(memory.recallWorkspaceScroll('scroll:/nan')).toBe(0)
  })

  it('滚回顶部会移除该路由记录，清空记忆会同步清掉会话缓存', async () => {
    const memory = await import('@/lib/workspace-scroll-memory')
    memory.clearWorkspaceScrollMemory()
    memory.rememberWorkspaceScroll('main:/assets', 180)
    memory.rememberWorkspaceScroll('main:/assets', 0)
    memory.flushWorkspaceScrollMemory()
    expect(memory.recallWorkspaceScroll('main:/assets')).toBe(0)
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull()

    memory.rememberWorkspaceScroll('main:/assets', 100)
    memory.clearWorkspaceScrollMemory()
    expect(memory.recallWorkspaceScroll('main:/assets')).toBe(0)
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('同一路径不同查询条件生成不同记忆键，避免页签串位', async () => {
    const memory = await import('@/lib/workspace-scroll-memory')
    expect(
      memory.buildWorkspaceScrollKey({
        scope: 'scroll',
        pathname: '/assets',
        search: '?tab=paper-trading',
      }),
    ).toBe('scroll:/assets?tab=paper-trading:default')
    expect(
      memory.buildWorkspaceScrollKey({
        scope: 'main',
        pathname: '/news',
        search: '?page=2',
      }),
    ).toBe('main:/news?page=2')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
