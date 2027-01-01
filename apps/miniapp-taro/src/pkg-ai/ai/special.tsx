// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useI18n, useTt, t } from '@/i18n'
import { View, Text, ScrollView, Image } from '@tarojs/components'
import LineIcon from '@/components/LineIcon'
import { Tappable, Button } from '@ihui/ui-native'
import { rpx } from '@/utils/rpx'
import Taro, { usePullDownRefresh, useDidShow } from '@tarojs/taro'
import { useState, useCallback, useRef, useEffect } from 'react'
import { logger } from '@/utils/logger'
import { fetchModels, getAgentList } from '@/api'
import { categoryLabel, categoryOf, splitModelCatalog } from '@/utils/model-catalog'
import { isExecutableMediaModel } from '@ihui/shared/constants/model-catalog'
import { REMOTE_ICONS } from '@/constants/remote-icons'
import ThemeRoot from '@/components/ThemeRoot'
import { EmptyState } from '@/components/ScreenStates.taro'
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
  /** 真实元信息(模型厂商/分类、可用数量或智能体真实使用次数),不再使用写死的虚假使用数 */
  badge?: string
  route: string
  featured?: boolean
}

/** 精选推荐最多展示的模型条数(从健康目录即时选取,不写死模型) */
const FEATURED_MODEL_LIMIT = 4
/** 专题页最多展示的对话模型条数(全量目录在模型广场查看) */
const MAX_CHAT_MODEL_CARDS = 16

function iconForCategory(category: CategoryKey): string {
  switch (category) {
    case 'chat':
      return ICONS.aitext
    case 'image':
      return ICONS.imageOr
    case 'video':
      return ICONS.aiVideo
    case 'voice':
      return ICONS.aimusic
    case 'agent':
      return ICONS.jiqirenBig
    default:
      return ICONS.plazaIcon01
  }
}

function healthOf(model: { health_status?: string }): string {
  return model.health_status || 'healthy'
}

export default function SpecialModelsPage() {
  const tt = useTt()
  const { locale } = useI18n()

  const [models, setModels] = useState<ModelEntry[]>([])
  const [activeCategory, setActiveCategory] = useState<CategoryKey | 'all'>('all')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)

  const loadingRef = useRef(false)

  const load = useCallback(
    async (refresh = false) => {
      if (loadingRef.current) return
      loadingRef.current = true
      setLoading(true)
      setError(false)
      try {
        const [modelsRes, agentsRes] = await Promise.allSettled([
          fetchModels({ force: refresh }),
          getAgentList(),
        ])
        const next: ModelEntry[] = []
        let failed = false
        let totalHealthy = 0

        if (modelsRes.status === 'fulfilled') {
          const rawModels = modelsRes.value?.models || []
          const healthyModels = rawModels.filter((m) => healthOf(m) === 'healthy')
          totalHealthy = healthyModels.length
          const primary = splitModelCatalog(healthyModels).primary

          const chatModels = primary
            .filter((m) => {
              const cat = categoryOf(m)
              return cat === 'chat' || cat === 'vision'
            })
            .slice(0, MAX_CHAT_MODEL_CARDS)
          chatModels.forEach((m, index) => {
            const cat = categoryOf(m)
            const meta = [m.provider || '', categoryLabel(cat, locale)].filter(Boolean).join(' · ')
            next.push({
              key: `model-${m.id}`,
              name: m.name || m.id,
              desc: meta,
              icon: iconForCategory('chat'),
              category: 'chat',
              badge: meta,
              route: `/pkg-ai/ai/chat?model=${encodeURIComponent(m.id)}`,
              featured: index < FEATURED_MODEL_LIMIT,
            })
          })

          const imageCount = primary.filter(
            (m) => categoryOf(m) === 'image' && isExecutableMediaModel(m.id, 'image'),
          ).length
          if (imageCount > 0) {
            next.push({
              key: 'feature-image',
              name: tt('ai.special.cat.image', 'AI 绘图'),
              desc: tt('ai.special.imageDesc', '选择可用图像模型生成图片'),
              icon: ICONS.imageOr,
              category: 'image',
              badge: tt('ai.special.modelCount', '{n} 个可用模型', { n: imageCount }),
              route: '/pkg-ai/ai/image',
            })
          }

          const videoCount = primary.filter(
            (m) => categoryOf(m) === 'video' && isExecutableMediaModel(m.id, 'video'),
          ).length
          if (videoCount > 0) {
            next.push({
              key: 'feature-video',
              name: tt('ai.special.cat.video', 'AI 视频'),
              desc: tt('ai.special.videoDesc', '选择可用视频模型生成视频'),
              icon: ICONS.aiVideo,
              category: 'video',
              badge: tt('ai.special.modelCount', '{n} 个可用模型', { n: videoCount }),
              route: '/pkg-ai/ai/video',
            })
          }

          const voiceCount = primary.filter((m) => {
            const cat = categoryOf(m)
            return cat === 'tts' || cat === 'asr'
          }).length
          if (voiceCount > 0) {
            next.push({
              key: 'feature-voice',
              name: tt('ai.special.cat.voice', 'AI 语音'),
              desc: tt('ai.special.voiceDesc', '实时语音对话，按住说话即可交流'),
              icon: ICONS.aimusic,
              category: 'voice',
              badge: tt('ai.special.modelCount', '{n} 个可用模型', { n: voiceCount }),
              route: '/pkg-ai/ai/voice',
            })
          }
        } else {
          failed = true
          logger.error('ai/special', tt('aiSpecial.q1', '加载模型目录'), modelsRes.reason)
        }

        // 语音页走固定语音对话管线(录音→识别→回复→免费朗读)，并不按目录里的 tts/asr 模型切换；
        // 入口卡作为功能快捷方式常驻即可，不能把目录里未必被该页使用的语音模型数写成「N 个可用模型」。
        next.push({
          key: 'feature-voice',
          name: tt('ai.special.cat.voice', 'AI 语音'),
          desc: tt('ai.special.voiceDesc', '实时语音对话，按住说话即可交流'),
          icon: ICONS.aimusic,
          category: 'voice',
          route: '/pkg-ai/ai/voice',
        })

        if (agentsRes.status === 'fulfilled') {
          const list = agentsRes.value?.list || []
          next.push({
            key: 'feature-agents',
            name: tt('aiGroup.title', '智能体广场'),
            desc: tt('ai.special.agentDesc', '多场景智能体：办公/写作/编程/教育/生活'),
            icon: ICONS.jiqirenBig,
            category: 'agent',
            badge: tt('ai.special.agentCount', '{n} 个智能体', { n: list.length }),
            route: '/pkg-ai/ai/agent',
          })
          list.forEach((a) => {
            next.push({
              key: `agent-${a.id}`,
              name: a.name,
              desc: a.desc || '',
              icon: ICONS.jiqiren,
              category: 'agent',
              badge: tt('ai.special.useCount', '{n} 次使用', { n: Number(a.uses ?? 0) }),
              route: `/pkg-ai/ai/agent-detail?id=${a.id}`,
            })
          })
        } else {
          failed = true
          logger.error('ai/special', tt('aiSpecial.q1', '加载智能体列表'), agentsRes.reason)
          // 列表接口失败仍保留功能入口，不切断进入智能体广场的路径。
          next.push({
            key: 'feature-agents',
            name: tt('aiGroup.title', '智能体广场'),
            desc: tt('ai.special.agentDesc', '多场景智能体：办公/写作/编程/教育/生活'),
            icon: ICONS.jiqirenBig,
            category: 'agent',
            route: '/pkg-ai/ai/agent',
          })
        }

        next.push({
          key: 'feature-plaza',
          name: tt('ai.special.cat.plaza', '模型广场'),
          desc: tt('ai.special.plazaDesc', '探索更多 AI 模型与厂商能力'),
          icon: ICONS.plazaIcon01,
          category: 'plaza',
          badge:
            totalHealthy > 0
              ? tt('ai.special.modelCount', '{n} 个可用模型', { n: totalHealthy })
              : undefined,
          route: '/pages/plaza/index/index',
        })

        setModels(next)
        setError(failed)
      } catch (e) {
        logger.error('ai/special', tt('aiSpecial.q1', '加载模型目录'), e)
        setError(true)
      } finally {
        loadingRef.current = false
        setLoading(false)
      }
    },
    [locale, tt],
  )

  useEffect(() => {
    if (activeCategory !== 'all' && !models.some((m) => m.category === activeCategory)) {
      setActiveCategory('all')
    }
  }, [models, activeCategory])

  useDidShow(() => {
    // 进入/返回页面优先用服务端目录快照(毫秒级)；需要强制重测时由下拉刷新触发 force=1。
    void load(false)
  })

  usePullDownRefresh(() => {
    void load(true).finally(() => Taro.stopPullDownRefresh())
  })

  const allCategories: Array<{ key: CategoryKey | 'all'; label: string; icon: string }> = [
    { key: 'all', label: tt('ai.special.cat.all', '全部'), icon: ICONS.hot },
    { key: 'chat', label: tt('ai.special.cat.chat', 'AI 对话'), icon: ICONS.message },
    { key: 'image', label: tt('ai.special.cat.image', 'AI 绘图'), icon: ICONS.imageOr },
    { key: 'video', label: tt('ai.special.cat.video', 'AI 视频'), icon: ICONS.aiVideo },
    { key: 'voice', label: tt('ai.special.cat.voice', 'AI 语音'), icon: ICONS.aimusic },
    { key: 'agent', label: tt('ai.special.cat.agent', '智能体'), icon: ICONS.jiqirenBig },
    { key: 'plaza', label: tt('ai.special.cat.plaza', '模型广场'), icon: ICONS.plazaIcon01 },
  ]
  const presentCategories = new Set(models.map((m) => m.category))
  const categories = allCategories.filter(
    (c) => c.key === 'all' || presentCategories.has(c.key as CategoryKey),
  )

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
          size="xs"
          variant="tertiary"
          className="relative z-10 mt-[24rpx]"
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
              <Tappable
                key={`f-${m.key}`}
                className="inline-flex flex-col items-center mr-[16rpx] py-[24rpx] px-[16rpx] bg-card rounded-lg align-top"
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
                {m.badge ? (
                  <Text className="block mt-[4rpx] text-caption text-[var(--color-text-tertiary)] max-w-full overflow-hidden ihui-ellipsis whitespace-nowrap">
                    {m.badge}
                  </Text>
                ) : null}
              </Tappable>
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
                  {m.badge ? (
                    <Text className="text-caption text-[var(--color-text-tertiary)] flex-shrink-0">
                      {m.badge}
                    </Text>
                  ) : null}
                </View>
                <Text className="block mt-[8rpx] text-body text-muted-foreground leading-[36rpx]">
                  {m.desc}
                </Text>
                <Button
                  size="xs"
                  variant="default"
                  className="self-start mt-[16rpx]"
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
        <EmptyState appearance="inline"
          title={tt('ai.special.empty', '暂无内容')}
          aiPrompt="AI 专区暂时没有内容，帮我推荐一些适合我的 AI 工具或玩法"
        />
      ) : null}

      {error && !loading ? (
        <Tappable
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
        </Tappable>
      ) : null}

      {loading ? (
        <View className="flex flex-col items-center py-[80rpx] text-body-sm leading-[normal] text-muted-foreground">
          <Text>{tt('common.loading', '加载中…')}</Text>
        </View>
      ) : null}

      {!loading && filtered.length > 0 ? (
        <View className="flex flex-col items-center py-[80rpx] text-body-sm leading-[normal] text-muted-foreground">
          <Text>{tt('common.noMore', '没有更多了')}</Text>
        </View>
      ) : null}
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
