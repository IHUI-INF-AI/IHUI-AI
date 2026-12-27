// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 端内独立实现:本路由是 AI 工具榜单,与学习积分榜类共享屏业务对象不同,不参与镜像对账
import { pickField as pick } from './field-pick'
import { useI18n, type TtFn } from '@/i18n'
import SearchBar from '@/components/SearchBar'
import { View, Text, Image, ScrollView } from '@tarojs/components'
import Taro, { useReachBottom, usePullDownRefresh } from '@tarojs/taro'
import { useState, useCallback, useEffect, useRef } from 'react'
import * as api from '@/api'
import ThemeRoot from '@/components/ThemeRoot'
// 屏幕状态四件套的小程序镜像件(对齐 RN 端 packages/app/src/components/ScreenStates.tsx)
import { EmptyState, ErrorState, ScreenSkeleton } from '@/components/ScreenStates.taro'
import { WEB_BASE_URL } from '@/constants/web-portal'
import Button from '@/components/Button'

/** AI 工具榜单条目(后端字段命名不统一,pick 函数兼容多命名) */
interface ToolItem {
  id: string | number
  [key: string]: unknown
}

/** 文件类型 tab:全部(0)/文本(1)/音频(2)/图片(3)/视频(4) */
type FileType = 0 | 1 | 2 | 3 | 4

/** tab → ai_world_categories.slug(库内 12 类里与画幅对应的四类;文本档取对话助手) */
const TOOL_CATEGORY_BY_TAB: Record<FileType, string | undefined> = {
  0: undefined,
  1: 'chat',
  2: 'audio',
  3: 'image',
  4: 'video',
}

const FILE_TABS = (tt: TtFn): { key: FileType; labelKey: string; fallback: string }[] => [
  { key: 0, labelKey: 'common.all', fallback: tt('common.all', '全部') },
  { key: 1, labelKey: 'aigc.list.catText', fallback: tt('aigc.list.catText', '文本') },
  { key: 2, labelKey: 'aigc.list.catAudio', fallback: tt('aigc.list.catAudio', '音频') },
  { key: 3, labelKey: 'aigc.list.catImage', fallback: tt('aigc.list.catImage', '图片') },
  { key: 4, labelKey: 'aigc.list.catVideo', fallback: tt('aigc.list.catVideo', '视频') },
]

const PAGE_SIZE = 10

export default function RankingIndex() {
  const { t } = useI18n()
  /** i18n 兜底:key 未命中时返回 fallback */
  const tt = useCallback((k: string, fb: string) => (t(k) === k ? fb : t(k)), [t])

  const [list, setList] = useState<ToolItem[]>([])
  const [loading, setLoading] = useState(false)
  /** 首屏两条腿都取不到 ⇒ 错误态;此前静默落成"暂无数据",把网络失败说成空榜单 */
  const [failed, setFailed] = useState(false)
  const [fileType, setFileType] = useState<FileType>(0)
  const [keyword, setKeyword] = useState('')
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(true)
  /** 请求会话标识:每次 reload(切 tab / 搜索 / 下拉刷新)递增,在途旧请求回包一律丢弃 */
  const epochRef = useRef(0)

  const fetchPage = useCallback(
    async (curPage: number, ft: FileType, kw: string): Promise<boolean> => {
      const myEpoch = epochRef.current
      setFailed(false)
      try {
        // 数据源 = AI World 工具库(ai_world_items kind='tool');原 /ranking/list 后端从未注册,
        // 兜底 getRankingList() 打的是用户积分榜,业务对象不同 ⇒ 整屏恒空/错数据
        const res = (await api.get('/ai-world/tools', {
          category: TOOL_CATEGORY_BY_TAB[ft],
          limit: PAGE_SIZE,
          offset: (curPage - 1) * PAGE_SIZE,
          search: kw || undefined,
          order: 'hot',
        })) as { items?: ToolItem[]; total?: number } | undefined
        // 会话已切换(reload 递增了 epoch):旧分类/关键词的在途回包直接丢弃,
        // 不碰 list/hasMore/failed,避免旧数据被追加进新列表
        if (myEpoch !== epochRef.current) return false
        const newList = res?.items || []
        setList((prev) => (curPage === 1 ? newList : [...prev, ...newList]))
        const total = res?.total ?? newList.length
        const more = newList.length >= PAGE_SIZE && curPage * PAGE_SIZE < total
        setHasMore(more)
        return more
      } catch {
        if (myEpoch !== epochRef.current) return false
        setList([])
        setHasMore(false)
        setFailed(true)
        return false
      }
    },
    [],
  )

  const reload = useCallback(
    async (ft: FileType, kw: string) => {
      const myEpoch = ++epochRef.current
      setLoading(true)
      setPage(1)
      await fetchPage(1, ft, kw)
      // 仅当本会话仍是最新时才收 loading,避免旧 reload 抢先关掉新会话的加载态
      if (myEpoch === epochRef.current) setLoading(false)
    },
    [fetchPage],
  )

  const reloadRef = useRef(reload)
  reloadRef.current = reload
  useEffect(() => {
    void reloadRef.current(0, '')
  }, [])

  const onTabChange = useCallback(
    (ft: FileType) => {
      if (ft === fileType) return
      setFileType(ft)
      void reload(ft, keyword)
    },
    [fileType, keyword, reload],
  )

  const onSearchConfirm = useCallback(() => {
    void reload(fileType, keyword)
  }, [fileType, keyword, reload])

  const onScrollToLower = useCallback(() => {
    if (loading || !hasMore) return
    const myEpoch = epochRef.current
    const next = page + 1
    setLoading(true)
    void fetchPage(next, fileType, keyword)
      .then(() => {
        // 会话已切换:旧请求回包不得把 page 覆盖回旧值,也不得关掉新会话的 loading
        if (myEpoch !== epochRef.current) return
        setPage(next)
        setLoading(false)
      })
      .catch(() => {
        // 取数失败时同样收起 loading,避免"加载中"卡死(会话切换则忽略旧回包)
        if (myEpoch !== epochRef.current) return
        setLoading(false)
      })
  }, [loading, hasMore, page, fileType, keyword, fetchPage])

  useReachBottom(onScrollToLower)
  usePullDownRefresh(() => {
    void reload(fileType, keyword).finally(() => Taro.stopPullDownRefresh())
  })

  const goDetail = useCallback((id: string | number) => {
    Taro.navigateTo({ url: `/pkg-ai/ranking/detail?id=${id}` })
  }, [])

  return (
    <View className="min-h-screen bg-background pb-[48rpx]">
      {/* header 对齐 RN RankingScreen header(返回键由微信原生导航栏承担 / 标题 48rpx/700,页底色无卡片底) */}
      <View className="flex flex-col px-[20rpx] pt-[24rpx] pb-[16rpx]">
        <View className="flex flex-row items-center justify-between">
          <Text className="text-display font-bold text-foreground">
            {tt('ranking.listTitle', 'AI榜单')}
          </Text>
          <Button
            variant="ghost"
            style={{ height: 'auto' }}
            className="inline-flex items-center justify-center py-[10rpx] px-[20rpx] ui-chip rounded-md bg-card"
            onClick={() => {
              const title = tt('aiWorld.title', 'AI 世界')
              Taro.navigateTo({
                url: `/pages/webview/index?url=${encodeURIComponent(
                  `${WEB_BASE_URL}/ai-world`,
                )}&title=${encodeURIComponent(title)}`,
              })
            }}
            hoverClass="opacity-60"
          >
            <Text className="text-label text-muted-foreground">
              {tt('aiWorld.fullWorld', '完整 AI 世界')}
            </Text>
          </Button>
        </View>
      </View>

      {/* 搜索框(圆角输入井,引用共享 SearchBar) */}
      <SearchBar
        value={keyword}
        placeholder={tt('ranking.searchPlaceholder', '搜索 AI 工具')}
        onInput={setKeyword}
        onSearch={onSearchConfirm}
        onClear={() => setKeyword('')}
      />

      {/* 文件类型筛选 tab(对齐 RN RankingScreen tab:圆角24rpx / bg-card,激活 bg-primary) */}
      <ScrollView scrollX className="whitespace-nowrap">
        <View className="whitespace-nowrap flex flex-row py-[16rpx] px-[20rpx]">
          {FILE_TABS(tt).map((tab) => (
            <Button
              variant="ghost"
              style={{ height: 'auto' }}
              key={tab.key}
              className={`inline-flex items-center justify-center py-[12rpx] px-[24rpx] mr-[12rpx] ui-chip rounded-md ${
                fileType === tab.key ? 'bg-primary' : 'bg-card'
              }`}
              onClick={() => onTabChange(tab.key)}
              hoverClass="opacity-60"
            >
              <Text
                className={`text-body ${
                  fileType === tab.key ? 'text-primary-foreground' : 'text-muted-foreground'
                }`}
              >
                {tt(tab.labelKey, tab.fallback)}
              </Text>
            </Button>
          ))}
        </View>
      </ScrollView>

      {/* 榜单列表(对齐 RN RankingScreen card:行布局 / p28rpx / 圆角24rpx / 2rpx描边 bg-background) */}
      {list.length ? (
        <View className="p-[28rpx] pb-[64rpx]">
          {list.map((item) => {
            const raw = item as Record<string, unknown>
            const logo = pick(raw, ['logo', 'avatar', 'icon', 'coverImage', 'field1'])
            const name = pick(raw, ['name', 'title'])
            const desc = pick(raw, ['desc', 'description', 'intro', 'summary'])
            const attention = pick(raw, ['attention', 'viewCount', 'collectCount'])
            const category =
              pick(raw, ['category', 'cate']) || tt('ranking.generalHelper', '通用助手')
            const price = pick(raw, ['price']) || tt('ranking.free', '免费')
            return (
              <ThemeRoot key={item.id}>
                <Button
                  variant="ghost"
                  style={{ height: 'auto' }}
                  className="flex items-center bg-background border border-solid border-line-container rounded-lg p-[28rpx] mb-[16rpx]"
                  onClick={() => goDetail(item.id)}
                  hoverClass="opacity-60"
                >
                  {logo ? (
                    <Image
                      className="w-[88rpx] h-[88rpx] rounded-2xl border-[length:2rpx] border-solid border-line-container bg-[var(--color-muted)] shrink-0"
                      src={logo}
                      mode="aspectFill"
                    />
                  ) : null}
                  <View className="flex-1 ml-[20rpx] overflow-hidden flex flex-col gap-[16rpx]">
                    <Text className="text-title font-semibold text-foreground leading-[1.4] line-clamp-1">
                      {name || '-'}
                    </Text>
                    {desc ? (
                      <Text className="text-caption text-[var(--color-text-tertiary)] leading-[1.5] line-clamp-2">
                        {desc}
                      </Text>
                    ) : null}
                    <View className="flex flex-wrap gap-x-[24rpx] gap-y-[8rpx]">
                      <Text className="text-caption text-muted-foreground">
                        {tt('ranking.detail.attention', '关注度')}: {attention || '-'}
                      </Text>
                      <Text className="text-caption text-muted-foreground">
                        {tt('ranking.detail.category', '类别')}: {category}
                      </Text>
                      <Text className="text-caption text-[var(--color-success)]">
                        {tt('ranking.detail.price', '价格')}: {price}
                      </Text>
                    </View>
                  </View>
                </Button>
              </ThemeRoot>
            )
          })}
        </View>
      ) : null}

      {/* 首屏取不到(主腿 + 兜底腿都失败)⇒ 错误态 + 重试(对齐 RN RankingScreen 的 ErrorState
          retryLabel=ranking.retry);此前一律落"暂无数据",失败与空榜混成一桶 */}
      {failed && !list.length ? (
        <View className="p-[20rpx]">
          <ErrorState
            message={tt('common.failed', '加载失败')}
            onRetry={() => {
              void reload(fileType, keyword)
            }}
            retryLabel={tt('ranking.retry', '重试')}
          />
        </View>
      ) : null}

      {!loading && !failed && !list.length ? (
        <EmptyState title={tt('ranking.empty', '暂无数据')} />
      ) : null}

      {loading ? <ScreenSkeleton variant="list" count={5} /> : null}
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
