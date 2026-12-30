// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useTt, type TtFn, t } from '@/i18n'
import { View, Text, ScrollView, Image } from '@tarojs/components'
import LineIcon from '@/components/LineIcon'
import { Button } from '@ihui/ui-native'
import { rpx } from '@/utils/rpx'
import Taro, { usePullDownRefresh, useReachBottom, useDidShow } from '@tarojs/taro'
import { useState, useCallback, useRef } from 'react'
import { logger } from '@/utils/logger'
import { getAgentList } from '@/api'
import { REMOTE_ICONS } from '@/constants/remote-icons'
import ThemeRoot from '@/components/ThemeRoot'
import EmptyState from '@/components/EmptyState'
import { CategoryMenu } from '@ihui/rn-app/components/category/CategoryMenu'
import { onToast } from '@/host/on-toast'

/**
 * 远程图标静态注册表:noUncheckedIndexedAccess 下 Record 点号访问返回 string | undefined,
 * 此处断言为具体接口类型(所用 key 均为静态已确认存在),保证点号访问返回 string。
 */
const ICONS = REMOTE_ICONS as {
  aitext: string
  model: string
  imageOr: string
  aiVideo: string
  aimusic: string
  jiqirenBig: string
  jiqiren: string
  plazaIcon01: string
  hot: string
  message: string
  empty: string
  tishiIcon: string
}

type CategoryKey = 'chat' | 'image' | 'video' | 'voice' | 'agent' | 'plaza'

interface ModelEntry {
  key: string
  name: string
  desc: string
  icon: string
  category: CategoryKey
  uses: number
  route?: string
  featured?: boolean
}

/** 本地默认模型入口(对齐原项目 pages/table/tools/index.vue 的特殊模型聚合) */
const DEFAULT_MODELS = (tt: TtFn): ModelEntry[] => [
  {
    key: 'gemini-flash',
    name: 'Gemini-2.5-flash',
    desc: tt('aiSpecial.d1', 'Google Gemini 2.5 Flash 文本模型,快速响应、多模态输入'),
    icon: ICONS.aitext,
    category: 'chat',
    uses: 2300,
    route: '/pkg-ai/ai/chat?model=gemini-2.5-flash',
    featured: true,
  },
  {
    key: 'httpmodel',
    name: 'HttpModel',
    desc: tt('aiSpecial.d2', '通用 HTTP 模型代理,支持自定义模型接入'),
    icon: ICONS.model,
    category: 'chat',
    uses: 540,
    route: '/pkg-ai/ai/chat',
  },
  {
    key: 'nanobanana',
    name: 'NanoBanana',
    desc: tt('aiSpecial.d3', 'Google 图片编辑模型,支持自然语言指令编辑图片'),
    icon: ICONS.imageOr,
    category: 'image',
    uses: 1280,
    route: '/pkg-ai/ai/image',
    featured: true,
  },
  {
    key: 'veo3',
    name: 'Veo3',
    desc: tt('aiSpecial.d4', 'Google 视频生成模型,支持高质量文生视频'),
    icon: ICONS.aiVideo,
    category: 'video',
    uses: 860,
    route: '/pkg-ai/ai/video',
    featured: true,
  },
  {
    key: 'tts',
    name: tt('ai.special.cat.voice', 'AI 语音'),
    desc: tt('aiSpecial.d5', '文本转语音,支持多语种自然发音'),
    icon: ICONS.aimusic,
    category: 'voice',
    uses: 420,
    route: '/pkg-ai/ai/voice',
  },
  {
    key: 'agent',
    name: tt('aiGroup.title', '智能体广场'),
    desc: tt('aiSpecial.d6', '多场景智能体:办公/写作/编程/教育/生活'),
    icon: ICONS.jiqirenBig,
    category: 'agent',
    uses: 3100,
    route: '/pkg-ai/ai/agent',
    featured: true,
  },
  {
    key: 'plaza',
    name: tt('ai.special.cat.plaza', '模型广场'),
    desc: tt('aiSpecial.d7', '探索更多 AI 模型与厂商能力'),
    icon: ICONS.plazaIcon01,
    category: 'plaza',
    uses: 780,
    route: '/pages/plaza/index/index',
  },
]

export default function SpecialModelsPage() {
  const tt = useTt()

  const [models, setModels] = useState<ModelEntry[]>(DEFAULT_MODELS(tt))
  const [activeCategory, setActiveCategory] = useState<CategoryKey | 'all'>('all')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const [hasMore, setHasMore] = useState(false)

  const loadingRef = useRef(false)
  const hasMoreRef = useRef(false)

  const categories: Array<{ key: CategoryKey | 'all'; label: string; icon: string }> = [
    { key: 'all', label: tt('ai.special.cat.all', '全部'), icon: ICONS.hot },
    { key: 'chat', label: tt('ai.special.cat.chat', 'AI 对话'), icon: ICONS.message },
    { key: 'image', label: tt('ai.special.cat.image', 'AI 绘图'), icon: ICONS.imageOr },
    { key: 'video', label: tt('ai.special.cat.video', 'AI 视频'), icon: ICONS.aiVideo },
    { key: 'voice', label: tt('ai.special.cat.voice', 'AI 语音'), icon: ICONS.aimusic },
    { key: 'agent', label: tt('ai.special.cat.agent', '智能体'), icon: ICONS.jiqirenBig },
    { key: 'plaza', label: tt('ai.special.cat.plaza', '模型广场'), icon: ICONS.plazaIcon01 },
  ]

  const load = useCallback(
    async (reset = false) => {
      if (loadingRef.current) return
      if (!reset && !hasMoreRef.current) return
      loadingRef.current = true
      setLoading(true)
      if (reset) {
        setError(false)
        setModels(DEFAULT_MODELS(tt))
        hasMoreRef.current = false
        setHasMore(false)
      }
      try {
        const res = await getAgentList()
        const agentModels: ModelEntry[] = (res.list || []).map((a) => ({
          key: `agent-${a.id}`,
          name: a.name,
          desc: a.desc || '',
          icon: ICONS.jiqiren,
          category: 'agent',
          uses: Number(a.uses ?? 0),
          route: `/pkg-ai/ai/agent-detail?id=${a.id}`,
        }))
        setModels((prev) => {
          const existKeys = new Set(prev.map((m) => m.key))
          const merged = [...prev, ...agentModels.filter((m) => !existKeys.has(m.key))]
          return merged
        })
        hasMoreRef.current = false
        setHasMore(false)
      } catch (e) {
        logger.error('ai/special', tt('aiSpecial.q1', '加载智能体列表'), e)
        setError(true)
      } finally {
        loadingRef.current = false
        setLoading(false)
      }
    },
    [tt],
  )

  useDidShow(() => {
    void load(true)
  })

  usePullDownRefresh(() => {
    void load(true).finally(() => Taro.stopPullDownRefresh())
  })

  useReachBottom(() => {
    if (hasMoreRef.current) void load(false)
  })

  const filtered =
    activeCategory === 'all' ? models : models.filter((m) => m.category === activeCategory)
  const featured = models.filter((m) => m.featured)

  const onEnter = useCallback(
    (m: ModelEntry) => {
      if (m.route) {
        Taro.navigateTo({ url: m.route }).catch((e) => {
          logger.error('ai/special', t('aiSpecial.y1', { p1: m.key }), e)
          onToast(tt('ai.special.pageError', '操作失败'), { kind: 'error' })
        })
      } else {
        onToast(tt('ai.special.pageError', '操作失败'), { kind: 'error' })
      }
    },
    [tt],
  )

  const goHistory = useCallback(() => {
    Taro.navigateTo({ url: '/pkg-ai/ai/history' }).catch(() => {
      onToast(tt('ai.special.historySoon', '历史记录即将开放'), { kind: 'info' })
    })
  }, [tt])

  return (
    <ThemeRoot className="min-h-screen bg-background pb-[60rpx] box-border">
      {/* Banner —— 2026-11-25 卡片内边距归一到 card-spec 的 12(24rpx):此前 32rpx(16),与全站卡片差一档 */}
      <View className="relative mx-[20rpx] mt-[36rpx] mb-[24rpx] p-[24rpx] ui-card rounded-lg overflow-hidden bg-card">
        <View
          className="absolute top-none left-none right-none bottom-none z-0"
          style={{ background: 'var(--color-secondary)' }}
        />
        <View className="relative z-10">
          <Text className="block text-heading-sm font-bold text-foreground leading-[1.4]">
            {tt('ai.special.bannerTitle', 'AI 专题聚合')}
          </Text>
          <Text className="block mt-[12rpx] text-label text-muted-foreground leading-[1.5]">
            {tt(
              'ai.special.bannerDesc',
              '一站式聚合 AI 对话/绘图/视频/语音/智能体/模型广场,精选推荐能力即时使用',
            )}
          </Text>
        </View>
        <Button
          size="auto"
          variant="ghost"
          className="relative z-10 inline-flex items-center gap-[8rpx] mt-[24rpx] py-[12rpx] px-[28rpx] bg-muted rounded-md"

          onClick={goHistory}
          hoverClass="opacity-60"
        >
          <LineIcon
            name="clock"
            size={26}
            color="var(--color-foreground)"
            style={{ display: 'block' }}
          />
          <Text className="text-body-sm leading-[normal] text-foreground">
            {tt('ai.special.history', '我的使用记录')}
          </Text>
        </Button>
      </View>

      {/* 精选推荐 */}
      {featured.length > 0 ? (
        <View className="mx-[24rpx] mb-[24rpx]">
          <Text className="block text-title font-semibold text-foreground mb-[16rpx]">
            {tt('ai.special.featured', '精选推荐')}
          </Text>
          <ScrollView scrollX className="whitespace-nowrap w-full" enhanced showScrollbar={false}>
            {featured.map((m) => (
              <Button
                size="auto"
                key={`f-${m.key}`}
                variant="ghost"
                className="inline-flex flex-col items-center mr-[16rpx] py-[24rpx] px-[16rpx] bg-card rounded-md align-top"

                onClick={() => onEnter(m)}
                hoverClass="opacity-60"
                style={{ width: rpx(200) }}
              >
                <View className="w-[80rpx] h-[80rpx] flex items-center justify-center bg-muted rounded-xl">
                  <Image src={m.icon} className="w-[48rpx] h-[48rpx]" mode="aspectFit" />
                </View>
                <Text className="block mt-[12rpx] text-body-sm leading-[normal] text-foreground font-medium max-w-full overflow-hidden ihui-ellipsis whitespace-nowrap">
                  {m.name}
                </Text>
                <Text className="block mt-[4rpx] text-caption text-[var(--color-text-tertiary)]">
                  {tt('ai.special.useCount', '{n} 次使用', { n: m.uses })}
                </Text>
              </Button>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* 分类选择:统一走共享 CategoryMenu(与 RN 同一组件、同一呈现) */}
      <View className="mb-[16rpx] px-[24rpx]">
        <CategoryMenu
          items={categories.map((c) => ({
            id: c.key,
            label: c.label,
            image: { uri: c.icon },
          }))}
          selectedId={activeCategory}
          onSelect={(id) => setActiveCategory(id as CategoryKey | 'all')}
        />
      </View>

      {/* 应用列表 */}
      {filtered.length > 0 ? (
        <View className="px-[24rpx] flex flex-col gap-[16rpx]">
          {filtered.map((m) => (
            <View key={m.key} className="flex p-[24rpx] bg-card rounded-lg">
              <View className="w-[96rpx] h-[96rpx] flex items-center justify-center bg-muted rounded-xl flex-shrink-0">
                <Image src={m.icon} className="w-[56rpx] h-[56rpx]" mode="aspectFit" />
              </View>
              <View className="flex-1 min-w-none ml-[20rpx] flex flex-col">
                <View className="flex items-center justify-between gap-[12rpx]">
                  <Text className="text-title font-semibold text-foreground flex-1 min-w-none overflow-hidden ihui-ellipsis whitespace-nowrap">
                    {m.name}
                  </Text>
                  <Text className="text-caption text-[var(--color-text-tertiary)] flex-shrink-0">
                    {tt('ai.special.useCount', '{n} 次使用', { n: m.uses })}
                  </Text>
                </View>
                <Text className="block mt-[8rpx] text-body text-muted-foreground leading-[36rpx]">
                  {m.desc}
                </Text>
                <Button
                  size="auto"
                  variant="ghost"
                  className="self-start mt-[16rpx] py-[8rpx] px-[20rpx] bg-cta text-cta-foreground rounded-md"

                  onClick={() => onEnter(m)}
                  hoverClass="opacity-60"
                >
                  <Text className="text-body-sm leading-[normal] text-[var(--color-surface-light)] font-semibold">
                    {tt('ai.special.useBtn', '立即使用')}
                  </Text>
                </Button>
              </View>
            </View>
          ))}
        </View>
      ) : null}

      {/* 状态 */}
      {!loading && filtered.length === 0 && !error ? (
        <EmptyState
          text={tt('ai.special.empty', '暂无内容')}
          aiPrompt="AI 专区暂时没有内容，帮我推荐一些适合我的 AI 工具或玩法"
        />
      ) : null}

      {error && !loading ? (
        <Button
          variant="bare"
          className="flex flex-col items-center py-[80rpx] text-body-sm leading-[normal] text-muted-foreground"
          onClick={() => void load(true)}
          hoverClass="opacity-60"
        >
          <Image
            src={ICONS.tishiIcon}
            className="w-[80rpx] h-[80rpx] mb-[16rpx]"
            mode="aspectFit"
          />
          <Text className="text-body-sm leading-[normal] text-muted-foreground">
            {tt('ai.special.error', '加载失败')}
          </Text>
          <Text className="mt-[12rpx] text-body-sm leading-[normal] text-primary">
            {tt('common.retry', '重试')}
          </Text>
        </Button>
      ) : null}

      {loading ? (
        <View className="flex flex-col items-center py-[80rpx] text-body-sm leading-[normal] text-muted-foreground">
          <Text>{tt('common.loading', '加载中…')}</Text>
        </View>
      ) : null}

      {!loading && !hasMore && filtered.length > 0 ? (
        <View className="flex flex-col items-center py-[80rpx] text-body-sm leading-[normal] text-muted-foreground">
          <Text>{tt('common.noMore', '没有更多了')}</Text>
        </View>
      ) : null}
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
