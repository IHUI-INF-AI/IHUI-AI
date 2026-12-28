// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { describe, expect, it } from 'vitest'
import {
  buildNewsArticlesQuery,
  buildNewsCategoryOptions,
  isNewsPinned,
  NEWS_ALL_CATEGORY_ID,
  NEWS_FAVORITE_IDS_STORAGE_KEY,
  NEWS_FAVORITE_SYNC_BASE_STORAGE_KEY,
  NEWS_PAGE_SIZE,
  NEWS_READ_IDS_STORAGE_KEY,
  NEWS_SEARCH_DEBOUNCE_MS,
  mergeNewsFavoriteIds,
  newsArticlesQueryString,
  normalizeNewsArticle,
  normalizeNewsArticleList,
  normalizeNewsCategories,
  normalizeNewsSearchText,
  parseNewsFavoriteIds,
  parseNewsFavoriteSyncBase,
  parseNewsReadIds,
  pickPinnedNewsArticle,
  resolveNewsCategoryFilter,
  resolveNewsSearch,
  toArticleListItem,
  toNewsCategoryArticle,
  withNewsFavoriteId,
  withNewsReadId,
} from '../feed'

describe('资讯共享模型:常量同源', () => {
  it('分页/防抖/已读键唯一固定值', () => {
    expect(NEWS_PAGE_SIZE).toBe(20)
    expect(NEWS_ALL_CATEGORY_ID).toBe('all')
    expect(NEWS_SEARCH_DEBOUNCE_MS).toBe(300)
    expect(NEWS_READ_IDS_STORAGE_KEY).toBe('news_read_ids')
    expect(NEWS_FAVORITE_IDS_STORAGE_KEY).toBe('news_favorite_ids')
    expect(NEWS_FAVORITE_IDS_STORAGE_KEY).not.toBe(NEWS_READ_IDS_STORAGE_KEY)
  })
})

describe('分类归一与选项构造', () => {
  it('过滤无效行,id/name 统一为字符串', () => {
    expect(
      normalizeNewsCategories([
        { id: 1, name: ' 行业动态 ' },
        { id: '', name: '空id' },
        { id: 'X', name: '' },
        null as unknown as { id: string; name: string },
      ]),
    ).toEqual([{ id: '1', name: '行业动态' }])
  })

  it('非数组入参安全回空', () => {
    expect(normalizeNewsCategories(null)).toEqual([])
    expect(normalizeNewsCategories(undefined)).toEqual([])
  })

  it('「全部」永远排第一且文案由调用方传入', () => {
    const options = buildNewsCategoryOptions(
      [
        { id: 'c1', name: 'AI' },
        { id: 'c2', name: '芯片' },
      ],
      '全部',
    )
    expect(options).toEqual([
      { id: 'all', label: '全部' },
      { id: 'c1', label: 'AI' },
      { id: 'c2', label: '芯片' },
    ])
  })
})

describe('请求参数构造 —— 搜索键唯一真相源 search(绝不出 keyword)', () => {
  it('默认分页 + 「全部」不带 categoryId', () => {
    const q = buildNewsArticlesQuery({ page: 1, categoryId: 'all', search: '   ' })
    expect(q).toEqual({ page: 1, pageSize: NEWS_PAGE_SIZE })
    expect(newsArticlesQueryString(q)).toBe('page=1&pageSize=20')
  })

  it('分类与搜索都带上真实键名', () => {
    const q = buildNewsArticlesQuery({
      page: 2,
      pageSize: 10,
      categoryId: 'CAT1',
      search: '  具身智能  ',
    })
    expect(q).toEqual({ page: 2, pageSize: 10, categoryId: 'CAT1', search: '具身智能' })
    const qs = newsArticlesQueryString(q)
    expect(qs).toContain('categoryId=CAT1')
    expect(qs).toContain('search=%E5%85%B7%E8%BA%AB%E6%99%BA%E8%83%BD')
    expect(qs).not.toContain('keyword')
  })

  it('非法页码/页大小回落默认值', () => {
    expect(buildNewsArticlesQuery({ page: Number.NaN, pageSize: 0 })).toEqual({
      page: 1,
      pageSize: NEWS_PAGE_SIZE,
    })
  })

  it('分类筛选把「全部」/空/空白归一为不筛', () => {
    expect(resolveNewsCategoryFilter('all')).toBeUndefined()
    expect(resolveNewsCategoryFilter('')).toBeUndefined()
    expect(resolveNewsCategoryFilter('   ')).toBeUndefined()
    expect(resolveNewsCategoryFilter(null)).toBeUndefined()
    expect(resolveNewsCategoryFilter('CAT1')).toBe('CAT1')
  })

  it('搜索词只去首尾空白', () => {
    expect(normalizeNewsSearchText('  ai  ')).toBe('ai')
    expect(normalizeNewsSearchText(null)).toBe('')
  })
})

describe('文章行归一', () => {
  it('缺省字段统一为 null/0/false,isTop 兼容为 isPinned', () => {
    expect(
      normalizeNewsArticle({ id: 9, title: '标题', isTop: true, viewCount: Number.NaN }),
    ).toEqual({
      id: '9',
      title: '标题',
      summary: null,
      coverImage: '/uploads/news-covers/default-ai.jpg',
      authorName: null,
      categoryId: null,
      categoryName: null,
      viewCount: 0,
      publishedAt: null,
      isPinned: true,
      aiScore: null,
      recommendReason: null,
      sourceUrl: null,
      originalPublishedAt: null,
      isSelected: false,
      storyPublicId: null,
      storyArticleCount: 0,
      storySourceCount: 0,
      storyDevelopmentCount: 0,
      topicTags: [],
    })
    expect(isNewsPinned({ pinned: true })).toBe(true)
    expect(isNewsPinned({ isPinned: false, isTop: true })).toBe(false)
  })

  it('列表丢弃无 id 的脏行', () => {
    const list = normalizeNewsArticleList([
      { id: 'a1', title: 'A', viewCount: 3, isPinned: true },
      { id: '', title: '脏行' },
      null as unknown as { id: string },
    ])
    expect(list.map((a) => a.id)).toEqual(['a1'])
  })

  it('非数组入参安全回空数组', () => {
    expect(normalizeNewsArticleList(undefined)).toEqual([])
  })
})

describe('置顶挑选 —— 只认置顶接口实回行,不做首条顶替', () => {
  it('取第一条置顶行', () => {
    const picked = pickPinnedNewsArticle([
      { id: 'a', isPinned: false },
      { id: 'b', isPinned: true },
      { id: 'c', isTop: true },
    ])
    expect(picked?.id).toBe('b')
  })

  it('没有置顶行就返回 null(不再拿列表首条冒充置顶)', () => {
    expect(pickPinnedNewsArticle([{ id: 'a' }, { id: 'b', isPinned: false }])).toBeNull()
    expect(pickPinnedNewsArticle(null)).toBeNull()
  })
})

describe('归一 → 端内消费面投影', () => {
  const article = normalizeNewsArticle({
    id: 'n1',
    title: '资讯一',
    summary: '摘要',
    coverImage: '/uploads/a.png',
    authorName: '',
    categoryName: 'AI',
    viewCount: 12,
    publishedAt: '2026-12-19T00:00:00.000Z',
    isPinned: true,
  })

  it('RN 共享文章列表项:匿名作者兜底 + 置顶透传 + 封面必有(含失败兜底地址)', () => {
    expect(toArticleListItem(article, { anonymousAuthor: '匿名' })).toEqual({
      id: 'n1',
      title: '资讯一',
      author: '匿名',
      views: 12,
      publishedAt: '2026-12-19T00:00:00.000Z',
      summary: '摘要',
      category: 'AI',
      pinned: true,
      cover: '/uploads/a.png',
      coverFallback: '/uploads/news-covers/default-ai.jpg',
    })
  })

  it('RN 共享文章列表项:事件聚合计数透传(进展/报道/信源),旧数据缺省不写脏字段', () => {
    const storyArticle = normalizeNewsArticle({
      id: 'n2',
      title: '多源事件',
      storyPublicId: 'story-1',
      storyArticleCount: 6,
      storySourceCount: 4,
      storyDevelopmentCount: 3,
    })
    const row = toArticleListItem(storyArticle, { anonymousAuthor: '匿名' })
    expect(row.storyPublicId).toBe('story-1')
    expect(row.storyArticleCount).toBe(6)
    expect(row.storySourceCount).toBe(4)
    expect(row.storyDevelopmentCount).toBe(3)

    const legacy = toArticleListItem(article, { anonymousAuthor: '匿名' })
    expect(legacy.storyPublicId).toBeUndefined()
    expect(legacy.storyArticleCount).toBeUndefined()
    expect(legacy.storySourceCount).toBeUndefined()
    expect(legacy.storyDevelopmentCount).toBeUndefined()
  })

  it('RN 共享文章列表项:无封面回落默认封面,底座解析器同时作用于主封面与兜底封面', () => {
    const noCover = normalizeNewsArticle({ id: 'n3', title: '无封面' })
    const toApi = (url: string) => `https://api.example.com${url}`
    const row = toArticleListItem(noCover, {
      anonymousAuthor: '匿名',
      resolveCoverUrl: toApi,
    })
    expect(row.cover).toBe('https://api.example.com/uploads/news-covers/default-ai.jpg')
    expect(row.coverFallback).toBe('https://api.example.com/uploads/news-covers/default-ai.jpg')

    const withCover = toArticleListItem(article, {
      anonymousAuthor: '匿名',
      resolveCoverUrl: toApi,
    })
    expect(withCover.cover).toBe('https://api.example.com/uploads/a.png')
    expect(withCover.coverFallback).toBe(
      'https://api.example.com/uploads/news-covers/default-ai.jpg',
    )
  })

  it('RN 分类屏条目:封面走可注入解析器,缺封面回落默认封面而非 null', () => {
    const row = toNewsCategoryArticle(article, {
      resolveCoverUrl: (url) => `https://cdn.example.com${url}`,
    })
    expect(row.coverImage).toBe('https://cdn.example.com/uploads/a.png')
    expect(row.coverFallback).toBe('https://cdn.example.com/uploads/news-covers/default-ai.jpg')
    expect(row.isPinned).toBe(true)
    const fallbackRow = toNewsCategoryArticle(normalizeNewsArticle({ id: 'n2' }), {
      resolveCoverUrl: (url) => `https://cdn.example.com${url}`,
    })
    expect(fallbackRow.coverImage).toBe(
      'https://cdn.example.com/uploads/news-covers/default-ai.jpg',
    )
  })
})

describe('已读集合', () => {
  it('脏 JSON/非数组回空表,重复 id 去重', () => {
    expect(parseNewsReadIds(null)).toEqual([])
    expect(parseNewsReadIds('not json')).toEqual([])
    expect(parseNewsReadIds('{"a":1}')).toEqual([])
    expect(parseNewsReadIds('["a","a","",null,"b"]')).toEqual(['a', 'b'])
  })

  it('追加幂等,重复时保持原引用', () => {
    const first: string[] = []
    const next = withNewsReadId(first, 'a')
    expect(next).toEqual(['a'])
    expect(withNewsReadId(next, 'a')).toBe(next)
    expect(withNewsReadId(next, '')).toBe(next)
  })
})

describe('收藏集合', () => {
  it('脏 JSON/非数组回空表,重复 id 去重并剔除空值', () => {
    expect(parseNewsFavoriteIds(null)).toEqual([])
    expect(parseNewsFavoriteIds('')).toEqual([])
    expect(parseNewsFavoriteIds('not json')).toEqual([])
    expect(parseNewsFavoriteIds('{"a":1}')).toEqual([])
    expect(parseNewsFavoriteIds('["a","a","",null,"b"]')).toEqual(['a', 'b'])
  })

  it('增删幂等:状态未变化时保持原引用,取消只删目标项', () => {
    const empty: string[] = []
    const added = withNewsFavoriteId(empty, 'a', true)
    expect(added).toEqual(['a'])
    expect(withNewsFavoriteId(empty, 'a', false)).toBe(empty)
    expect(withNewsFavoriteId(added, 'a', true)).toBe(added)
    expect(withNewsFavoriteId(added, '', true)).toBe(added)
    const two = withNewsFavoriteId(added, 'b', true)
    // 最近收藏排在最前(读取端按该顺序渲染,无需再倒序)
    expect(two).toEqual(['b', 'a'])
    expect(withNewsFavoriteId(two, 'a', false)).toEqual(['b'])
  })

  it('云同步基线解析:容错并校验账号,损坏按首次对齐处理', () => {
    expect(parseNewsFavoriteSyncBase(null)).toBeNull()
    expect(parseNewsFavoriteSyncBase('not json')).toBeNull()
    expect(parseNewsFavoriteSyncBase('{"accountId":"  ","ids":["a"]}')).toBeNull()
    expect(parseNewsFavoriteSyncBase('{"accountId":"u1","ids":["a","a"," "] }')).toEqual({
      accountId: 'u1',
      ids: ['a'],
    })
    expect(NEWS_FAVORITE_SYNC_BASE_STORAGE_KEY).toBe('news_favorite_sync_base')
  })

  it('三向合并:双方新增都保留,任一端删除都能传播,本地顺序在前', () => {
    // 基线 [a,b]:本地删 a 加 c,云端删 b 加 d
    expect(mergeNewsFavoriteIds(['a', 'b'], ['b', 'c'], ['a', 'd'])).toEqual(['c', 'd'])
    // 首次对齐(空基线):本地与云端并集,本地在前
    expect(mergeNewsFavoriteIds([], ['l1', 'l2'], ['r1', 'l2'])).toEqual(['l1', 'l2', 'r1'])
    // 本地删除、云端未变:删除生效
    expect(mergeNewsFavoriteIds(['a', 'b'], ['b'], ['a', 'b'])).toEqual(['b'])
    // 云端删除、本地未变:删除生效
    expect(mergeNewsFavoriteIds(['a', 'b'], ['a', 'b'], ['b'])).toEqual(['b'])
    // 双端都新增相同 id 不重复
    expect(mergeNewsFavoriteIds(['a'], ['a', 'x'], ['a', 'x'])).toEqual(['a', 'x'])
  })
})

describe('搜索词派生(提交优先,否则跟防抖)', () => {
  it('防抖值生效', () => {
    expect(resolveNewsSearch('  ai ', '', null)).toBe('')
    expect(resolveNewsSearch('  ai ', '  ai ', null)).toBe('ai')
  })

  it('提交值与当前输入一致时立即生效,继续输入后回到防抖', () => {
    expect(resolveNewsSearch('ai', '', 'ai')).toBe('ai')
    expect(resolveNewsSearch('ai-bot', '', 'ai')).toBe('')
    expect(resolveNewsSearch('ai-bot', 'ai-bot', 'ai')).toBe('ai-bot')
  })
})

describe('事件聚合覆盖数归一(另外 N 家也报道了)', () => {
  it('保留列表接口补齐的报道数与独立信源数', () => {
    const [item] = normalizeNewsArticleList([
      {
        id: 'a1',
        title: 't',
        storyPublicId: 's1',
        storyArticleCount: 8,
        storySourceCount: 5,
        storyDevelopmentCount: 2,
      },
    ])
    expect(item!.storyArticleCount).toBe(8)
    expect(item!.storySourceCount).toBe(5)
    expect(item!.storyDevelopmentCount).toBe(2)
  })

  it('缺省/脏值归零,不产生 NaN', () => {
    const [a, b] = normalizeNewsArticleList([
      { id: 'a1', title: 't' },
      {
        id: 'a2',
        title: 't',
        storyArticleCount: '2.9' as never,
        storySourceCount: -3,
        storyDevelopmentCount: '3.7' as never,
      },
    ])
    expect(a!.storyArticleCount).toBe(0)
    expect(a!.storySourceCount).toBe(0)
    expect(a!.storyDevelopmentCount).toBe(0)
    expect(b!.storyArticleCount).toBe(2)
    expect(b!.storySourceCount).toBe(0)
    expect(b!.storyDevelopmentCount).toBe(3)
  })
})
