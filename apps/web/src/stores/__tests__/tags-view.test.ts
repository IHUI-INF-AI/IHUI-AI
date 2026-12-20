// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import { useTagsViewStore } from '../tags-view'

beforeEach(() => {
  useTagsViewStore.setState({
    tags: [],
    activePath: null,
    dirtyPaths: new Set(),
    pinnedPaths: new Set(),
    recentClosed: [],
  })
})

describe('标签最近关闭恢复', () => {
  it('关闭标签时记录原标签（含查询参数），重新打开后恢复并激活', () => {
    const store = useTagsViewStore.getState()
    store.addTag({ path: '/assets', query: { tab: 'paper-trading' } })
    store.addTag({ path: '/news' })
    useTagsViewStore.getState().removeTag('/assets')
    expect(useTagsViewStore.getState().tags.map((t) => t.path)).toEqual(['/news'])
    expect(useTagsViewStore.getState().recentClosed).toEqual([
      { path: '/assets', query: { tab: 'paper-trading' } },
    ])
    const reopened = useTagsViewStore.getState().reopenLastClosed()
    expect(reopened?.path).toBe('/assets')
    expect(useTagsViewStore.getState().tags.map((t) => t.path)).toEqual(['/news', '/assets'])
    expect(useTagsViewStore.getState().activePath).toBe('/assets')
    expect(useTagsViewStore.getState().recentClosed).toEqual([])
  })

  it('同一路径重复关闭只保留最新一条，最多保留十条', () => {
    const store = useTagsViewStore.getState()
    for (let i = 0; i < 12; i += 1) {
      store.addTag({ path: `/p${i}` })
      useTagsViewStore.getState().removeTag(`/p${i}`)
    }
    const recent = useTagsViewStore.getState().recentClosed.map((t) => t.path)
    expect(recent).toEqual(['/p2', '/p3', '/p4', '/p5', '/p6', '/p7', '/p8', '/p9', '/p10', '/p11'])
  })

  it('关闭全部保留固定标签并记录被关闭的标签，按顺序逐个恢复', () => {
    const store = useTagsViewStore.getState()
    store.addTag({ path: '/pinned' })
    store.addTag({ path: '/a' })
    store.addTag({ path: '/b' })
    useTagsViewStore.getState().togglePin('/pinned')
    useTagsViewStore.getState().closeAll()
    expect(useTagsViewStore.getState().tags.map((t) => t.path)).toEqual(['/pinned'])
    expect(useTagsViewStore.getState().recentClosed.map((t) => t.path)).toEqual(['/a', '/b'])
    expect(useTagsViewStore.getState().reopenLastClosed()?.path).toBe('/b')
    expect(useTagsViewStore.getState().reopenLastClosed()?.path).toBe('/a')
    expect(useTagsViewStore.getState().reopenLastClosed()).toBeNull()
  })
})
