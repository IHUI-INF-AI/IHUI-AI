// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'

const STORAGE_KEY = 'ihui:workspace-scroll:v1'

afterEach(() => {
  sessionStorage.clear()
  vi.resetModules()
})

describe('workspace-scroll-memory 标签页会话记忆', () => {
  it('记录并恢复滚动位置，写入当前标签页 sessionStorage', async () => {
    const memory = await import('@/lib/workspace-scroll-memory')
    memory.clearWorkspaceScrollMemory()
    memory.rememberWorkspaceScroll('scroll:/assets:default', 420)
    expect(memory.recallWorkspaceScroll('scroll:/assets:default')).toBe(420)
    expect(JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '{}')).toEqual({
      'scroll:/assets:default': 420,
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
    expect(memory.recallWorkspaceScroll('main:/assets')).toBe(0)
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull()

    memory.rememberWorkspaceScroll('main:/assets', 100)
    memory.clearWorkspaceScrollMemory()
    expect(memory.recallWorkspaceScroll('main:/assets')).toBe(0)
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull()
  })
})
