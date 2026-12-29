// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import { canonicalTagPath } from '../../lib/path-labels'
import {
  TAGS_VIEW_STORAGE_KEY,
  hydrateTagsViewStore,
  parsePersistedTagsViewState,
  serializeTagsViewState,
  useTagsViewStore,
} from '../tags-view'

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

  it('重新打开最近关闭的固定标签时恢复固定状态并回到 pinned 区', () => {
    const store = useTagsViewStore.getState()
    for (const path of ['/pinned-1', '/pinned-2', '/normal']) store.addTag({ path })
    useTagsViewStore.getState().togglePin('/pinned-2')
    useTagsViewStore.getState().removeTag('/pinned-2')
    expect(useTagsViewStore.getState().pinnedPaths.has('/pinned-2')).toBe(false)
    const reopened = useTagsViewStore.getState().reopenLastClosed()
    expect(reopened?.path).toBe('/pinned-2')
    expect(useTagsViewStore.getState().pinnedPaths.has('/pinned-2')).toBe(true)
    expect(useTagsViewStore.getState().tags.map((t) => t.path)).toEqual([
      '/pinned-2',
      '/pinned-1',
      '/normal',
    ])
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

  it('关闭当前标签优先激活右侧邻居,右侧为空才回退左侧', () => {
    const store = useTagsViewStore.getState()
    for (const path of ['/a', '/b', '/c']) store.addTag({ path })
    useTagsViewStore.getState().addTag({ path: '/b' })
    expect(useTagsViewStore.getState().activePath).toBe('/b')
    useTagsViewStore.getState().removeTag('/b')
    expect(useTagsViewStore.getState().activePath).toBe('/c')
    useTagsViewStore.getState().removeTag('/c')
    expect(useTagsViewStore.getState().activePath).toBe('/a')
  })

  it('关闭非当前标签不改变当前激活页', () => {
    const store = useTagsViewStore.getState()
    for (const path of ['/a', '/b', '/c']) store.addTag({ path })
    store.addTag({ path: '/b' })
    useTagsViewStore.getState().removeTag('/a')
    expect(useTagsViewStore.getState().activePath).toBe('/b')
  })

  it('同一路径仅 query 变化时刷新已有标签的 query，不再停留在旧地址', () => {
    const store = useTagsViewStore.getState()
    store.addTag({ path: '/assets', query: { tab: 'overview' } })
    store.addTag({ path: '/assets', query: { tab: 'recharge' } })
    const state = useTagsViewStore.getState()
    expect(state.tags).toEqual([{ path: '/assets', query: { tab: 'recharge' } }])
    expect(state.activePath).toBe('/assets')
  })

  it('拖拽排序禁止跨 pinned 分区，固定标签始终位于最左连续区', () => {
    const store = useTagsViewStore.getState()
    for (const path of ['/a', '/b', '/c', '/d']) store.addTag({ path })
    useTagsViewStore.getState().togglePin('/a')
    useTagsViewStore.getState().togglePin('/b')
    const before = useTagsViewStore.getState().tags.map((t) => t.path)
    expect(before).toEqual(['/a', '/b', '/c', '/d'])
    // 普通标签不能拖进 pinned 区
    useTagsViewStore.getState().reorderTags(2, 0)
    expect(useTagsViewStore.getState().tags.map((t) => t.path)).toEqual(before)
    // pinned 标签不能拖出 pinned 区
    useTagsViewStore.getState().reorderTags(0, 2)
    expect(useTagsViewStore.getState().tags.map((t) => t.path)).toEqual(before)
    // 区内排序允许
    useTagsViewStore.getState().reorderTags(0, 1)
    expect(useTagsViewStore.getState().tags.map((t) => t.path)).toEqual(['/b', '/a', '/c', '/d'])
    useTagsViewStore.getState().reorderTags(2, 3)
    expect(useTagsViewStore.getState().tags.map((t) => t.path)).toEqual(['/b', '/a', '/d', '/c'])
  })

  it('取消固定后移到普通区开头，pinned 区仍保持连续', () => {
    const store = useTagsViewStore.getState()
    for (const path of ['/a', '/b', '/c']) store.addTag({ path })
    useTagsViewStore.getState().togglePin('/a')
    useTagsViewStore.getState().togglePin('/c')
    expect(useTagsViewStore.getState().tags.map((t) => t.path)).toEqual(['/a', '/c', '/b'])
    useTagsViewStore.getState().togglePin('/a')
    const state = useTagsViewStore.getState()
    expect(state.tags.map((t) => t.path)).toEqual(['/c', '/a', '/b'])
    expect(state.pinnedPaths.has('/c')).toBe(true)
    expect(state.pinnedPaths.has('/a')).toBe(false)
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

describe('标签别名归并与会话持久化', () => {
  it('别名深链并入已有首页标签并保留实际 routePath，回到普通首页时清理深链', () => {
    const store = useTagsViewStore.getState()
    store.addTag({ path: '/' })
    store.addTag({ path: '/', routePath: '/chat', query: { conversationId: 'abc' } })
    expect(useTagsViewStore.getState().tags).toEqual([
      { path: '/', routePath: '/chat', query: { conversationId: 'abc' } },
    ])
    expect(useTagsViewStore.getState().activePath).toBe('/')

    useTagsViewStore.getState().addTag({ path: '/' })
    expect(useTagsViewStore.getState().tags).toEqual([{ path: '/' }])
  })

  it('持久化序列化只保留标签/固定/最近关闭，严格拒绝畸形存储数据', () => {
    const store = useTagsViewStore.getState()
    store.addTag({ path: '/models' })
    store.addTag({ path: '/status' })
    store.togglePin('/models')
    store.removeTag('/status')
    const raw = serializeTagsViewState(useTagsViewStore.getState())
    expect(parsePersistedTagsViewState(raw)).toEqual({
      tags: [{ path: '/models' }],
      pinnedPaths: ['/models'],
      recentClosed: [{ path: '/status' }],
    })
    expect(parsePersistedTagsViewState('{bad json')).toBeNull()
    expect(
      parsePersistedTagsViewState(
        JSON.stringify({
          v: 1,
          tags: [
            { path: 'https://evil.example' },
            { path: '//evil.example' },
            { path: '/ok', routePath: '//evil.example' },
            { path: '/ok' },
          ],
          pinnedPaths: ['/ghost', '/ok'],
          recentClosed: [{ path: 'javascript:alert(1)' }],
        }),
      ),
    ).toEqual({ tags: [{ path: '/ok' }], pinnedPaths: ['/ok'], recentClosed: [] })
  })

  it('刷新后 hydrate 恢复标签、固定态与最近关闭，后续操作继续写回同一存储', () => {
    const backing = new Map<string, string>()
    const storage = {
      getItem: (key: string) => backing.get(key) ?? null,
      setItem: (key: string, value: string) => {
        backing.set(key, value)
      },
    }
    const store = useTagsViewStore.getState()
    store.addTag({ path: '/models' })
    store.addTag({ path: '/docs' })
    store.addTag({ path: '/', routePath: '/chat', query: { conversationId: 'abc' } })
    store.togglePin('/models')
    store.removeTag('/docs')
    storage.setItem(TAGS_VIEW_STORAGE_KEY, serializeTagsViewState(useTagsViewStore.getState()))

    // 模拟新页面加载：内存 store 清空后 hydrate 恢复
    useTagsViewStore.setState({
      tags: [],
      activePath: null,
      dirtyPaths: new Set(),
      pinnedPaths: new Set(),
      recentClosed: [],
    })
    hydrateTagsViewStore(storage)
    const restored = useTagsViewStore.getState()
    expect(restored.tags.map((t) => t.path)).toEqual(['/models', '/'])
    expect(restored.tags.find((t) => t.path === '/')?.routePath).toBe('/chat')
    expect(restored.pinnedPaths.has('/models')).toBe(true)
    expect(restored.recentClosed.map((t) => t.path)).toEqual(['/docs'])

    useTagsViewStore.getState().addTag({ path: '/status' })
    const written = parsePersistedTagsViewState(backing.get(TAGS_VIEW_STORAGE_KEY) ?? null)
    expect(written?.tags.map((t) => t.path)).toEqual(['/models', '/', '/status'])
  })

  it('hydrate 用当前路径规则迁移旧会话标签(尾斜杠/查询态独立页)，去重并同步固定态与最近关闭', () => {
    const backing = new Map<string, string>()
    const storage = {
      getItem: (key: string) => backing.get(key) ?? null,
      setItem: (key: string, value: string) => {
        backing.set(key, value)
      },
    }
    backing.set(
      TAGS_VIEW_STORAGE_KEY,
      JSON.stringify({
        v: 1,
        tags: [
          { path: '/following', query: { tab: 'followers' } },
          { path: '/following?tab=followers', query: { tab: 'followers' } },
          { path: '/status/' },
        ],
        pinnedPaths: ['/following'],
        recentClosed: [
          { path: '/docs/', pinned: true },
          { path: '/following', query: { tab: 'followers' }, pinned: true },
        ],
      }),
    )
    useTagsViewStore.setState({
      tags: [],
      activePath: null,
      dirtyPaths: new Set(),
      pinnedPaths: new Set(),
      recentClosed: [],
    })
    hydrateTagsViewStore(storage, (path, query) => {
      const clean = path.split('?')[0]!.replace(/\/+$/, '') || '/'
      if (clean === '/following' && query?.tab === 'followers') return '/following?tab=followers'
      return clean
    })
    const restored = useTagsViewStore.getState()
    expect(restored.tags).toEqual([
      { path: '/following?tab=followers', query: { tab: 'followers' }, routePath: '/following' },
      { path: '/status' },
    ])
    expect(restored.pinnedPaths.has('/following?tab=followers')).toBe(true)
    expect(restored.recentClosed.map((t) => t.path)).toEqual(['/docs', '/following?tab=followers'])
    const written = parsePersistedTagsViewState(backing.get(TAGS_VIEW_STORAGE_KEY) ?? null)
    expect(written?.tags.map((t) => t.path)).toEqual(['/following?tab=followers', '/status'])
  })

  it('hydrate 把旧会话里散落在普通区中的固定标签收回最左固定区，组内相对顺序保持不变', () => {
    const backing = new Map<string, string>()
    const storage = {
      getItem: (key: string) => backing.get(key) ?? null,
      setItem: (key: string, value: string) => {
        backing.set(key, value)
      },
    }
    backing.set(
      TAGS_VIEW_STORAGE_KEY,
      JSON.stringify({
        v: 1,
        tags: [
          { path: '/a' },
          { path: '/pin-1' },
          { path: '/b' },
          { path: '/pin-2' },
          { path: '/c' },
        ],
        pinnedPaths: ['/pin-2', '/pin-1'],
        recentClosed: [],
      }),
    )
    useTagsViewStore.setState({
      tags: [],
      activePath: null,
      dirtyPaths: new Set(),
      pinnedPaths: new Set(),
      recentClosed: [],
    })
    hydrateTagsViewStore(storage)
    const restored = useTagsViewStore.getState()
    expect(restored.tags.map((t) => t.path)).toEqual(['/pin-1', '/pin-2', '/a', '/b', '/c'])
    expect(restored.pinnedPaths.has('/pin-1')).toBe(true)
    expect(restored.pinnedPaths.has('/pin-2')).toBe(true)
    expect(restored.pinnedPaths.has('/a')).toBe(false)
  })

  it('hydrate 把旧版详情页标签（path 无查询、query 存 id）迁移成实例 key，并同步固定态与最近关闭', () => {
    const backing = new Map<string, string>()
    const storage = {
      getItem: (key: string) => backing.get(key) ?? null,
      setItem: (key: string, value: string) => {
        backing.set(key, value)
      },
    }
    backing.set(
      TAGS_VIEW_STORAGE_KEY,
      JSON.stringify({
        v: 1,
        tags: [{ path: '/subagents/detail', query: { id: '42' } }],
        pinnedPaths: ['/subagents/detail'],
        recentClosed: [{ path: '/subagents/detail', query: { id: '43' }, pinned: true }],
      }),
    )
    useTagsViewStore.setState({
      tags: [],
      activePath: null,
      dirtyPaths: new Set(),
      pinnedPaths: new Set(),
      recentClosed: [],
    })
    hydrateTagsViewStore(storage, (path, query) =>
      path === '/subagents/detail' && query?.id ? `/subagents/detail?id=${query.id}` : path,
    )
    const restored = useTagsViewStore.getState()
    expect(restored.tags).toEqual([
      {
        path: '/subagents/detail?id=42',
        query: { id: '42' },
        routePath: '/subagents/detail',
      },
    ])
    expect(restored.pinnedPaths.has('/subagents/detail?id=42')).toBe(true)
    expect(restored.pinnedPaths.has('/subagents/detail')).toBe(false)
    expect(restored.recentClosed).toEqual([
      {
        path: '/subagents/detail?id=43',
        query: { id: '43' },
        routePath: '/subagents/detail',
        pinned: true,
      },
    ])
  })

  it('hydrate 把旧版 path 内嵌查询串的别名深链参数保留到 query，避免点标签丢会话/筛选状态', () => {
    const backing = new Map<string, string>()
    const storage = {
      getItem: (key: string) => backing.get(key) ?? null,
      setItem: (key: string, value: string) => {
        backing.set(key, value)
      },
    }
    backing.set(
      TAGS_VIEW_STORAGE_KEY,
      JSON.stringify({
        v: 1,
        tags: [{ path: '/chat?conversationId=abc&mode=deep' }],
        pinnedPaths: [],
        recentClosed: [{ path: '/chat?conversationId=def' }],
      }),
    )
    useTagsViewStore.setState({
      tags: [],
      activePath: null,
      dirtyPaths: new Set(),
      pinnedPaths: new Set(),
      recentClosed: [],
    })
    hydrateTagsViewStore(storage, canonicalTagPath)
    const restored = useTagsViewStore.getState()
    expect(restored.tags).toEqual([
      {
        path: '/',
        routePath: '/chat',
        query: { conversationId: 'abc', mode: 'deep' },
      },
    ])
    expect(restored.recentClosed).toEqual([
      {
        path: '/',
        routePath: '/chat',
        query: { conversationId: 'def' },
      },
    ])
  })
})
