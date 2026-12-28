// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 非同源说明: 本页是「智能体列表」(api.getAgentList + 跳 /pkg-ai/agent-dialogue/index),与共享层
// ai-career 域的「AI 学业问卷 + 报告导出」页不是同一产品对象,两侧业务键 0 交集,不参与镜像对账。
// 2026-11-02 复核后撤除旧「对齐目标」标记,登记表条目同步删除,判定台账判 not-applicable。
import { useTt, useI18n, t } from '@/i18n'
import { logger } from '@/utils/logger'
import { View, Text, Image } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { useState, useCallback } from 'react'
import * as api from '@/api'
import ThemeRoot from '@/components/ThemeRoot'
import { EmptyState, ErrorState, ScreenSkeleton } from '@/components/ScreenStates.taro'
import { resolveAvatarUrl } from '@/utils/web-asset-url'
import { Button } from '@ihui/ui-native'

/** 从智能体描述中提取前 2 个关键词作为标签 */
function extractTags(name: string, desc: string): string[] {
  const text = `${name} ${desc}`
  const tagMap: Array<{ keyword: string; tag: string }> = [
    { keyword: t('aiCareer.q1'), tag: t('aiCareer.q2') },
    { keyword: t('aiCareer.q3'), tag: t('aiCareer.q4') },
    { keyword: t('aiCareer.q5'), tag: t('aiCareer.q6') },
    { keyword: t('aiCareer.q7'), tag: t('aiCareer.q8') },
    { keyword: t('aiCareer.q9'), tag: t('aiCareer.q10') },
    { keyword: t('aiCareer.q11'), tag: t('aiCareer.q12') },
    { keyword: t('aiCareer.q13'), tag: t('aiCareer.q14') },
    { keyword: t('aiCareer.q15'), tag: t('aiCareer.q16') },
    { keyword: t('aiCareer.q17'), tag: t('aiCareer.q18') },
    { keyword: t('aiAssistant.catStudy'), tag: t('aiAssistant.catStudy') },
    { keyword: t('favorites.manage'), tag: t('favorites.manage') },
    { keyword: t('aiCareer.q19'), tag: t('aiCareer.q20') },
  ]
  const tags: string[] = []
  for (const { keyword, tag } of tagMap) {
    if (text.includes(keyword) && !tags.includes(tag)) {
      tags.push(tag)
      if (tags.length >= 2) break
    }
  }
  return tags
}

export default function AiCareer() {
  const { t } = useI18n()
  const tt = useTt()
  const [list, setList] = useState<Array<Record<string, unknown>>>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      const res = (await api.getAgentList()) as { list?: Array<Record<string, unknown>> }
      setList(res?.list || [])
    } catch (e) {
      logger.error('unknown', t('aiCareer.q21'), e)
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [t])

  useDidShow(() => {
    loadData()
  })

  const onItemClick = useCallback((id: string) => {
    Taro.navigateTo({ url: `/pkg-ai/agent-dialogue/index?id=${id}` })
  }, [])

  return (
    <View className="min-h-screen bg-background">
      {/* 对齐 RN header:px 10dp=20rpx / pt 4dp=8rpx pb 8dp=16rpx / 标题 22dp=44rpx w700 */}
      <View className="px-[20rpx] pt-[8rpx] pb-[16rpx] bg-background">
        <Text className="text-headline text-foreground">{t('aiCareer.title')}</Text>
      </View>
      {/* 对齐 RN FlatList contentContainer:padding 16dp=32rpx / paddingBottom 32dp=64rpx;separator 12dp=24rpx */}
      <View className="px-[32rpx] pt-[32rpx] pb-[64rpx]">
        {loading ? (
          <ScreenSkeleton variant="list" count={4} />
        ) : error ? (
          <ErrorState
            message={tt('aiCareer.loadFailed', '加载失败')}
            onRetry={loadData}
            retryLabel={t('common.retry')}
          />
        ) : list.length ? (
          <View className="flex flex-col gap-[24rpx]">
            {list.map((item) => {
              const id = String(item.id || '')
              const name = String(item.name || '')
              const desc = String(item.desc || '')
              const avatar = resolveAvatarUrl(item.avatar)
              const tags = extractTags(name, desc)
              const uses = Number(item.uses || 0)
              return (
                <ThemeRoot key={id} className="p-[24rpx] rounded-lg bg-card">
                  <Button
                    variant="bare"
                    className="flex-col items-stretch justify-start"
                    key={id}
                    onClick={() => onItemClick(id)}
                    hoverClass="opacity-60"
                  >
                    {/* 对齐 RN cardHead:头像 44dp=88rpx / 12dp=24rpx 圆角 / muted 底 / 右距 10dp=20rpx */}
                    <View className="flex flex-row items-start">
                      <Image
                        className="w-[88rpx] h-[88rpx] rounded-xl bg-muted flex-shrink-0"
                        src={avatar}
                        mode="aspectFill"
                      />
                      <View className="flex-1 min-w-none ml-[20rpx]">
                        <Text className="text-title font-semibold text-foreground">
                          {name || t('aiCareer.guide')}
                        </Text>
                        {desc ? (
                          <Text className="mt-[16rpx] text-body leading-[36rpx] text-muted-foreground line-clamp-2">
                            {desc}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                    {/* 对齐 RN tagRow:gap 6dp=12rpx / mt 10dp=20rpx;tag px8 py4 dp / 12dp=24rpx 圆角 / muted 底 / 11dp=22rpx 次级字 */}
                    {(tags.length > 0 || uses > 0) && (
                      <View className="flex flex-row items-center flex-wrap gap-[12rpx] mt-[20rpx]">
                        {tags.map((tag, idx) => (
                          <Text
                            key={idx}
                            className="py-[8rpx] px-[16rpx] rounded-xl text-caption text-muted-foreground bg-[var(--color-muted)]"
                          >
                            {tag}
                          </Text>
                        ))}
                      </View>
                    )}
                    {/* 对齐 RN cardFoot:gap 16dp=32rpx / mt 12dp=24rpx;meta 11dp=22rpx 三级色;CTA px14dp h30dp 圆角 24rpx brand 底 */}
                    {uses > 0 ? (
                      <View className="flex flex-row items-center gap-[32rpx] mt-[24rpx]">
                        <Text className="text-caption text-[var(--color-text-tertiary)]">
                          {tt('aiCareer.useCount', '{n}人使用', { n: uses })}
                        </Text>
                        <View className="ml-auto flex flex-row items-center justify-center px-[28rpx] h-[60rpx] rounded-xl bg-[var(--color-brand)]">
                          <Text className="text-body font-semibold text-[var(--color-surface-light)]">
                            {tt('aiAssistant.startChat', '开始对话')}
                          </Text>
                        </View>
                      </View>
                    ) : null}
                  </Button>
                </ThemeRoot>
              )
            })}
          </View>
        ) : (
          <EmptyState title={t('aiCareer.empty')} />
        )}
      </View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
