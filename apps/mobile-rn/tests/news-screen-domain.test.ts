// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RN 资讯页(NewsScreen)取数域回归(2026-10-28 立)。
 *
 * 立票事实(逐条现读,不是推断):
 *   · 列表取的是 `GET /api/knowledge`(apps/api/src/routes/user/knowledge-routes.ts:22 →
 *     findPublishedKnowledge → **knowledge_base 表**);
 *   · 分类 chips 把 `code` 发出去,而后端 `paginationSchema`
 *     (apps/api/src/routes/user/_shared.ts:14-18)只认 page/pageSize/search ⇒ `code` 被
 *     **Zod 静默剥掉**,7 枚 chip 纯装饰,点哪一枚都是同一份列表;
 *   · 列表项点击接的是 `ArticleDetail` → `GET /api/articles/:id`(**news_articles 表**)
 *     ⇒ 列表给 knowledge 的 id、详情按 news 的 id 查,两条腿跨了两个域,点击恒查不到。
 *   所以这一屏此前不是"样式没对齐",是**链路不自洽**。小程序侧早已是 news 域
 *   (apps/miniapp-taro/src/pkg-content/news/list.tsx:120 getNewsList → /news/articles),
 *   落后的是 RN 这一端。
 *
 * 为什么钉在这里而不是靠对账门:门 257 判的是"这一格有没有屏",不判屏取哪个域;
 * 台账的 note 是散文,改回旧形态它也不会喊。域一致性只有按源码面判才判得住。
 */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it, expect } from 'vitest'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')

const SCREEN = 'apps/mobile-rn/src/screens/NewsScreen.tsx'
const API_CLIENT_NEWS = 'packages/api-client/src/endpoints/community.ts'
const API_CLIENT_NEWS_CATEGORY = 'packages/api-client/src/endpoints/news-category.ts'
const API_NEWS_ROUTE = 'apps/api/src/routes/news.ts'
const SHARED_HOOK = 'packages/shared/src/hooks/use-news-feed.ts'
const SHARED_FEED = 'packages/shared/src/news/feed.ts'
const SHARED_CHANNELS = 'packages/shared/src/news/channels.ts'

/** 取 `const articlesQuerySchema = z.object({...})` 这一段源码体(顶层花括号配平,不猜形态) */
function articlesQuerySchemaSource(): string {
  const src = read(API_NEWS_ROUTE)
  const decl = src.indexOf('const articlesQuerySchema')
  if (decl === -1) throw new Error('news.ts 里找不到 articlesQuerySchema —— 服务端换了形态')
  const open = src.indexOf('{', src.indexOf('z.object', decl))
  if (open === -1) throw new Error('articlesQuerySchema 不是 z.object({...}) 形态')
  let depth = 0
  for (let i = open; i < src.length; i++) {
    const ch = src[i] as string
    if (ch === '{') depth++
    else if (ch === '}') {
      depth--
      if (depth === 0) return src.slice(open, i + 1)
    }
  }
  throw new Error('articlesQuerySchema 花括号没配平 —— 被读的那份文件语法已坏')
}

/** 从 api-client 现读 getNews 真正请求的路径字面量 —— 不在测试里抄第二份真相 */
function getNewsPath(): string {
  const src = read(API_CLIENT_NEWS)
  const start = src.indexOf('export async function getNews(')
  if (start === -1) throw new Error('api-client 里找不到 getNews —— 出口被改名或摘线')
  const body = src.slice(start, start + 400)
  const lit = /[`'"]([^`'"]*articles[^`'"]*)[`'"]/.exec(body)
  if (typeof lit?.[1] !== 'string') throw new Error('没能从 getNews 读出 articles 路径字面量')
  return lit[1]
}

describe('RN 资讯页必须落在 news 域,且列表与详情同域', () => {
  it('列表取数走 api-client 的 getNews,不再自拼 /api/knowledge', () => {
    const src = read(SCREEN)
    expect(src).toMatch(/from '@ihui\/api-client'/)
    expect(src, '资讯列表必须经 getNews 出口(共享层优先,§3)').toMatch(/getNews\s*\(/)
    expect(src, 'knowledge 域取数不得回来(那是本次修掉的根)').not.toMatch(
      /fetchApi\s*[<(][^)]*['"`]\/api\/knowledge/,
    )
  })

  it('列表项点击与列表同域:接 NewsArticle(不再接跨域的 ArticleDetail)', () => {
    const src = read(SCREEN)
    expect(src, '点击必须接 news 域详情路由,否则列表 id 与详情查询不同表').toMatch(
      /navigate\(\s*['"`]NewsArticle['"`]/,
    )
    expect(src, '跨域点击不得回来').not.toMatch(/navigate\(\s*['"`]ArticleDetail['"`]/)
  })

  it('分类 chips 由源头驱动,端内不得再有硬编码 code 组', () => {
    const src = read(SCREEN)
    // 2026-12-19 收口:分类请求改走 api-client 统一端点 getNewsCategories(),真实路径在端点文件里钉住
    expect(src, '分类必须经共享端点 getNewsCategories 现读').toMatch(/getNewsCategories\s*\(/)
    expect(read(API_CLIENT_NEWS_CATEGORY), '端点必须指向 /api/news/categories').toContain(
      "'/api/news/categories'",
    )
    expect(src, '端内硬编码 code 是"点了不筛"的成因,不得回来').not.toMatch(
      /code:\s*['"`]ARTF_INTG['"`]/,
    )
    for (const dead of ['news.catAi', 'news.catMl', 'news.catChip']) {
      expect(
        src,
        `写死的分类 i18n 键 ${dead} 不得回来(分类名住在 news_categories 表)`,
      ).not.toContain(dead)
    }
  })

  it('跨层锁:屏上发得出且 api-client 声明得的查询键,服务端必须认(阳性对照同条命令给)', () => {
    const schemaSrc = articlesQuerySchemaSource()
    // 尺子自身先量住:整棵读空 ⇒ 下面所有断言都会"通过"
    for (const k of ['page', 'pageSize', 'categoryId', 'search']) {
      expect(schemaSrc, `articlesQuerySchema 应含 ${k}`).toContain(`${k}:`)
    }
    expect(schemaSrc, '服务端不认的键不得被算进认的集合').not.toContain('notARealQueryParam:')

    // 2026-12-19 跨端共享收口:参数构造唯一真相源 = shared/news/feed.ts,端内经 useNewsFeed → queryFor 消费。
    // 2026-12-21 频道收口:queryFor 先经 shared/news/channels.ts 的 buildNewsChannelArticlesQuery 组合频道语义,
    // 再交 buildNewsArticlesQuery 出终参;沿「RN 屏 → 共享 hook → 频道组合器 → 参数构造器」整条链钉死。
    const screen = read(SCREEN)
    expect(screen, 'RN 屏必须消费共享状态 hook').toContain('useNewsFeed')
    expect(screen, 'RN 屏取数必须经共享参数构造(queryFor)').toMatch(/feed\.queryFor\s*\(/)
    const hook = read(SHARED_HOOK)
    expect(hook, '共享 hook 必须把频道+页内筛选委托给唯一组合器').toContain(
      'buildNewsChannelArticlesQuery',
    )
    expect(read(SHARED_CHANNELS), '频道组合器必须委托 buildNewsArticlesQuery 出终参').toContain(
      'buildNewsArticlesQuery',
    )
    const feed = read(SHARED_FEED)
    expect(feed, '共享参数构造器必须处理后端认的 categoryId').toContain('categoryId')
    expect(feed, '共享序列化必须发后端认的 search 键').toMatch(/sp\.set\(\s*'search'/)
    expect(feed, 'RN 搜索失效根因:keyword 键绝不能再被序列化').not.toMatch(
      /set\(\s*['"`]keyword['"`]/,
    )
    expect(screen, '屏内不得再出现手拼的 keyword 查询字段').not.toMatch(/keyword\s*\?:/)
    expect(
      schemaSrc,
      'categoryId 必须是服务端顶层键(Zod 会静默剥掉不认的键 ⇒ 筛不动还不报错)',
    ).toContain('categoryId:')

    // api-client 的真实路径必须就是后端注册的资讯列表路由
    const p = getNewsPath()
    const routeSrc = read(API_NEWS_ROUTE)
    expect(routeSrc, `${p} 必须有对应注册形态`).toContain(`'/news/articles'`)
    expect(p).toContain('news/articles')
  })

  it('置顶与分类选项同源:置顶走 pinned 端点,不再拿列表首条冒充', () => {
    const src = read(SCREEN)
    expect(src, '置顶必须走共享端点').toMatch(/getPinnedNewsArticles\s*\(/)
    expect(src, '置顶挑选走共享 pickPinnedNewsArticle').toContain('pickPinnedNewsArticle')
    expect(src, '分类「全部」选项走共享 buildNewsCategoryOptions').toContain(
      'buildNewsCategoryOptions',
    )
  })

  it('已读状态走共享 useNewsReadIds,端内不再自写存储键与解析规则', () => {
    const src = read(SCREEN)
    expect(src, '已读必须复用与 Web 相同的共享 hook').toContain('useNewsReadIds')
    expect(src, '存储键不得端内自己引用,统一收在共享 hook').not.toContain(
      'NEWS_READ_IDS_STORAGE_KEY',
    )
    expect(src, '解析/追加不得端内自己调,统一收在共享 hook').not.toContain('parseNewsReadIds')
    expect(src).not.toContain('withNewsReadId')
  })

  it('资讯列表取数在 api-client 里只有一个出口 getNews,分类屏同走它', () => {
    const categoryScreen = read('apps/mobile-rn/src/screens/NewsCategoryScreen.tsx')
    expect(categoryScreen, '分类屏列表也走唯一出口 getNews').toMatch(/\bgetNews\s*\(/)
    expect(categoryScreen).not.toContain('getNewsArticles')
    const newsCategoryApi = read(API_CLIENT_NEWS_CATEGORY)
    expect(
      newsCategoryApi,
      '同一条 /news/articles 不得保留第二套 getNewsArticles 封装',
    ).not.toMatch(/export\s+async\s+function\s+getNewsArticles/)
    expect(read(SCREEN)).not.toContain('getNewsArticles')
  })

  it('RN 资讯分类屏取数与 Web 同源,点击条目与 Web 同跳详情路由', () => {
    const categoryScreen = read('apps/mobile-rn/src/screens/NewsCategoryScreen.tsx')
    expect(categoryScreen, '分类屏必须走 api-client getNewsCategories').toContain(
      'getNewsCategories',
    )
    expect(categoryScreen, '请求参数必须由共享 buildNewsArticlesQuery 构造').toContain(
      'buildNewsArticlesQuery',
    )
    expect(categoryScreen, '分类屏点击必须跳 NewsArticle 详情,不得留空实现只读展示').toMatch(
      /navigation\.navigate\(\s*['"`]NewsArticle['"`]\s*,\s*\{\s*id\s*\}\s*\)/,
    )
    expect(categoryScreen).not.toContain('useCallback(() => {},')
  })

  it('共享分类屏标题用分类名而不是分页文案「上一页」', () => {
    const sharedCategory = read('packages/app/src/features/news/NewsCategoryScreen.tsx')
    expect(sharedCategory, '共享分类页不得再误用 news.prev(上一页)').not.toContain(
      "title={t('news.prev')}",
    )
    expect(sharedCategory).toMatch(
      /(?:title=\{categoryName \|\| t\('news\.title'\)\}|<Text[^>]*>\{categoryName \|\| t\('news\.title'\)\}<\/Text>)/,
    )
  })

  it('资讯详情页与 Web 共用 getNewsById + 共享归一,不各自定义裸行与标签拆分', () => {
    const detail = read('apps/mobile-rn/src/screens/NewsArticleScreen.tsx')
    expect(detail, '详情取数走 api-client 唯一出口 getNewsById').toContain('getNewsById')
    expect(detail, '详情裸行归一必须复用共享模型').toContain('normalizeNewsArticleDetail')
    expect(detail, 'RN 详情壳不得再绕开 api-client 用 fetchApi 直连').not.toContain('fetchApi')
    expect(detail, '本地裸行类型/标签拆分/投影函数不得回来').not.toMatch(
      /interface NewsRawArticle|function normalizeTags|function toArticle/,
    )
    const sharedDetail = read('packages/shared/src/news/detail.ts')
    expect(sharedDetail).toContain('normalizeNewsTags')
    expect(sharedDetail).toContain('normalizeNewsArticleDetail')
    expect(read('packages/shared/src/news/index.ts')).toContain("export * from './detail'")
  })

  it('日报往期归档与复制全文在 RN/Web 同源,导出函数不得两端各写一份', () => {
    const board = read('packages/app/src/features/news/NewsDailyBoard.tsx')
    expect(board, 'RN 日报板必须用共享 Markdown 导出').toContain('newsReportToMarkdown')
    expect(board, 'RN 日报一手来源必须走共享判定').toContain('isNewsFirstPartySource')
    expect(board, 'RN 日报本期版面目录可跳转栏目').toContain('tocTitle')
    expect(board, 'RN 日报板支持深链指定期号').toContain('initialPeriod')
    expect(
      read('apps/mobile-rn/src/screens/NewsScreen.tsx'),
      'RN 资讯屏把路由期号传给日报板',
    ).toContain('route.params?.period')
    expect(board).toContain('scrollToSection')
    expect(board, 'RN 归档期次必须传给 useNewsReport').toContain('useNewsReport(kind, period)')
    expect(board, 'RN 必须消费服务端 archive').toContain('data.archive')
    expect(board, 'RN 复制按钮由宿主注入剪贴板能力').toContain('onCopyReport')
    expect(read(SCREEN), 'RN 资讯屏必须注入复制全文回调').toContain('onCopyReport=')
    const webDesk = read('apps/web/app/(main)/news/desks/NewsDailyDesk.tsx')
    expect(webDesk).toContain('newsReportToMarkdown')
    expect(webDesk).not.toContain('function reportToMarkdown')
    const webBoard = read('apps/web/app/(main)/news/NewsDailyBoard.tsx')
    expect(webBoard).toContain('newsReportToMarkdown')
    expect(webBoard).not.toContain('function reportToMarkdown')
  })

  it('情报直答在 Web/RN/后端共用共享模型与接口，搜索态两端都接线', () => {
    const sharedAsk = read('packages/shared/src/news/ask.ts')
    expect(sharedAsk, '直答排序与综述必须收在共享模型').toContain('rankNewsAskCandidates')
    expect(sharedAsk).toContain('buildNewsAskResult')
    expect(read('packages/shared/src/news/index.ts')).toContain("export * from './ask'")
    expect(read('packages/shared/src/hooks/use-news-ask.ts')).toContain('getNewsAsk')
    expect(read('packages/api-client/src/endpoints/news.ts')).toContain("'/news/ask'")
    expect(read('apps/api/src/routes/news.ts')).toContain("'/news/ask'")
    expect(read(SCREEN)).toContain('NewsAnswerCard')
    expect(read(SCREEN)).toContain('listHeader={feedListHeader}')
    expect(read('apps/web/app/(main)/news/PageClient.tsx')).toContain('NewsAnswerCard')
    expect(read('apps/web/app/(main)/news/NewsAnswerCard.tsx')).toContain('useNewsAsk')
    expect(read('packages/app/src/features/NewsAnswerCard.tsx')).toContain('useNewsAsk')
    expect(read(SCREEN), 'RN 深链 ?q= 必须直达搜索/情报直答态').toContain('route.params?.q')
    expect(read('apps/mobile-rn/src/navigation/tab-utils.ts')).toContain('q?: string')
  })

  it('资讯频道条同源:目录/文案键/查询参数都取共享层,RN 与 Web 同一套频道目录与文案', () => {
    const screen = read(SCREEN)
    const webBar = read('apps/web/app/(main)/news/NewsChannelBar.tsx')
    const rnBar = read('packages/app/src/features/news/NewsChannelBar.tsx')
    const sharedChannels = read(SHARED_CHANNELS)
    const hook = read(SHARED_HOOK)

    // RN 资讯屏必须渲染频道条，且高亮态来自共享 hook 的 feed.channel
    expect(screen, 'RN 资讯屏必须渲染频道条').toContain('NewsChannelBar')
    expect(screen).toContain('active={feed.channel}')

    // 频道状态/筛选语义唯一源：RN 只用 useNewsFeed 的 channel/selectChannel，页面内不再自己养一份
    expect(screen, 'RN 频道状态必须来自 useNewsFeed').not.toMatch(/useState[^\n]*channel/i)
    expect(screen).toMatch(/useNewsFeed\(\{[\s\S]{0,160}initialChannel/)
    expect(hook, '共享 hook 必须用频道组合器出参').toContain('buildNewsChannelArticlesQuery')
    expect(hook, '共享 hook 的频道态必须经 normalize 归一').toContain('normalizeNewsChannelId')
    expect(sharedChannels, '频道目录唯一源').toContain('NEWS_CHANNELS')
    expect(sharedChannels, '频道文案键唯一源').toContain('NEWS_CHANNEL_I18N_KEYS')
    // Web 频道条同样消费共享频道目录（两端同一份 9 频道清单）
    expect(webBar).toContain('NEWS_CHANNELS')

    // RN 端不得复制频道清单或文案键映射（唯一源在共享层 + 两端同名 i18n 词包）
    expect(screen, 'RN 屏不得手写频道 id 清单').not.toContain("'first-party'")
    expect(screen, 'RN 屏不得手写频道文案键').not.toContain('labelSelected')
    expect(rnBar).toContain('NEWS_CHANNEL_I18N_KEYS')
    expect(rnBar).not.toContain('labelSelected')

    // 旧「只看精选」开关已被频道条「精选」取代，不得回潮成第二套精选筛选
    expect(screen).not.toContain('onlySelected')
    expect(read('packages/app/src/features/news/NewsDeskHeader.tsx')).not.toContain('onlySelected')
    expect(hook).not.toContain('onlySelected')
    expect(hook).not.toContain('setOnlySelected')

    // 深链 ?channel= 与 Web /news?channel= 同口径
    expect(screen).toContain('route.params?.channel')
    expect(read('apps/mobile-rn/src/navigation/tab-utils.ts')).toContain('channel?: string')

    // RN 五语言词包都具备与 Web 同名的 newsChannels 文案
    for (const locale of ['zh-CN', 'en', 'ja', 'ko', 'zh-TW']) {
      const messages = JSON.parse(read(`packages/i18n/messages/mobile-rn/${locale}.json`)) as {
        newsChannels?: Record<string, string>
      }
      expect(
        messages.newsChannels?.labelSelected,
        `${locale} 缺 newsChannels.labelSelected`,
      ).toBeTruthy()
      expect(
        messages.newsChannels?.captionOpinion,
        `${locale} 缺 newsChannels.captionOpinion`,
      ).toBeTruthy()
    }
  })

  it('只看未读与 Web 同口径：RN 共用 useNewsFeed 状态并按已读过滤当前页，五语空态文案齐备', () => {
    const screen = read(SCREEN)
    expect(screen, '只看未读必须消费共享 useNewsFeed 状态').toContain('feed.onlyUnread')
    expect(screen, '切换必须走共享 setOnlyUnread，端内不得另养一份状态').toContain(
      'feed.setOnlyUnread',
    )
    expect(screen, '按已读过滤后的可见列表要传给共享列表').toContain('visibleItems')
    expect(screen, '筛选钮需要未读数提示').toContain('unreadCount')
    expect(screen, '空态走新闻台文案键').toContain("t('newsDesk.unreadEmptyTitle')")
    const header = read('packages/app/src/features/news/NewsDeskHeader.tsx')
    expect(header).toContain('onToggleOnlyUnread')
    expect(header).toContain('unreadCount')
    for (const locale of ['zh-CN', 'en', 'ja', 'ko', 'zh-TW']) {
      const messages = JSON.parse(read(`packages/i18n/messages/mobile-rn/${locale}.json`)) as {
        newsDesk?: Record<string, string>
      }
      expect(messages.newsDesk?.onlyUnread, `${locale} 缺 newsDesk.onlyUnread`).toBeTruthy()
      expect(
        messages.newsDesk?.unreadEmptyTitle,
        `${locale} 缺 newsDesk.unreadEmptyTitle`,
      ).toBeTruthy()
      expect(
        messages.newsDesk?.unreadEmptyHint,
        `${locale} 缺 newsDesk.unreadEmptyHint`,
      ).toBeTruthy()
    }
  })
  it('RN daily board supports weekly/monthly deep links and copy-link action', () => {
    const board = read('packages/app/src/features/news/NewsDailyBoard.tsx')
    expect(board).toContain('initialKind?: NewsReportKind')
    expect(board).toContain('useState<NewsReportKind>(initialKind ?? \'daily\')')
    expect(board).toContain('if (initialKind) setKind(initialKind)')
    expect(board).toContain('buildSiteShareUrl(newsReportSharePath(kind, report.period))')
    expect(board).toContain('onCopyLink?: (url: string)')
    expect(board).toContain("t('newsDesk.copiedLink')")
    const screen = read('apps/mobile-rn/src/screens/NewsScreen.tsx')
    expect(screen).toContain('initialKind={route.params?.kind}')
    expect(screen).toContain('onCopyLink={(url) => {')
    const tabUtils = read('apps/mobile-rn/src/navigation/tab-utils.ts')
    expect(tabUtils).toContain('kind?: NewsReportKind; period?: string')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
