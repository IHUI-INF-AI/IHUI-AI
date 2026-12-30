// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useTt } from '@/i18n'
import { logger } from '@/utils/logger'
import { View, Text, Image, ScrollView } from '@tarojs/components'
import Taro, { useDidShow, useReachBottom, usePullDownRefresh } from '@tarojs/taro'
import { useState, useCallback, useRef } from 'react'
import { getTopicList } from '@/api'
import { TOPIC_EVENT } from '@/constants/events'
import { NavBar, SearchBar } from '@/components'
import ThemeRoot from '@/components/ThemeRoot'
import EmptyState from '@/components/EmptyState'
import LineIcon from '@/components/LineIcon'
import { readCarrierParams } from '@/rn-compat/navigation'
import { Button } from '@ihui/ui-native'
import { rpx } from '@/utils/rpx'

interface TopicItem {
  id: string
  title?: string
  coverImage?: string
  name?: string
  count?: number
  lessonCount?: number
  coverUrl?: string
  description?: string
  participantCount?: number
}

type TabKey = 'recommend' | 'hot' | 'all'

const PAGE_SIZE = 20

export default function TopicListPage() {
  const tt = useTt()
  const [list, setList] = useState<TopicItem[]>([])
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState(false)
  const [from, setFrom] = useState('')
  const [hasMore, setHasMore] = useState(true)
  const [searchText, setSearchText] = useState('')
  const [activeTab, setActiveTab] = useState<TabKey>('recommend')

  const pageRef = useRef(1)
  const hasMoreRef = useRef(true)
  const loadingRef = useRef(false)

  const load = useCallback(
    async (reset = false) => {
      if (loadingRef.current) return
      if (reset) {
        pageRef.current = 1
        hasMoreRef.current = true
        setHasMore(true)
        setError(false)
      }
      if (!hasMoreRef.current && !reset) return
      loadingRef.current = true
      if (reset) {
        setLoading(true)
      } else {
        setLoadingMore(true)
      }
      try {
        const res = await getTopicList({ page: pageRef.current, pageSize: PAGE_SIZE })
        const newList = (res.list || []) as TopicItem[]
        setList((prev) => (reset ? newList : [...prev, ...newList]))
        const total = res.total ?? 0
        const currentCount = reset ? newList.length : list.length + newList.length
        const more = currentCount < total
        hasMoreRef.current = more
        setHasMore(more)
        pageRef.current++
      } catch (e) {
        logger.error('topic/list', '加载话题列表', e)
        if (reset) setError(true)
      } finally {
        loadingRef.current = false
        setLoading(false)
        setLoadingMore(false)
      }
    },
    [list.length],
  )

  const goDetail = useCallback(
    (id: string) => {
      if (from === 'create') {
        const item = list.find((t) => t.id === id)
        const picked = item?.title || item?.name || ''
        Taro.eventCenter.trigger(TOPIC_EVENT, picked)
        // RN 壳 PostCreateScreen 走 rn-compat 导航时把 onPickTopic 回调放进内存参数通道（$rp），
        // 这里同步调用一次，避免小程序原生话题页只能回传事件、无法回填 RN 创建页标签。
        const carrier = readCarrierParams(Taro.getCurrentInstance()?.router?.params?.$rp)
        const cb = carrier?.onPickTopic
        if (typeof cb === 'function') (cb as (name: string) => void)(picked)
        Taro.navigateBack()
      } else {
        Taro.navigateTo({ url: `/pkg-content/topic/detail?id=${id}` })
      }
    },
    [from, list],
  )

  const switchTab = useCallback(
    (tab: TabKey) => {
      if (activeTab === tab) return
      setActiveTab(tab)
      load(true)
    },
    [activeTab, load],
  )

  const onSearch = useCallback(() => {
    load(true)
  }, [load])

  useDidShow(() => {
    const instance = Taro.getCurrentInstance()
    const q = instance?.router?.params
    setFrom(q?.from || '')
    load(true)
  })

  usePullDownRefresh(() => {
    load(true)
      .then(() => Taro.stopPullDownRefresh())
      .catch(() => Taro.stopPullDownRefresh())
  })

  useReachBottom(() => {
    load()
  })

  const tabs: Array<{ key: TabKey; label: string; fb: string }> = [
    { key: 'recommend', label: 'topic.list.recommend', fb: '推荐' },
    { key: 'hot', label: 'topic.list.hot', fb: '热门' },
    { key: 'all', label: 'topic.list.all', fb: '全部' },
  ]

  return (
    <ThemeRoot>
      <View className="min-h-screen bg-background flex flex-col">
        <NavBar title={tt('topic.list.pageTitle', '话题')} showBack />
        <ScrollView scrollY className="flex-1 box-border">
          {/* 对齐 RN TopicListScreen:listContent paddingBottom rpx(40) */}
          <View className="p-[24rpx] pb-[40rpx]">
            {/* 搜索栏(统一圆角输入井,共享 SearchBar) */}
            <SearchBar
              value={searchText}
              placeholder={tt('topic.list.searchPlaceholder', '搜索话题')}
              onInput={setSearchText}
              onSearch={onSearch}
              onClear={() => setSearchText('')}
            />

            {/* 分类 tab 对齐 RN tab:radius 20dp(rpx)→20rpx / bg card;active bg muted + text.primary */}
            <View className="flex gap-[16rpx] mb-[20rpx]">
              {tabs.map((tab) => (
                <Button
                  variant="bare"
                  size="auto"
                  key={tab.key}
                  className={`flex-1 flex items-center justify-center text-body-sm leading-[normal] rounded-md ${activeTab === tab.key ? 'text-foreground bg-muted font-semibold' : 'text-[var(--color-text-tertiary)] bg-card'}`}
                  style={{ height: rpx(64) }}
                  onClick={() => switchTab(tab.key)}
                  hoverClass="opacity-60"
                >
                  <Text>{tt(tab.label, tab.fb)}</Text>
                </Button>
              ))}
            </View>

            {/* 话题列表对齐 RN card:mx 24(外层 padding)/mb 16 / p 24 / radius 16 / bg card;pressed 0.85 */}
            {list.length > 0 ? (
              <View className="flex flex-col gap-[16rpx]">
                {list.map((item) => (
                  <Button
                    variant="bare"
                    key={item.id}
                    className="flex items-center bg-card rounded-md p-[24rpx]"
                    hoverClass="opacity-85"
                    onClick={() => goDetail(item.id)}
                  >
                    {(item.coverImage ?? item.coverUrl) ? (
                      <Image
                        className="w-[100rpx] h-[100rpx] rounded-md bg-muted shrink-0"
                        src={(item.coverImage ?? item.coverUrl) as string}
                        mode="aspectFill"
                      />
                    ) : (
                      <View className="w-[100rpx] h-[100rpx] rounded-md bg-muted shrink-0 flex items-center justify-center">
                        {/* RN coverHash:fontSize 20dp→40rpx / 700 / text.primary→foreground */}
                        <Text className="text-heading font-bold text-foreground">#</Text>
                      </View>
                    )}
                    <View className="flex-1 ml-[24rpx] min-w-none">
                      <Text className="block text-strong text-foreground font-semibold overflow-hidden ihui-ellipsis whitespace-nowrap">
                        #{item.title ?? item.name ?? ''}
                      </Text>
                      {item.description ? (
                        <Text className="block text-label text-[var(--color-text-tertiary)] mt-[8rpx] overflow-hidden ihui-ellipsis whitespace-nowrap">
                          {item.description}
                        </Text>
                      ) : null}
                      <View className="flex gap-[16rpx] mt-[8rpx]">
                        <Text className="text-caption text-[var(--color-text-tertiary)]">
                          {tt('topic.list.participants', '{n} 人参与', {
                            n: item.participantCount || 0,
                          })}
                        </Text>
                        <Text className="text-caption text-[var(--color-text-tertiary)]">
                          {tt('topic.list.posts', '{n} 篇内容', {
                            n: item.count ?? item.lessonCount ?? 0,
                          })}
                        </Text>
                      </View>
                    </View>
                    {/* RN ChevronRight size 18dp→36rpx / color text.tertiary */}
                    <LineIcon
                      name="chevron-right"
                      size={36}
                      className="ml-[16rpx] shrink-0"
                      color="var(--color-text-tertiary)"
                    />
                  </Button>
                ))}
              </View>
            ) : null}

            {/* 状态提示对齐 RN center:py 120rpx / gap 16;字 13dp→26rpx text.tertiary */}
            {list.length === 0 && !loading && !error ? (
              <EmptyState
                text={tt('topic.list.empty', '暂无话题')}
                aiPrompt="还没有话题，帮我发起一个话题或者推荐一些值得聊的话题"
              />
            ) : null}

            {error && !loading ? (
              <Button
                variant="bare"
                className="flex flex-col items-center py-[120rpx] text-[var(--color-text-tertiary)] text-body-sm leading-[normal]"
                onClick={() => load(true)}
                hoverClass="opacity-60"
              >
                <Text className="text-body-sm leading-[normal] text-[var(--color-danger)]">
                  {tt('topic.list.loadFailed', '加载失败')}
                </Text>
                <Text className="text-body-sm leading-[normal] text-foreground mt-[12rpx]">
                  {tt('topic.list.retry', '点击重试')}
                </Text>
              </Button>
            ) : null}

            {loading ? (
              <View className="flex flex-col items-center py-[120rpx] text-[var(--color-text-tertiary)] text-body-sm leading-[normal]">
                <Text>{tt('topic.list.loading', '加载中…')}</Text>
              </View>
            ) : null}

            {/* 加载更多对齐 RN footer:py 24rpx / 字 26rpx text.tertiary */}
            {loadingMore ? (
              <View className="flex flex-col items-center py-[24rpx] text-[var(--color-text-tertiary)] text-body-sm leading-[normal]">
                <Text>{tt('topic.list.loadingMore', '加载中…')}</Text>
              </View>
            ) : null}

            {!loading && !loadingMore && !hasMore && list.length > 0 ? (
              <View className="flex flex-col items-center py-[24rpx] text-[var(--color-text-tertiary)] text-body-sm leading-[normal]">
                <Text>{tt('topic.list.noMore', '没有更多了')}</Text>
              </View>
            ) : null}
          </View>
        </ScrollView>
      </View>
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
