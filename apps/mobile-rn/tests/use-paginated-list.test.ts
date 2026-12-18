// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * usePaginatedList 分页 hook 边界测试
 *
 * 覆盖:
 * - 首页加载
 * - 下拉刷新
 * - 上拉加载更多
 * - 空列表
 * - 错误重试
 * - removeItem
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'

/**
 * 必须按**子路径**导入真源码,不能走 `../src/hooks/use-paginated-list` 那层 re-export:
 * 该 re-export 写的是 `export { usePaginatedList } from '@ihui/shared/hooks'`(父路径),
 * 而 vitest.config 的父别名指向 `tests/__mocks__/ihui-shared-hooks.ts` 替身 —— 逐文件别名
 * 只覆盖 `@ihui/shared/hooks/<模块>` 子路径。走父路径时本文件测的其实是替身
 * (2026-10-29 实测:shared 实现加了 hasMore,本文件读出来恒 undefined 才暴露这一点)。
 */
import { usePaginatedList } from '@ihui/shared/hooks/use-paginated-list'

interface Item {
  id: string
  name: string
}

type Res =
  { success: true; data: { list: Item[]; total: number } } | { success: false; error?: string }

function makeFetcher(pages: Record<number, { list: Item[]; total: number }>) {
  return vi.fn(async ({ page }: { page: number; pageSize: number }): Promise<Res> => {
    const data = pages[page]
    if (!data) return { success: false, error: 'no more' }
    return { success: true, data: { list: data.list, total: data.total } }
  })
}

describe('usePaginatedList 分页 hook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('首页加载:加载第一页数据', async () => {
    const fetcher = makeFetcher({
      1: { list: [{ id: '1', name: 'A' }], total: 1 },
    })
    const { result } = renderHook(() => usePaginatedList<Item>(fetcher))

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })
    expect(result.current.items).toHaveLength(1)
    expect(result.current.items[0]!.name).toBe('A')
    expect(fetcher).toHaveBeenCalledWith({ page: 1, pageSize: 20 })
  })

  it('下拉刷新:重新加载第一页', async () => {
    const fetcher = makeFetcher({
      1: { list: [{ id: '1', name: 'A' }], total: 1 },
    })
    const { result } = renderHook(() => usePaginatedList<Item>(fetcher))

    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.refresh()
    })

    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(fetcher).toHaveBeenLastCalledWith({ page: 1, pageSize: 20 })
    expect(result.current.items).toHaveLength(1)
  })

  it('上拉加载更多:加载第二页并合并', async () => {
    const fetcher = makeFetcher({
      1: { list: [{ id: '1', name: 'A' }], total: 2 },
      2: { list: [{ id: '2', name: 'B' }], total: 2 },
    })
    const { result } = renderHook(() => usePaginatedList<Item>(fetcher))

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.items).toHaveLength(1)

    await act(async () => {
      await result.current.loadMore()
    })

    expect(result.current.items).toHaveLength(2)
    expect(result.current.items[0]!.name).toBe('A')
    expect(result.current.items[1]!.name).toBe('B')
    expect(fetcher).toHaveBeenLastCalledWith({ page: 2, pageSize: 20 })
  })

  it('空列表:total 为 0 时不加载更多', async () => {
    const fetcher = makeFetcher({
      1: { list: [], total: 0 },
    })
    const { result } = renderHook(() => usePaginatedList<Item>(fetcher))

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.items).toHaveLength(0)

    await act(async () => {
      await result.current.loadMore()
    })

    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('错误重试:加载失败后 refresh 重试', async () => {
    const fetcher = vi.fn()
    fetcher
      .mockResolvedValueOnce({ success: false, error: 'network error' })
      .mockResolvedValueOnce({ success: true, data: { list: [{ id: '1', name: 'A' }], total: 1 } })

    const { result } = renderHook(() => usePaginatedList<Item>(fetcher))

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.error).toBeTruthy()

    await act(async () => {
      await result.current.refresh()
    })

    expect(result.current.error).toBe('')
    expect(result.current.items).toHaveLength(1)
  })

  it('loadMore 达到 total 后不再加载', async () => {
    const fetcher = makeFetcher({
      1: { list: [{ id: '1', name: 'A' }], total: 1 },
    })
    const { result } = renderHook(() => usePaginatedList<Item>(fetcher))

    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.loadMore()
    })

    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(result.current.items).toHaveLength(1)
  })

  it('removeItem:从列表中移除指定项', async () => {
    const fetcher = makeFetcher({
      1: {
        list: [
          { id: '1', name: 'A' },
          { id: '2', name: 'B' },
        ],
        total: 2,
      },
    })
    const { result } = renderHook(() => usePaginatedList<Item>(fetcher))

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.items).toHaveLength(2)

    act(() => {
      result.current.removeItem((item) => item.id === '1')
    })

    expect(result.current.items).toHaveLength(1)
    expect(result.current.items[0]!.name).toBe('B')
  })

  it('refresh 后 total 更新为最新值', async () => {
    const fetcher = vi.fn()
    fetcher
      .mockResolvedValueOnce({ success: true, data: { list: [{ id: '1', name: 'A' }], total: 1 } })
      .mockResolvedValueOnce({
        success: true,
        data: {
          list: [
            { id: '2', name: 'B' },
            { id: '3', name: 'C' },
          ],
          total: 2,
        },
      })

    const { result } = renderHook(() => usePaginatedList<Item>(fetcher))

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.items).toHaveLength(1)

    await act(async () => {
      await result.current.refresh()
    })

    expect(result.current.items).toHaveLength(2)
    expect(result.current.items[0]!.name).toBe('B')
  })

  // 后端不给 total 的那一支(2026-10-29 立):/api/articles 一类路由做了分页查询却只发回数组,
  // 前端拿不到总数。旧判据 `items.length >= total` 在 total 恒 0 时当场为真 ⇒ loadMore 永不触发,
  // 页面上"只看得到第一页"就是这么来的。这一支只能按"本页是否取满"自守。
  it('无 total(后端只发数组):本页取满 ⇒ hasMore 且 loadMore 追加下一页', async () => {
    type ArrayRes = { success: true; data: Item[] } | { success: false; error?: string }
    const fetcher = vi.fn(
      async ({ page }: { page: number; pageSize: number }): Promise<ArrayRes> => {
        const byPage: Record<number, Item[]> = {
          1: [
            { id: '1', name: 'A' },
            { id: '2', name: 'B' },
          ],
          2: [{ id: '3', name: 'C' }],
        }
        const list = byPage[page]
        return list ? { success: true, data: list } : { success: false, error: 'no more' }
      },
    )
    const { result } = renderHook(() => usePaginatedList<Item>(fetcher, 2))

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.items).toHaveLength(2)
    expect(result.current.hasMore).toBe(true)

    await act(async () => {
      await result.current.loadMore()
    })
    await waitFor(() => expect(result.current.loadingMore).toBe(false))

    expect(fetcher).toHaveBeenLastCalledWith({ page: 2, pageSize: 2 })
    expect(result.current.items).toHaveLength(3)
    expect(result.current.items.map((i) => i.id)).toEqual(['1', '2', '3'])
  })

  it('无 total:本页未满 pageSize ⇒ 判定到底,loadMore 不再发请求', async () => {
    type ArrayRes = { success: true; data: Item[] } | { success: false; error?: string }
    const fetcher = vi.fn(async (): Promise<ArrayRes> => ({
      success: true,
      data: [{ id: '1', name: 'A' }],
    }))
    const { result } = renderHook(() => usePaginatedList<Item>(fetcher, 2))

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.hasMore).toBe(false)
    expect(fetcher).toHaveBeenCalledTimes(1)

    await act(async () => {
      await result.current.loadMore()
    })

    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(result.current.items).toHaveLength(1)
  })

  it('有 total 时仍按累计条数判到底(不给数组那一支留行为不变)', async () => {
    const fetcher = makeFetcher({
      1: { list: [{ id: '1', name: 'A' }], total: 1 },
    })
    const { result } = renderHook(() => usePaginatedList<Item>(fetcher))

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.total).toBe(1)
    expect(result.current.hasMore).toBe(false)
  })

  // ---- 以下为 R23 收敛 23 屏手写分页时补的判据(2026-12-11) ----

  it('totalPages:后端给 total 时可算总页数', async () => {
    const fetcher = makeFetcher({ 1: { list: [{ id: '1', name: 'A' }], total: 45 } })
    const { result } = renderHook(() => usePaginatedList<Item>(fetcher, 20))

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.totalPages).toBe(3)
  })

  it('totalPages:后端不给 total 时为 0(不知道总数就没有页数可显示)', async () => {
    const fetcher = vi.fn(
      async (): Promise<{ success: true; data: Item[] } | { success: false }> => ({
        success: true,
        data: [{ id: '1', name: 'A' }],
      }),
    )
    const { result } = renderHook(() => usePaginatedList<Item>(fetcher, 20))

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.totalPages).toBe(0)
  })

  // 翻页型列表(产物中心那类"第 N 页/共 M 页")是替换语义,不是追加 ——
  // 若按 loadMore 追加,用户从第 1 页跳到第 3 页会看到第 1 页的条目还赖在前面。
  it('goToPage:跳页是替换而非追加', async () => {
    const fetcher = makeFetcher({
      1: { list: [{ id: '1', name: 'A' }], total: 3 },
      2: { list: [{ id: '2', name: 'B' }], total: 3 },
    })
    const { result } = renderHook(() => usePaginatedList<Item>(fetcher, 1))

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.items.map((i) => i.id)).toEqual(['1'])

    await act(async () => {
      result.current.goToPage(2)
    })
    await waitFor(() => expect(result.current.page).toBe(2))

    expect(fetcher).toHaveBeenLastCalledWith({ page: 2, pageSize: 1 })
    expect(result.current.items.map((i) => i.id)).toEqual(['2'])
  })

  it('goToPage:同页/非法页不重复请求', async () => {
    const fetcher = makeFetcher({ 1: { list: [{ id: '1', name: 'A' }], total: 3 } })
    const { result } = renderHook(() => usePaginatedList<Item>(fetcher, 20))

    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      result.current.goToPage(1)
      result.current.goToPage(0)
      result.current.goToPage(-3)
    })

    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  // 页边界回退:第 1 页取完后有人插了新数据,再取第 2 页时原第 20 条被挤到第 2 页首位。
  // 不去重的话同一个产物/课程在列表里出现两张卡片。
  it('dedupeBy:追加时按 id 去重', async () => {
    const fetcher = makeFetcher({
      1: {
        list: [
          { id: '1', name: 'A' },
          { id: '2', name: 'B' },
        ],
        total: 3,
      },
      2: {
        list: [
          { id: '2', name: 'B' },
          { id: '3', name: 'C' },
        ],
        total: 3,
      },
    })
    const { result } = renderHook(() =>
      usePaginatedList<Item>(fetcher, 2, { dedupeBy: (item) => item.id }),
    )

    await waitFor(() => expect(result.current.loading).toBe(false))
    await act(async () => {
      result.current.loadMore()
    })
    await waitFor(() => expect(result.current.loadingMore).toBe(false))

    expect(result.current.items.map((i) => i.id)).toEqual(['1', '2', '3'])
  })

  it('dedupeBy:不传时保持历史行为(直接拼接,不静默删条目)', async () => {
    const fetcher = makeFetcher({
      1: { list: [{ id: '1', name: 'A' }], total: 2 },
      2: { list: [{ id: '1', name: 'A' }], total: 2 },
    })
    const { result } = renderHook(() => usePaginatedList<Item>(fetcher, 1))

    await waitFor(() => expect(result.current.loading).toBe(false))
    await act(async () => {
      result.current.loadMore()
    })
    await waitFor(() => expect(result.current.loadingMore).toBe(false))

    expect(result.current.items).toHaveLength(2)
  })

  // 后端信封里 total 字段缺失(undefined)时,旧实现 setTotal(undefined) 会让
  // `items.length < undefined` 恒为 false ⇒ 第二页永远取不到。
  it('total 缺失不当作 0:退回"本页是否取满"判定,第二页仍可取', async () => {
    const fetcher = vi.fn(
      async ({
        page,
      }: {
        page: number
        pageSize: number
      }): Promise<{ success: true; data: { list: Item[]; total: number } }> => {
        const byPage: Record<number, Item[]> = {
          1: [{ id: '1', name: 'A' }],
          2: [{ id: '2', name: 'B' }],
        }
        return {
          success: true,
          data: { list: byPage[page] ?? [], total: undefined as unknown as number },
        }
      },
    )
    const { result } = renderHook(() => usePaginatedList<Item>(fetcher, 1))

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.hasMore).toBe(true)

    await act(async () => {
      result.current.loadMore()
    })
    await waitFor(() => expect(result.current.loadingMore).toBe(false))

    expect(fetcher).toHaveBeenLastCalledWith({ page: 2, pageSize: 1 })
    expect(result.current.items.map((i) => i.id)).toEqual(['1', '2'])
  })

  // 下拉刷新与上拉追页并发:先发的旧请求后到时,若不丢弃就会把旧页拼到新列表后面
  // (23 屏手写版里绝大多数没有这道防护)。
  it('过期响应:先发的慢请求后到,不得覆盖新一轮结果', async () => {
    let releaseFirst: (value: Res) => void = () => {}
    const fetcher = vi.fn()
    fetcher.mockImplementationOnce(
      () =>
        new Promise<Res>((resolve) => {
          releaseFirst = resolve
        }),
    )
    fetcher.mockResolvedValueOnce({
      success: true,
      data: { list: [{ id: 'new', name: 'N' }], total: 1 },
    })

    const { result } = renderHook(() => usePaginatedList<Item>(fetcher))

    await act(async () => {
      result.current.refresh()
    })
    await waitFor(() => expect(result.current.items[0]?.id).toBe('new'))

    await act(async () => {
      releaseFirst({ success: true, data: { list: [{ id: 'old', name: 'O' }], total: 1 } })
    })

    expect(result.current.items.map((i) => i.id)).toEqual(['new'])
  })

  // 手写版最常见的一处漏:await 取数没有 try/catch,网络异常(不是 success:false 而是抛错)
  // 时收尾那行执行不到 ⇒ loading 永远 true,屏幕停在骨架屏上出不来。
  it('fetcher 抛错:error 落文案且 loading 必收尾', async () => {
    const fetcher = vi.fn(async () => {
      throw new Error('boom')
    })
    const { result } = renderHook(() => usePaginatedList<Item>(fetcher))

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.error).toBe('boom')
    expect(result.current.items).toHaveLength(0)
  })

  // 跨源合并分页(如「消耗流水 + 充值记录」并成一张时间线):任一源还有下一页就要继续取,
  // 而合并后的 items 条数与任一源的 total 都对不上 ⇒ 默认两分支都判不出来,必须能覆盖。
  it('options.hasMore 覆盖默认到底判定', async () => {
    const fetcher = vi.fn(async () => ({ success: true as const, data: { list: [], total: 999 } }))
    const { result } = renderHook(() =>
      usePaginatedList<Item>(fetcher, 20, { hasMore: () => true }),
    )

    await waitFor(() => expect(result.current.loading).toBe(false))
    // 默认分支会因 items(0) < total(999) 也判 true,这里用反向值钉住"覆盖真的生效"
    expect(result.current.hasMore).toBe(true)
  })

  it('options.hasMore 返回 false 时即使默认分支为真也不再取', async () => {
    const fetcher = vi.fn(async () => ({
      success: true as const,
      data: {
        list: Array.from({ length: 20 }, (_, i) => ({ id: String(i), name: `N${i}` })),
        total: 999,
      },
    }))
    const { result } = renderHook(() =>
      usePaginatedList<Item>(fetcher, 20, { hasMore: () => false }),
    )

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.hasMore).toBe(false)
    act(() => {
      result.current.loadMore()
    })
    expect(fetcher).toHaveBeenCalledTimes(1)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
