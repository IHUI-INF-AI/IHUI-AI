// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 资讯收藏云同步回归锁(2026-12-20 立)。
 *
 * 钉四件事:
 *  ① 登录后拉取账号收藏,按三向合并与本地合并,双方新增保留、任一端删除传播;
 *  ② 合并结果差量回推(只补新增/只删云端多出的),成功后写回本地与同步基线;
 *  ③ 单次收藏/取消写穿到账号云端并推进基线,离线失败不阻断本地收藏;
 *  ④ 云端拉取失败时本地收藏原样保留、不抛错。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { act, cleanup, render, waitFor } from '@testing-library/react'
import {
  useNewsFavorites,
  type NewsFavoriteStorage,
  type UseNewsFavoritesResult,
} from '@ihui/shared/hooks/use-news-favorites'
import {
  NEWS_FAVORITE_IDS_STORAGE_KEY,
  NEWS_FAVORITE_SYNC_BASE_STORAGE_KEY,
} from '@ihui/shared/news'

const api = vi.hoisted(() => ({
  listFavorites: vi.fn(),
  addFavorite: vi.fn(),
  deleteFavorite: vi.fn(),
  getMe: vi.fn(),
  getToken: vi.fn(),
}))

vi.mock('@ihui/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@ihui/api-client')>()
  return {
    ...actual,
    listFavorites: (...args: unknown[]) => api.listFavorites(...args),
    addFavorite: (...args: unknown[]) => api.addFavorite(...args),
    deleteFavorite: (...args: unknown[]) => api.deleteFavorite(...args),
    getMe: (...args: unknown[]) => api.getMe(...args),
    getToken: (...args: unknown[]) => api.getToken(...args),
  }
})

function makeAdapter(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial))
  const adapter: NewsFavoriteStorage = {
    getItem: vi.fn((key: string) => store.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      store.set(key, value)
    }),
  }
  return { adapter, store }
}

function page(list: Array<{ resourceId: string }>) {
  return {
    success: true,
    data: { list, total: list.length, page: 1, pageSize: 100 },
  }
}

function mount(adapter: NewsFavoriteStorage) {
  const latest: { current: UseNewsFavoritesResult | null } = { current: null }
  function Harness() {
    latest.current = useNewsFavorites(adapter, { accountId: 'u1' })
    return null
  }
  render(React.createElement(Harness))
  return latest
}

beforeEach(() => {
  cleanup()
  api.listFavorites.mockReset()
  api.addFavorite.mockReset()
  api.deleteFavorite.mockReset()
  api.getMe.mockReset()
  api.getToken.mockReset()
  api.listFavorites.mockResolvedValue(page([]))
  api.addFavorite.mockResolvedValue({ success: true, data: { favorited: true } })
  api.deleteFavorite.mockResolvedValue({ success: true, data: { favorited: false } })
  api.getToken.mockReturnValue(null)
})

describe('useNewsFavorites 账号云同步', () => {
  it('三向合并 + 差量回推 + 写回本地与基线', async () => {
    const { adapter, store } = makeAdapter({
      [NEWS_FAVORITE_IDS_STORAGE_KEY]: JSON.stringify(['keep', 'localNew']),
      [NEWS_FAVORITE_SYNC_BASE_STORAGE_KEY]: JSON.stringify({
        accountId: 'u1',
        ids: ['drop', 'keep'],
      }),
    })
    // 云端删了 keep、保留了 drop、新增 remoteNew
    api.listFavorites.mockResolvedValue(
      page([{ resourceId: 'drop' }, { resourceId: 'remoteNew' }]),
    )

    const latest = mount(adapter)
    await waitFor(() => expect(latest.current?.favoriteIds).toEqual(['localNew', 'remoteNew']))
    // 只回推差量:补本地新增 localNew;删除云端多出的 drop(keep 云端已无)
    expect(api.addFavorite).toHaveBeenCalledTimes(1)
    expect(api.addFavorite).toHaveBeenCalledWith('news', 'localNew')
    expect(api.deleteFavorite).toHaveBeenCalledTimes(1)
    expect(api.deleteFavorite).toHaveBeenCalledWith('news', 'drop')
    expect(api.listFavorites).toHaveBeenCalledWith({
      resourceType: 'news',
      page: 1,
      pageSize: 100,
    })
    expect(JSON.parse(store.get(NEWS_FAVORITE_IDS_STORAGE_KEY) ?? '[]')).toEqual([
      'localNew',
      'remoteNew',
    ])
    expect(JSON.parse(store.get(NEWS_FAVORITE_SYNC_BASE_STORAGE_KEY) ?? '{}')).toEqual({
      accountId: 'u1',
      ids: ['localNew', 'remoteNew'],
    })
  })

  it('云端拉取失败时保留本地收藏且不抛错', async () => {
    const { adapter, store } = makeAdapter({
      [NEWS_FAVORITE_IDS_STORAGE_KEY]: JSON.stringify(['a', 'b']),
    })
    api.listFavorites.mockResolvedValue({ success: false, error: 'offline' })
    const latest = mount(adapter)
    await waitFor(() => expect(latest.current?.favoriteIds).toEqual(['a', 'b']))
    expect(api.addFavorite).not.toHaveBeenCalled()
    expect(api.deleteFavorite).not.toHaveBeenCalled()
    expect(JSON.parse(store.get(NEWS_FAVORITE_IDS_STORAGE_KEY) ?? '[]')).toEqual(['a', 'b'])
  })

  it('收藏/取消写穿云端并推进基线,接口失败不阻断本地变化', async () => {
    const { adapter, store } = makeAdapter()
    const latest = mount(adapter)
    await waitFor(() => expect(api.listFavorites).toHaveBeenCalled())

    act(() => latest.current?.toggleFavorite('x'))
    expect(latest.current?.favoriteIds).toEqual(['x'])
    await waitFor(() => expect(api.addFavorite).toHaveBeenCalledWith('news', 'x'))
    await waitFor(() =>
      expect(JSON.parse(store.get(NEWS_FAVORITE_SYNC_BASE_STORAGE_KEY) ?? '{}').ids).toEqual(['x']),
    )

    api.deleteFavorite.mockResolvedValueOnce({ success: false, error: 'offline' })
    act(() => latest.current?.toggleFavorite('x'))
    expect(latest.current?.favoriteIds).toEqual([])
    await waitFor(() => expect(api.deleteFavorite).toHaveBeenCalledWith('news', 'x'))
    // 失败不撤回本地收藏,基线保持含 x,下次同步按本地删除继续重试
    expect(latest.current?.favoriteIds).toEqual([])
    expect(JSON.parse(store.get(NEWS_FAVORITE_SYNC_BASE_STORAGE_KEY) ?? '{}').ids).toEqual(['x'])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
